/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  resolve: {
    alias: process.env.VITE_APP_MODE === 'public-mystery' ? [
      { find: '../../agents/liveStatus', replacement: '/src/mystery/client/noStatus.ts' },
    ] : [],
  },
  plugins: [react(), {
    name: 'marion-mode',
    transformIndexHtml(html) {
      if (process.env.VITE_APP_MODE !== 'public-mystery') return html;
      return html.replace('Marion HQ — a living 2D office for the Marion bot ecosystem.', 'Multiplayer social deduction with fruit friends.')
        .replace('<title>Marion HQ', '<title>Marion Mystery');
    },
    generateBundle(_, bundle) {
      if (process.env.VITE_APP_MODE !== 'public-mystery') return;
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const id of Object.keys(chunk.modules)) {
          if (/\/src\/(ui|game|engine|agents|arcade|office|render3d|store)\//.test(id) || /agentWatcher|src\/desktop\.ts/.test(id)) this.error('Private module in public client: ' + id);
        }
      }
      this.emitFile({ type: 'asset', fileName: 'public-mystery.flag', source: 'public-mystery' });
    },
  }],
  build: {
    target: 'es2022',
    sourcemap: false,
    // three.js is ~690 kB on its own and loads lazily with Marion Mystery.
    chunkSizeWarningLimit: 800,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
  },
});
