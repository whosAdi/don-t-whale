import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { cwd } from 'node:process'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, cwd(), 'VITE_')
  const useEmulators = env.VITE_USE_EMULATORS === 'true'
  const projectId = env.VITE_FIREBASE_PROJECT_ID || 'domnt-cb6f6'
  return {
    plugins: [react(), tailwindcss()],
    server: { proxy: { '/api/admin': {
      target: useEmulators
        ? 'http://127.0.0.1:5001'
        : `https://us-central1-${projectId}.cloudfunctions.net`,
      changeOrigin: true,
      rewrite: (path) => useEmulators
        ? `/demo-dont-whale/us-central1/adminApi${path}`
        : `/adminApi${path}`,
    }, '/api/whaled/chat': {
      target: 'http://127.0.0.1:11434',
      changeOrigin: true,
      rewrite: () => '/api/chat',
    } } },
  }
})
