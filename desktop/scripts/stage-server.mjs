// The utility process runs this local, signed-in-the-app file, never downloaded JS.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
await build({
  absWorkingDir: root, entryPoints: ['server/index.ts'], outfile: 'desktop/local/server.mjs',
  bundle: true, platform: 'node', format: 'esm', target: 'node24',
  banner: { js: "import { createRequire as makeRequire } from 'node:module'; const require = makeRequire(import.meta.url);" },
  define: { 'process.env.SERVER_MODE': '"hq"' },
});
