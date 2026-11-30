import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': { target: process.env.API_PROXY || 'http://127.0.0.1:8001', changeOrigin: true },
      '/media': { target: process.env.API_PROXY || 'http://127.0.0.1:8001', changeOrigin: true },
      '/ws': { target: process.env.WS_PROXY || 'ws://127.0.0.1:8001', ws: true },
    },
  },
})
