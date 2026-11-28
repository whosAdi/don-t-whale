import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: { '/api/admin': {
    target: 'http://127.0.0.1:5001',
    changeOrigin: true,
    rewrite: (path) => `/demo-dont-whale/us-central1/adminApi${path}`,
  }, '/api/whaled/chat': {
    target: 'http://127.0.0.1:11434',
    changeOrigin: true,
    rewrite: () => '/api/chat',
  } } },
})
