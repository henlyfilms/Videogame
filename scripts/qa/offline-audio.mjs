import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

let server, browser;
try {
  server = await createServer({
    root: fileURLToPath(new URL('../../', import.meta.url)),
    configFile: false, envFile: false, logLevel: 'error',
    server: { host: '127.0.0.1', port: 0 },
  });
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const page = await browser.newPage();
  await page.route('**/audio-qa.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/audio-qa.html`);
  const count = await page.evaluate(async () => {
    const { TRACKS, renderTrack } = await import('/src/mystery/audio/music.ts');
    const { engine } = await import('/src/mystery/audio/engine.ts');
    const { sfx } = await import('/src/mystery/audio/sfx.ts');
    const rate = 24000;
    if (!TRACKS.length) throw new Error('Empty track catalog');
    for (const track of TRACKS) {
      const buffer = await renderTrack(track.id, 8, 1, rate);
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        let peak = 0;
        for (const sample of buffer.getChannelData(channel)) peak = Math.max(peak, Math.abs(sample));
        if (!(peak > 0.0001 && peak <= 0.98)) throw new Error(`${track.id} channel ${channel} peak ${peak}`);
      }
    }

    const ctx = new OfflineAudioContext(2, rate * 3, rate);
    engine.attach(ctx);
    engine.tone(engine.buses.music, 200, 0, 200, 0.05);
    const changes = [[0.5, false, 0.25], [1.5, true, 0.25], [2.2, false, 1]];
    const pauses = changes.map(([time]) => ctx.suspend(time));
    const rendering = ctx.startRendering();
    for (const [i, [, muted, music]] of changes.entries()) {
      await pauses[i];
      sfx.configure({ muted, volume: 1, music });
      await ctx.resume();
    }
    const samples = (await rendering).getChannelData(0);
    function level(time) {
      const start = Math.round(time * rate);
      return Math.max(...samples.slice(start, start + rate / 100).map(Math.abs));
    }
    for (const [time, muted, music] of changes) {
      const before = level(time - 0.03), during = level(time + 0.035), after = level(time + 0.42);
      const smooth = music === 1 ? before < during && during < after : before > during && during > after;
      if (!smooth || (muted && after > before * 0.01)) throw new Error(`Gain transition at ${time}s failed (${[before, during, after]})`);
    }
    return TRACKS.length;
  });
  console.log(`Passed ${count} track renders and music level, mute and unmute transitions.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  try { await browser?.close(); } finally { await server?.close(); }
}
