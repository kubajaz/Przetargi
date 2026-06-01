import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// @ts-expect-error — ESM server plugin (see server/viteGraphPlugin.mjs)
import { graphApiVitePlugin } from './server/viteGraphPlugin.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const tedTarget = env.VITE_TED_API_BASE?.trim() || 'https://api.ted.europa.eu'

  return {
    plugins: [react(), tailwindcss(), graphApiVitePlugin()],
    server: {
      proxy: {
        // Tylko /api/ted/v3 — NIE /api/ted-xml (wspólny prefix /api/ted łapał XML i wysyłał na API → 404 JSON)
        '/api/ted/v3': {
          target: tedTarget,
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/api\/ted/, ''),
        },
        '/api/ted-html': {
          target: 'https://ted.europa.eu',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/api\/ted-html/, ''),
        },
      },
    },
  }
})
