// Runs one check script through Vite, so scripts that import client code (pictures, GLB, `?raw`, import.meta.glob)
// work in plain Node, where tsx stops at the first .png.   node scripts/run-check.mjs scripts/grove-check.ts
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';
const file = process.argv[2];
if (!file) { console.error('usage: node scripts/run-check.mjs scripts/<name>.ts'); process.exit(2); }
const path = resolve(file);
process.argv.splice(1, 2, path);
const server = await createServer({ configFile: false, root: process.cwd(), appType: 'custom', logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true }, assetsInclude: ['**/*.glb', '**/*.bin'] });
try { await server.ssrLoadModule(path); }
catch (e) { console.error(e); process.exitCode = 1; }
await server.close();
