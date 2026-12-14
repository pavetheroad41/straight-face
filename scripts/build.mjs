import { existsSync } from 'node:fs';
import { build } from 'esbuild';

if (existsSync('.env')) process.loadEnvFile('.env');

await build({
  entryPoints: ['src/renderer.js'],
  bundle: true,
  outfile: 'dist/renderer.bundle.js',
  platform: 'browser',
  format: 'iife',
  sourcemap: true,
  logLevel: 'warning',
  // The key ends up in dist/ (gitignored). Never share a build made with your key.
  define: { __API_KEY__: JSON.stringify(process.env.SMARTSPECTRA_API_KEY ?? '') },
});
