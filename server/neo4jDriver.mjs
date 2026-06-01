import { randomUUID } from 'node:crypto'
import net from 'node:net'
import { URL } from 'node:url'

const GREMLIN_URL = process.env.JANUSGRAPH_URL ?? 'ws://localhost:8182/gremlin'
const USERNAME = process.env.JANUSGRAPH_USER ?? ''
const PASSWORD = process.env.JANUSGRAPH_PASSWORD ?? ''
const traversalSource = process.env.JANUSGRAPH_TRAVERSAL_SOURCE ?? 'g'

class JanusWsClient {
  async submit(gremlin, bindings = {}) {
    if (USERNAME) throw new Error('JANUSGRAPH_USER/JANUSGRAPH_PASSWORD are not supported in current client')
    const requestId = randomUUID()
    const payload = JSON.stringify({
      requestId,
      op: 'eval',
      processor: '',
      args: {
        gremlin,
        bindings,
        language: 'gremlin-groovy',
        aliases: { g: traversalSource },
      },
    })
    const chunks = await sendWsMessage(GREMLIN_URL, payload, requestId)
    return { _items: normalizeItems(chunks) }
  }
}

let client = null

export function getDriver() {
  if (!client) client = new JanusWsClient()
  return { client }
}

export async function verifyConnectivity() {
  const { client: c } = getDriver()
  await c.submit('g.V().limit(1).count()')
  return { url: GREMLIN_URL, traversalSource }
}

export async function closeDriver() {
  client = null
}

function normalizeItems(items) {
  return items.map((item) => graphsonToJs(item))
}

async function sendWsMessage(urlString, payload, requestId) {
  const url = new URL(urlString)
  if (url.protocol !== 'ws:') {
    throw new Error(`Only ws:// is supported, got: ${url.protocol}`)
  }
  const host = url.hostname
  const port = Number(url.port || 80)
  const path = `${url.pathname || '/'}${url.search || ''}`

  return await new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port })
    let handshakeDone = false
    let headerBuf = Buffer.alloc(0)
    let frameBuf = Buffer.alloc(0)
    const out = []

    socket.on('connect', () => {
      const key = Buffer.from(randomUUID()).toString('base64')
      const req =
        `GET ${path} HTTP/1.1\r\n` +
        `Host: ${host}:${port}\r\n` +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Key: ${key}\r\n` +
        'Sec-WebSocket-Version: 13\r\n' +
        '\r\n'
      socket.write(req)
    })

    socket.on('data', (chunk) => {
      if (!handshakeDone) {
        headerBuf = Buffer.concat([headerBuf, chunk])
        const idx = headerBuf.indexOf('\r\n\r\n')
        if (idx === -1) return
        const headerText = headerBuf.slice(0, idx).toString('utf8')
        if (!headerText.startsWith('HTTP/1.1 101')) {
          reject(new Error(`WebSocket upgrade failed: ${headerText.split('\r\n')[0] ?? 'unknown'}`))
          socket.destroy()
          return
        }
        handshakeDone = true
        const remaining = headerBuf.slice(idx + 4)
        headerBuf = Buffer.alloc(0)
        socket.write(encodeWsTextFrame(payload))
        if (remaining.length > 0) frameBuf = Buffer.concat([frameBuf, remaining])
      } else {
        frameBuf = Buffer.concat([frameBuf, chunk])
      }

      while (true) {
        const parsed = decodeWsFrame(frameBuf)
        if (!parsed) break
        frameBuf = frameBuf.slice(parsed.totalLength)

        if (parsed.opcode === 0x8) {
          socket.end()
          resolve(out)
          return
        }
        if (parsed.opcode !== 0x1) continue
        try {
          const msg = JSON.parse(parsed.payload.toString('utf8'))
          const statusCode = Number(msg?.status?.code ?? 500)
          if (statusCode >= 400) {
            reject(new Error(`Gremlin request failed (${statusCode}): ${msg?.status?.message ?? 'Unknown error'}`))
            socket.destroy()
            return
          }
          const reqId = msg?.requestId
          if (reqId && reqId !== requestId) continue
          const data = msg?.result?.data
          if (Array.isArray(data)) out.push(...data)
          else if (data != null) out.push(data)
          if (statusCode === 200 || statusCode === 204 || statusCode === 299) {
            socket.end(encodeWsCloseFrame())
            resolve(out)
            return
          }
        } catch (err) {
          reject(err)
          socket.destroy()
          return
        }
      }
    })

    socket.on('error', (err) => reject(err))
    socket.on('end', () => resolve(out))
  })
}

function encodeWsTextFrame(text) {
  const payload = Buffer.from(text, 'utf8')
  return encodeWsFrame(payload, 0x1)
}

function encodeWsCloseFrame() {
  return encodeWsFrame(Buffer.alloc(0), 0x8)
}

function encodeWsFrame(payload, opcode) {
  const mask = Buffer.from([1, 2, 3, 4])
  const len = payload.length
  let header
  if (len < 126) {
    header = Buffer.from([0x80 | opcode, 0x80 | len])
  } else if (len < 65536) {
    header = Buffer.alloc(4)
    header[0] = 0x80 | opcode
    header[1] = 0x80 | 126
    header.writeUInt16BE(len, 2)
  } else {
    throw new Error('Payload too large')
  }
  const masked = Buffer.alloc(len)
  for (let i = 0; i < len; i += 1) masked[i] = payload[i] ^ mask[i % 4]
  return Buffer.concat([header, mask, masked])
}

function decodeWsFrame(buffer) {
  if (buffer.length < 2) return null
  const b1 = buffer[0]
  const b2 = buffer[1]
  const opcode = b1 & 0x0f
  const masked = (b2 & 0x80) !== 0
  let len = b2 & 0x7f
  let offset = 2
  if (len === 126) {
    if (buffer.length < 4) return null
    len = buffer.readUInt16BE(2)
    offset = 4
  } else if (len === 127) {
    throw new Error('Large ws frames unsupported')
  }
  const maskLen = masked ? 4 : 0
  const total = offset + maskLen + len
  if (buffer.length < total) return null
  let payload = buffer.slice(offset + maskLen, total)
  if (masked) {
    const mask = buffer.slice(offset, offset + 4)
    const out = Buffer.alloc(payload.length)
    for (let i = 0; i < payload.length; i += 1) out[i] = payload[i] ^ mask[i % 4]
    payload = out
  }
  return { opcode, payload, totalLength: total }
}

function graphsonToJs(value) {
  if (Array.isArray(value)) return value.map(graphsonToJs)
  if (!value || typeof value !== 'object') return value
  if ('@value' in value && '@type' in value) {
    const t = String(value['@type'] ?? '')
    const v = value['@value']
    if (t.includes('Map') && Array.isArray(v)) {
      const out = {}
      for (let i = 0; i < v.length; i += 2) {
        const k = graphsonToJs(v[i])
        const val = graphsonToJs(v[i + 1])
        out[String(k)] = val
      }
      return out
    }
    if (t.includes('Set') && Array.isArray(v)) return v.map(graphsonToJs)
    return graphsonToJs(v)
  }
  if (value && value.type === 'Buffer' && Array.isArray(value.data)) return Buffer.from(value.data)
  const out = {}
  for (const [k, v] of Object.entries(value)) out[k] = graphsonToJs(v)
  return out
}
