/**
 * Marion Mystery server: one Node process serves the built client (dist/)
 * and the authoritative WebSocket game server at /mystery. LAN-friendly:
 * a Mac on Wi-Fi can host and phones join by room code or QR.
 *
 *   npm run server          # dev (tsx), port 8787
 *   npm run start:server    # after `npm run build`
 *
 * Also: the live agent status board (GET /api/agents, POST
 * /api/agents/status), the Marion HQ event stream (ws /marion, fed by agent
 * statuses and POST /api/hq/events) and the Marion Mystery MCP game controls
 * (Streamable HTTP at /mcp?agent=<id>; see docs/mystery/MCP.md).
 *
 * Env: PORT, HOST, MYSTERY_AGENT_TOKEN, ANTHROPIC_API_KEY (optional bot
 * chat), MYSTERY_LLM_MODEL, MYSTERY_STATIC (dist dir).
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { GameServer, TICK_HZ } from '../src/mystery/server/room';
const isPublic = process.env.SERVER_MODE === 'public-mystery';
const origins = new Set((process.env.ALLOWED_ORIGINS ?? '').split(',').map(s => s.trim()).filter(Boolean));
function allowed(req: IncomingMessage) {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (origin.startsWith('app:')) return !isPublic && origin === 'app://hq' && loopback(req);
  if (origins.size) return origins.has(origin);
  try {
    const u = new URL(origin);
    return (u.protocol === 'https:' || u.protocol === 'http:') && (u.host === req.headers.host ||
      (!isPublic && ['5173', '4173'].includes(u.port) && u.hostname === new URL('http://' + req.headers.host).hostname));
  } catch { return false; }
}

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? (isPublic ? '0.0.0.0' : '127.0.0.1');
const STATIC = resolve(process.env.MYSTERY_STATIC ?? join(process.cwd(), 'dist'));

export function lanAddresses(): string[] {
  const out: string[] = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  return out;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const hq = process.env.SERVER_MODE === 'public-mystery' ? null : await import('./hqServices');

function loopback(req: IncomingMessage) {
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') &&
    /^(localhost|127[.]0[.]0[.]1|\[::1\])(:\d+)?$/i.test(req.headers.host ?? '') &&
    !('x-forwarded-for' in req.headers || 'forwarded' in req.headers);
}

export function startServer(port = PORT, host = HOST) {
  if (isPublic && !existsSync(join(STATIC, 'public-mystery.flag'))) throw new Error('Build with VITE_APP_MODE=public-mystery before starting public mode.');
  const token = process.env.MYSTERY_AGENT_TOKEN || undefined;
  const hub = hq ? new hq.AgentHub() : undefined;
  const game = new GameServer({
    agentToken: token,
    chatProvider: hq?.createLlmChat() ?? undefined,
    lan: !isPublic,
    name: 'Marion Mystery',
    hub,
  });
  const services = hq && hub ? hq.createServices(game, hub, token) : null;

  const http = createServer((req: IncomingMessage, res: ServerResponse) => {
    if (!allowed(req)) return void res.writeHead(403).end();
    if (req.headers.origin) {
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
      res.setHeader('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') return void res.writeHead(204, {
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version',
    }).end();
    let pathname: string;
    try {
      pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
      if (pathname.includes('\0')) throw new Error();
    } catch { return void res.writeHead(400).end(); }
    if (pathname.startsWith('/hq-agents') || (isPublic && pathname.startsWith('/api/'))) return void res.writeHead(404).end();
    if (pathname === '/healthz') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, rooms: game.roomCount, mcpSessions: services?.mcp.sessions.size }));
      return;
    }
    if (pathname === '/mcp' || (pathname.startsWith('/api/') && pathname !== '/api/info')) {
      if (!services) return void res.writeHead(404).end();
      if (!loopback(req) && !token) return void res.writeHead(403).end();
      return services.handle(req, res, new URL(req.url!, 'http://x'));
    }
    if (pathname === '/api/info') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ name: 'Marion Mystery', lan: lanAddresses(), port, ws: '/mystery' }));
      return;
    }
    // Static files with SPA fallback.
    let path = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    let file = join(STATIC, path);
    if (!file.startsWith(STATIC + '/') && file !== STATIC) {
      res.writeHead(403);
      res.end();
      return;
    }
    if (!existsSync(file) || statSync(file).isDirectory()) {
      if (isPublic && path !== '/' && path !== '/mystery') return void res.writeHead(404).end();
      path = '/index.html';
      file = join(STATIC, path);
    }
    if (!existsSync(file)) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Marion Mystery server is running. Build the client with `npm run build` to serve it here.');
      return;
    }
    const type = MIME[extname(file)] ?? 'application/octet-stream';
    const cache = path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, { 'content-type': type, 'cache-control': cache });
    createReadStream(file).pipe(res);
  });

  const local = isPublic ? null : new WebSocketServer({ noServer: true, maxPayload: 1024 });
  let watcher: Promise<ReturnType<typeof import('./agentWatcher').createWatcher>> | undefined;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 });
  http.on('upgrade', (req, socket, head) => {
    if (!allowed(req)) return void socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    const path = req.url?.split('?')[0];
    if (process.env.SERVER_MODE !== 'public-mystery' && local && path === '/hq-agents') {
      const origin = req.headers.origin;
      if (!loopback(req) || !origin || (origin !== 'app://hq' &&
          !/^https?:\/\/(localhost|127[.]0[.]0[.]1|\[::1\])(:\d+)?$/i.test(origin))) return void socket.destroy();
      local.handleUpgrade(req, socket, head, ws => {
        watcher ??= import('./agentWatcher').then(m => m.createWatcher());
        void watcher.then(w => { if (ws.readyState === ws.OPEN) w.subscribe(ws); }).catch(() => ws.close());
      });
      return;
    }
    if (services && path === '/marion' && loopback(req)) {
      const { hqWss } = services;
      return hqWss.handleUpgrade(req, socket, head, ws => hqWss.emit('connection', ws, req));
    }
    if (path !== '/mystery') return void socket.end('HTTP/1.1 404 Not Found\r\n\r\n');
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
  });
  let seq = 0;
  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const id = `c${++seq}`;
    const addr = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ?? req.socket.remoteAddress ?? '';
    game.connect({
      id,
      addr,
      send: (m) => {
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m));
      },
      close: () => ws.close(),
    });
    // A busy renderer can delay a pong. Traffic from the player also proves
    // the connection is alive. Allow two missed pings before disconnecting.
    let heardAt = performance.now();
    ws.on('pong', () => { heardAt = performance.now(); });
    const hb = setInterval(() => {
      if (performance.now() - heardAt >= 45000) return ws.terminate();
      if (ws.readyState === ws.OPEN) ws.ping();
    }, 15000);
    ws.on('message', data => {
      heardAt = performance.now();
      game.receive(id, data.toString());
    });
    ws.on('close', () => {
      clearInterval(hb);
      game.disconnect(id);
    });
    ws.on('error', () => ws.close());
  });

  // Fixed-rate simulation loop (dt measured, clamped).
  let last = performance.now();
  const loop = setInterval(() => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    game.update(dt);
  }, 1000 / TICK_HZ);

  http.listen(port, host, () => {
    const lan = lanAddresses();
    console.log(`\n  Marion Mystery server on http://localhost:${port}`);
    for (const a of lan) console.log(`  LAN: http://${a}:${port}   (phones on the same Wi-Fi can open this)`);
    console.log(`  WebSocket: ws://<host>:${port}/mystery`);
    if (!services) return;
    console.log(`  Marion HQ live events: ws://localhost:${port}/marion`);
    console.log(`  MCP game controls: http://localhost:${port}/mcp?agent=<daniel|moose|kanye|barry|greek|quill|sift|builder>\n`);
  });

  return {
    game,
    hub,
    mcp: services?.mcp,
    http,
    close: () =>
      new Promise<void>((r) => {
        clearInterval(loop);
        for (const client of wss.clients) client.terminate();
        for (const client of local?.clients ?? []) client.terminate();
        local?.close();
        services?.close();
        wss.close();
        http.closeAllConnections?.();
        http.close(() => r());
      }),
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]).replace(/\.[jt]s$/, '') === resolve(join(process.cwd(), 'server/index')).replace(/\.[jt]s$/, '');
if (isMain || process.env.MYSTERY_AUTOSTART === '1') {
  const server = startServer();
  const shutdown = () => void server.close();
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}
