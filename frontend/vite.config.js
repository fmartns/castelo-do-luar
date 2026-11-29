/**
 * Configuração do Vite: em desenvolvimento o front roda na porta 5173 e encaminha
 * /api para o Django na porta 8000, então não é preciso configurar CORS.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
});
