/**
 * Unified API: TED proxy + graph endpoints.
 * Usage: npm run api
 */
import express from 'express'
import cors from 'cors'
import {
  verifyConnectivity,
  ensureGraphConstraints,
  clearEntireGraph,
  fetchGraphSnapshot,
  sendToGraph,
} from './graphStore.mjs'

const PORT = Number(process.env.PORT ?? 3001)
const TED_BASE = process.env.TED_API_BASE ?? 'https://api.ted.europa.eu'

const app = express()
app.use(cors())
app.use(express.json({ limit: '4mb' }))

app.get('/health', (_req, res) => {
  res.json({ ok: true, tedBase: TED_BASE })
})

app.get('/api/ted-html/:lang/notice/:publicationNumber/html', async (req, res) => {
  const lang = req.params.lang || 'pl'
  const pub = req.params.publicationNumber
  const url = `https://ted.europa.eu/${lang}/notice/${encodeURIComponent(pub)}/html`
  try {
    const upstream = await fetch(url, {
      headers: { Accept: 'text/html, application/xhtml+xml, */*' },
    })
    const text = await upstream.text()
    res.status(upstream.status).type('text/html').send(text)
  } catch (err) {
    res.status(502).json({
      message: err instanceof Error ? err.message : 'TED HTML proxy error',
    })
  }
})

app.get('/api/ted-xml/en/notice/:publicationNumber/xml', async (req, res) => {
  const pub = req.params.publicationNumber
  const url = `https://ted.europa.eu/en/notice/${encodeURIComponent(pub)}/xml`
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 120_000)
    const upstream = await fetch(url, {
      headers: { Accept: 'application/xml, text/xml, */*' },
      signal: controller.signal,
    })
    clearTimeout(timer)
    const text = await upstream.text()
    if (upstream.status >= 400) {
      res.status(upstream.status).json({
        message: `TED HTTP ${upstream.status} dla ${pub}`,
      })
      return
    }
    res.status(upstream.status).type('application/xml').send(text)
  } catch (err) {
    const hint =
      err instanceof Error && err.name === 'AbortError' ? ' (timeout 120s)' : ''
    res.status(502).json({
      message: `${err instanceof Error ? err.message : 'TED XML proxy error'}${hint}`,
    })
  }
})

app.post('/v3/notices/search', async (req, res) => {
  const apiKey = req.headers['ocp-apim-subscription-key']
  if (!apiKey) {
    res.status(401).json({ message: 'Missing Ocp-Apim-Subscription-Key header' })
    return
  }

  try {
    const upstream = await fetch(`${TED_BASE}/v3/notices/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Ocp-Apim-Subscription-Key': String(apiKey),
      },
      body: JSON.stringify(req.body),
    })

    const text = await upstream.text()
    res.status(upstream.status).type('application/json').send(text)
  } catch (err) {
    res.status(502).json({
      message: err instanceof Error ? err.message : 'Proxy upstream error',
    })
  }
})

app.get('/api/graph/health', async (_req, res) => {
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

app.get('/api/graph', async (_req, res) => {
  try {
    const graph = await fetchGraphSnapshot()
    res.json(graph)
  } catch (err) {
    res.status(500).json({
      message: err instanceof Error ? err.message : 'Failed to fetch graph',
    })
  }
})

app.post('/api/graph/ingest', async (req, res) => {
  const data = req.body
  if (!data?.tenderId) {
    res.status(400).json({ message: 'tenderId is required' })
    return
  }

  try {
    const result = await sendToGraph(data)
    res.json(result)
  } catch (err) {
    res.status(500).json({
      message: err instanceof Error ? err.message : 'Graph ingest failed',
    })
  }
})

app.post('/api/graph/constraints', async (_req, res) => {
  try {
    const result = await ensureGraphConstraints(true)
    res.json(result)
  } catch (err) {
    res.status(500).json({
      message: err instanceof Error ? err.message : 'Failed to apply constraints',
    })
  }
})

async function handleGraphClear(_req, res) {
  try {
    const result = await clearEntireGraph()
    res.json(result)
  } catch (err) {
    res.status(500).json({
      message: err instanceof Error ? err.message : 'Failed to clear graph',
    })
  }
}

app.delete('/api/graph/clear', handleGraphClear)
app.post('/api/graph/clear', handleGraphClear)

app.listen(PORT, async () => {
  console.log(`API server http://localhost:${PORT}`)
  console.log(`  TED  POST /v3/notices/search -> ${TED_BASE}`)
  console.log(`  Graph GET/POST/DELETE /api/graph/* -> JanusGraph Gremlin`)
  try {
    await ensureGraphConstraints()
    console.log('  JanusGraph graph guards verified')
  } catch (err) {
    console.warn(
      '  JanusGraph constraints/guards not applied yet:',
      err instanceof Error ? err.message : err,
    )
  }
})
