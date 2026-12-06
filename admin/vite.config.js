import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // dev: same-origin /api and /media proxied to the backend (no CORS needed)
  const target = env.DEV_API_PROXY || 'http://localhost:5000';
  const proxy = { '/api': { target, changeOrigin: true }, '/media': { target, changeOrigin: true } };
  return {
    // served at https://<domain>/admin (the store owns /) — see backend/src/static.js
    base: '/admin/',
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: { port: 5174, proxy },
    preview: { port: 4174, proxy },
    build: {
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            motion: ['framer-motion'],
            charts: ['recharts'],
          },
        },
      },
    },
  };
});
