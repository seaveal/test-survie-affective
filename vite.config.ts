import type { Connect } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Même réécriture interne que sur l’hébergement statique.
const routeVideo: Connect.NextHandleFunction = (req, _res, next) => {
  if (/^\/video\/[^/?]+\/?(?:\?|$)/.test(req.url ?? '')) req.url = '/video/index.html'
  next()
}

export default defineConfig({
  build: { rollupOptions: { input: ['index.html', 'video/index.html'] } },
  plugins: [react(), tailwindcss(), {
    name: 'route-video',
    configureServer(server) { server.middlewares.use(routeVideo) },
    configurePreviewServer(server) { server.middlewares.use(routeVideo) },
  }],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    // e2e/ : suite Playwright de la page /rdv/ (npm run test:e2e), pas Vitest.
    exclude: ['**/node_modules/**', 'e2e/**'],
    css: true,
    coverage: {
      provider: 'v8',
      include: ['src/domain/**', 'src/data/**'],
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
    },
  },
})
