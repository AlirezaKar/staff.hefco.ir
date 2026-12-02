import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'

// Give a useful response if Vite starts before Django or Django is restarted.
function reportProxyFailure(_error: Error, req: IncomingMessage, res?: ServerResponse) {
  if (!res || res.headersSent) return
  res.writeHead(503, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify({
    error: 'API server is unavailable',
    detail: 'Start the Django backend on port 8000, then retry.',
    path: req.url,
  }))
}

const apiTarget = process.env.API_PROXY || 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        configure(proxy) { proxy.on('error', reportProxyFailure) },
      },
      '/media': {
        target: apiTarget,
        changeOrigin: true,
        configure(proxy) { proxy.on('error', reportProxyFailure) },
      },
      '/ws': { target: process.env.WS_PROXY || 'ws://127.0.0.1:8000', ws: true },
    },
  },
})
