import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'

// If Vite starts before Django (or Django is restarted), return a useful API
// response instead of Vite's generic proxy 500. The backend must be running
// on API_PROXY (default http://127.0.0.1:8001).
function reportProxyFailure(_error: Error, req: IncomingMessage, res?: ServerResponse) {
  if (!res || res.headersSent) return
  res.writeHead(503, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify({
    error: 'API server is unavailable',
    detail: 'Start the Django/Uvicorn backend on port 8001, then retry.',
    path: req.path,
  }))
}

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: process.env.API_PROXY || 'http://127.0.0.1:8001',
        changeOrigin: true,
        configure(proxy) { proxy.on('error', reportProxyFailure) },
      },
      '/media': {
        target: process.env.API_PROXY || 'http://127.0.0.1:8001',
        changeOrigin: true,
        configure(proxy) { proxy.on('error', reportProxyFailure) },
      },
      '/ws': { target: process.env.WS_PROXY || 'ws://127.0.0.1:8001', ws: true },
    },
  },
})
