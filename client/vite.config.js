import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The root .env is shared with the server (only VITE_* variables reach the browser).
export default defineConfig({
  plugins: [react()],
  envDir: '..',
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:5000' },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    css: false,
  },
});
