import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' makes every asset path relative, so the built site works
// on GitHub Pages (in a sub-folder) and from any static host.
export default defineConfig({
  plugins: [react()],
  base: './',
  // Builds into docs/ so GitHub Pages can serve it straight from the repo (Settings > Pages > main /docs).
  build: { outDir: 'docs', chunkSizeWarningLimit: 1500 },
});
