/**
 * Serves /api/graph/* and /api/ted-xml/* inside Vite dev server.
 */
import express from 'express'
import {
  verifyConnectivity,
  ensureGraphConstraints,
  clearEntireGraph,
  fetchGraphSnapshot,
  sendToGraph,
} from './graphStore.mjs'

const TED_WEB = 'https://ted.europa.eu'

async function upstreamNoticeXml(publicationNumber) {
  const url = `${TED_WEB}/en/notice/${encodeURIComponent(publicationNumber)}/xml`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 120_000)
  try {
    const upstream = await fetch(url, {
      headers: { Accept: 'application/xml, text/xml, */*' },
      signal: controller.signal,
    })
    const text = await upstream.text()
    return { status: upstream.status, text, contentType: upstream.headers.get('content-type') }
  } finally {
    clearTimeout(timer)
  }
}

async function upstreamNoticeHtml(lang, publicationNumber) {
  const url = `${TED_WEB}/${lang}/notice/${encodeURIComponent(publicationNumber)}/html`
  const upstream = await fetch(url, {
    headers: { Accept: 'text/html, application/xhtml+xml, */*' },
  })
  const text = await upstream.text()
  return { status: upstream.status, text, contentType: upstream.headers.get('content-type') }
}

function createTedHtmlRouter() {
  const router = express.Router()

  router.get('/:lang/notice/:publicationNumber/html', async (req, res) => {
    try {
      const lang = req.params.lang || 'pl'
      const { status, text, contentType } = await upstreamNoticeHtml(
        lang,
        req.params.publicationNumber,
      )
      res.status(status).type(contentType ?? 'text/html').send(text)
    } catch (err) {
      res.status(502).json({
        message: err instanceof Error ? err.message : 'TED HTML fetch failed',
      })
    }
  })

  return router
}

function createTedXmlRouter() {
  const router = express.Router()

  router.get('/en/notice/:publicationNumber/xml', async (req, res) => {
    try {
      const { status, text, contentType } = await upstreamNoticeXml(
        req.params.publicationNumber,
      )
      if (status >= 400) {
        res.status(status).type('application/json').json({
          message: `TED zwrócił HTTP ${status} dla XML ogłoszenia ${req.params.publicationNumber}`,
        })
        return
      }
      res.status(status).type(contentType ?? 'application/xml').send(text)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TED XML fetch failed'
      const hint =
        err instanceof Error && err.name === 'AbortError'
          ? ' (timeout 120s — bardzo duży plik XML)'
          : ''
      res.status(502).json({
        message: `${msg}${hint}`,
      })
    }
  })

  return router
}

function createGraphRouter() {
  const router = express.Router()

  router.get('/health', async (_req, res) => {
    try {
      const info = await verifyConnectivity()
      res.json({ ok: true, ...info })
    } catch (err) {
      res.status(503).json({
        ok: false,
        message: err instanceof Error ? err.message : 'JanusGraph unavailable',
      })
    }
  })

  router.get('/', async (_req, res) => {
    try {
      res.json(await fetchGraphSnapshot())
    } catch (err) {
      res.status(500).json({
        message: err instanceof Error ? err.message : 'Failed to fetch graph',
      })
    }
  })

  router.post('/ingest', async (req, res) => {
    if (!req.body?.tenderId) {
      res.status(400).json({ message: 'tenderId is required' })
      return
    }
    try {
      res.json(await sendToGraph(req.body))
    } catch (err) {
      res.status(500).json({
        message: err instanceof Error ? err.message : 'Graph ingest failed',
      })
    }
  })

  router.post('/constraints', async (_req, res) => {
    try {
      res.json(await ensureGraphConstraints(true))
    } catch (err) {
      res.status(500).json({
        message: err instanceof Error ? err.message : 'Failed to apply constraints',
      })
    }
  })

  async function handleClear(_req, res) {
    try {
      res.json(await clearEntireGraph())
    } catch (err) {
      res.status(500).json({
        message: err instanceof Error ? err.message : 'Failed to clear graph',
      })
    }
  }

  router.post('/clear', handleClear)
  router.delete('/clear', handleClear)

  return router
}

export function graphApiVitePlugin() {
  const devApp = express()
  devApp.use(express.json({ limit: '4mb' }))
  devApp.use('/api/graph', createGraphRouter())
  devApp.use('/api/ted-xml', createTedXmlRouter())
  devApp.use('/api/ted-html', createTedHtmlRouter())

  return {
    name: 'ted-graph-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (
          !path.startsWith('/api/graph') &&
          !path.startsWith('/api/ted-xml') &&
          !path.startsWith('/api/ted-html')
        ) {
          return next()
        }
        devApp(req, res, next)
      })
    },
  }
}
