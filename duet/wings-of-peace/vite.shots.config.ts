// Dev-server config used by the Lead's model screenshots: same root as vite.config.ts, but the file watcher
// ignores the atomic-write temp directories that the editing tool leaves in src/ (watching them crashes chokidar
// with EBUSY on Windows), and it listens on its own port so it never fights the shared 5173 server.
import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  base: './',
  server: {
    host: true,
    port: 5174,
    strictPort: true,
    watch: { ignored: ['**/*.tmpdir/**', '**/.*.tmpdir/**', '**/*.tmp', '**/.*tmpdir*'] },
  },
});
