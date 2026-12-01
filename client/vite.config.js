import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { cwd } from 'node:process'
import { createWhaledHandler } from './api/whaled/chat.js'
import { verifyFirebaseToken } from './server/firebaseAuth.js'
import { generateGeminiResponse } from './server/gemini.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, cwd(), '')
  const useEmulators = env.VITE_USE_EMULATORS === 'true'
  const projectId = env.VITE_FIREBASE_PROJECT_ID || 'domnt-cb6f6'
  return {
    plugins: [react(), tailwindcss(), {
      name: 'whaled-local-api',
      configureServer(server) {
        const handler = createWhaledHandler({
          verifyToken: (token) => verifyFirebaseToken(token, { projectId }),
          generate: (kind, context, answers) => generateGeminiResponse(kind, context, answers, { apiKey: env.GEMINI_API_KEY }),
        })
        server.middlewares.use('/api/whaled/chat', async (req, res) => {
          const chunks = []
          let size = 0
          for await (const chunk of req) {
            size += chunk.length
            if (size > 4000) { res.statusCode = 413; res.end(JSON.stringify({ error: 'Request too large' })); return }
            chunks.push(chunk)
          }
          try { req.body = JSON.parse(Buffer.concat(chunks).toString()) }
          catch { res.statusCode = 400; res.end(JSON.stringify({ error: 'Invalid JSON' })); return }
          await handler(req, {
            status(code) { res.statusCode = code; return this },
            json(body) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)) },
          })
        })
      },
    }],
    server: { proxy: { '/api/auth/google': {
      target: useEmulators
        ? 'http://127.0.0.1:5001'
        : `https://us-central1-${projectId}.cloudfunctions.net`,
      changeOrigin: true,
      rewrite: (path) => useEmulators
        ? `/demo-dont-whale/us-central1/googleAuthApi${path}`
        : `/googleAuthApi${path}`,
    }, '/api/admin': {
      target: useEmulators
        ? 'http://127.0.0.1:5001'
        : `https://us-central1-${projectId}.cloudfunctions.net`,
      changeOrigin: true,
      rewrite: (path) => useEmulators
        ? `/demo-dont-whale/us-central1/adminApi${path}`
        : `/adminApi${path}`,
    } } },
  }
})
