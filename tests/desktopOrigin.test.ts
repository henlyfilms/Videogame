// @vitest-environment node

import { expect, it, vi } from 'vitest';
import { once } from 'node:events';
import WebSocket from 'ws';
import { startServer } from '../server/index';
import { defaultServerUrl } from '../src/mystery/client/transport';

vi.mock('../server/agentWatcher', () => ({ createWatcher: () => ({ subscribe() {} }) }));

it('uses loopback from the shell and limits the desktop origin to direct local requests', async () => {
  vi.stubGlobal('location', new URL('app://hq/index.html'));
  try { expect(defaultServerUrl()).toBe('ws://localhost:8787/mystery'); } finally { vi.unstubAllGlobals(); }
  const server = startServer(0, '127.0.0.1');
  try {
    await once(server.http, 'listening');
    const addr = server.http.address();
    if (!addr || typeof addr === 'string') throw Error('Expected TCP');
    const host = '127.0.0.1:' + addr.port;
    const check = async (headers: Record<string,string>) => (await fetch('http://' + host + '/healthz', { headers })).status;
    expect(await check({ origin:'app://hq' })).toBe(200);
    expect(await check({ origin:'app://hq.other' })).toBe(403);
    expect(await check({ origin:'app://hq', 'x-forwarded-for':'127.0.0.1' })).toBe(403);
    for (const path of ['mystery', 'hq-agents', 'marion']) {
      const ws = new WebSocket('ws://' + host + '/' + path, { origin:'app://hq' });
      await once(ws,'open');
      ws.close();
      await once(ws,'close');
    }
  } finally { await server.close(); }
});
