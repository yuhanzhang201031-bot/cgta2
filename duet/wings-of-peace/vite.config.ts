import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  base: './',
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    // The local edition rebundles JS chunks into its HTML. The tower has no
    // separate CSS (imported by main); let the browser load its JS normally
    // online, without creating modulepreload links to missing offline files.
    modulePreload: { resolveDependencies: (file, deps) =>
      /(?:^|\/)metroTowerRoute-/.test(file) ? deps.filter(d => !d.endsWith('.js')) : deps
    },
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
  server: {
    host: true,
    port: 5173,
    proxy: { '/ws': { target: 'ws://localhost:8080', ws: true }, '/api': 'http://localhost:8080', '/maps': 'http://localhost:8080', '/health': 'http://localhost:8080' },
  },
});
