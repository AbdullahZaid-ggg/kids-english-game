import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.GITHUB_PAGES === 'true' ? '/kids-english-game/' : '/',
  plugins: [react()],
  server: {
    middlewareMode: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
