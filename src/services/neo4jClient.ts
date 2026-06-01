/**
 * HTTP client for graph operations.
 * Graph driver lives on server side (browser cannot use Gremlin socket safely).
 */
import axios from 'axios'
import type { GraphSnapshot, ParsedGraphData } from '../types/graph'

const API_BASE = import.meta.env.VITE_GRAPH_API_URL ?? ''

function graphUrl(path: string): string {
  return `${API_BASE}${path}`
}

export async function checkNeo4jHealth(): Promise<boolean> {
  try {
    const { data } = await axios.get<{ ok: boolean }>(graphUrl('/api/graph/health'), {
      timeout: 5000,
    })
    return data.ok === true
  } catch {
    return false
  }
}

export async function fetchGraphFromNeo4j(): Promise<GraphSnapshot> {
  const { data } = await axios.get<GraphSnapshot>(graphUrl('/api/graph'), {
    timeout: 30_000,
  })
  return data
}

export async function sendToGraph(data: ParsedGraphData): Promise<{ ok: boolean; tenderId: string }> {
  const { data: result } = await axios.post<{ ok: boolean; tenderId: string }>(
    graphUrl('/api/graph/ingest'),
    data,
    { timeout: 30_000 },
  )
  return result
}

export async function refreshGraphConstraints(): Promise<{ applied: number; cached?: boolean }> {
  const { data } = await axios.post<{ applied: number; cached?: boolean }>(
    graphUrl('/api/graph/constraints'),
    {},
    { timeout: 30_000 },
  )
  return data
}

export async function clearGraphInNeo4j(): Promise<{ ok: boolean; deleted: number }> {
  const url = graphUrl('/api/graph/clear')
  try {
    const { data } = await axios.post<{ ok: boolean; deleted: number }>(
      url,
      {},
      { timeout: 60_000 },
    )
    return data
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      const { data } = await axios.delete<{ ok: boolean; deleted: number }>(url, {
        timeout: 60_000,
      })
      return data
    }
    throw err
  }
}

export function parseNeo4jError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data as { message?: string } | undefined
    if (msg?.message) return msg.message
    if (error.code === 'ERR_NETWORK') {
      return 'Connection failed — start JanusGraph (npm run janusgraph:up) and API server (npm run api).'
    }
    return error.message
  }
  if (error instanceof Error) return error.message
  return 'Graph operation failed'
}
