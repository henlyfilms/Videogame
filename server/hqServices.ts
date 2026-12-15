import type { IncomingMessage, ServerResponse } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import type { GameServer } from '../src/mystery/server/room';
import { parseMarionEvent, type MarionEvent } from '../src/adapters/events';
import { AgentHub, normalizeAgentId } from '../src/mystery/server/agentHub';
import { HqBridge } from './hqBridge';
import { createLlmChat } from './llm';
import { bearer, McpHttp } from './mcp/http';

export { AgentHub, createLlmChat };

function readJson(req: IncomingMessage, max = 64 * 1024): Promise<unknown> {
  return new Promise((resolve) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > max) {
        resolve(undefined);
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve(undefined);
      }
    });
    req.on('error', () => resolve(undefined));
  });
}

export function createServices(game: GameServer, hub: AgentHub, token?: string) {
  const mcp = new McpHttp({ game, token });

  // Marion HQ clients (the HQ "Socket" source, default ws://localhost:8787/marion).
  const hqClients = new Set<WebSocket>();
  const bridge = new HqBridge();
  const toHq = (events: MarionEvent[]) => {
    if (!events.length) return;
    const frame = JSON.stringify({ events });
    for (const c of hqClients) if (c.readyState === c.OPEN) c.send(frame);
  };
  hub.subscribe((id, s, prev) => toHq(bridge.events(id, s, prev)));

  const json = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  function handle(req: IncomingMessage, res: ServerResponse, url: URL) {
    if (url.pathname === '/mcp') {
      void mcp.handle(req, res, url).catch(() => {
        if (!res.headersSent) json(res, 500, { error: 'internal' });
      });
      return;
    }
    if (url.pathname === '/api/agents' && req.method === 'GET') {
      json(res, 200, { agents: hub.all() });
      return;
    }
    if (url.pathname === '/api/agents/status' && req.method === 'POST') {
      if (token && bearer(req, url) !== token) return json(res, 401, { error: 'Agent token required' });
      void readJson(req).then((body) => {
        const b = (body ?? {}) as Record<string, unknown>;
        const id = normalizeAgentId(b.agent);
        if (!id) return json(res, 400, { error: 'agent (e.g. "kanye") is required' });
        if (b.clear === true) {
          hub.set(id, null);
          return json(res, 200, { ok: true, agent: id, status: null });
        }
        const s = hub.set(id, { state: b.state as 'idle' | 'working', title: b.title as string | undefined, detail: b.detail as string | undefined });
        if (!s) return json(res, 400, { error: 'state must be "working" or "idle"' });
        json(res, 200, { ok: true, agent: id, status: s });
      });
      return;
    }
    if (url.pathname === '/api/hq/events' && req.method === 'POST') {
      if (token && bearer(req, url) !== token) return json(res, 401, { error: 'Agent token required' });
      void readJson(req, 256 * 1024).then((body) => {
        const list = Array.isArray(body) ? body : body && typeof body === 'object' && Array.isArray((body as { events?: unknown }).events) ? (body as { events: unknown[] }).events : [body];
        const events = list.slice(0, 200).map((e) => parseMarionEvent(e)).filter((e): e is MarionEvent => !!e);
        toHq(events);
        json(res, 200, { ok: true, accepted: events.length, rejected: list.length - events.length });
      });
      return;
    }
    res.writeHead(404).end();
  }
  const hqWss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 });
  hqWss.on('connection', (ws: WebSocket) => {
    hqClients.add(ws);
    const catchUp = bridge.snapshot(hub.all());
    if (catchUp.length) ws.send(JSON.stringify({ events: catchUp }));
    ws.on('close', () => hqClients.delete(ws));
    ws.on('error', () => ws.close());
  });
  return {
    handle, hqWss, mcp,
    close() {
      mcp.close();
      for (const c of hqClients) c.terminate();
      hqWss.close();
    },
  };
}
