import { useCallback, useEffect, useRef, useState } from 'react'
import ForceGraph2D, { type ForceGraphMethods } from 'react-force-graph-2d'
import {
  Database,
  Network,
  RefreshCw,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react'
import toast from 'react-hot-toast'
import type { ForceGraphNode, GraphNodeProperties } from '../types/graph'
import { NODE_COLORS } from '../types/graph'
import { loadForceGraphData, parseNeo4jError } from '../services/graphService'
import { GraphDangerZone } from './GraphDangerZone'

const AUTO_REFRESH_MS = 8000
const DIM_NODE_COLOR = 'rgba(51, 65, 85, 0.28)'
const DIM_LINK_COLOR = 'rgba(71, 85, 105, 0.1)'
const DEFAULT_LINK_COLOR = '#475569'
const HIGHLIGHT_LINK_COLOR = '#94a3b8'

function legendLabelDisplay(label: string): string {
  return label === 'Lot' ? 'Lot (pakiet)' : label
}

export function GraphExplorer() {
  const graphRef = useRef<ForceGraphMethods | undefined>(undefined)
  const canvasRef = useRef<HTMLDivElement>(null)
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 500 })
  const [graphData, setGraphData] = useState({
    nodes: [] as ForceGraphNode[],
    links: [] as { source: string; target: string; type: string }[],
  })
  const [selectedNode, setSelectedNode] = useState<ForceGraphNode | null>(null)
  const [hoverNode, setHoverNode] = useState<ForceGraphNode | null>(null)
  const [highlightedLabel, setHighlightedLabel] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [autoRefresh, setAutoRefresh] = useState(false)

  useEffect(() => {
    const el = canvasRef.current
    if (!el) return

    const updateSize = () => {
      setCanvasSize({
        width: el.clientWidth,
        height: el.clientHeight,
      })
    }

    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const fetchGraph = useCallback(async (silent = false) => {
    setIsLoading(true)
    if (!silent) toast.loading('Pobieranie grafu…', { id: 'graph-fetch' })

    try {
      const data = await loadForceGraphData()
      setGraphData(data)
      setSelectedNode(null)
      setHighlightedLabel(null)
      if (!silent) {
        toast.success(`Załadowano ${data.nodes.length} węzłów`, { id: 'graph-fetch' })
      }
    } catch (err) {
      const message = parseNeo4jError(err)
      if (!silent) toast.error(message, { id: 'graph-fetch' })
      else toast.error(message, { id: 'graph-auto' })
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchGraph(true)
  }, [fetchGraph])

  useEffect(() => {
    if (!autoRefresh) return
    const timer = window.setInterval(() => void fetchGraph(true), AUTO_REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [autoRefresh, fetchGraph])

  const handleNodeClick = useCallback((node: ForceGraphNode) => {
    setSelectedNode(node)
    graphRef.current?.centerAt(node.x ?? 0, node.y ?? 0, 400)
    graphRef.current?.zoom(2.5, 600)
  }, [])

  const handleGraphCleared = useCallback(() => {
    setGraphData({ nodes: [], links: [] })
    setSelectedNode(null)
    setHoverNode(null)
    setHighlightedLabel(null)
    graphRef.current?.zoomToFit(400)
  }, [])

  const toggleLegendHighlight = useCallback((label: string) => {
    setHighlightedLabel((prev) => (prev === label ? null : label))
  }, [])

  const nodeColor = useCallback(
    (node: object) => {
      const n = node as ForceGraphNode
      if (!highlightedLabel) return n.color
      return n.label === highlightedLabel ? n.color : DIM_NODE_COLOR
    },
    [highlightedLabel],
  )

  const nodeVal = useCallback(
    (node: object) => {
      const n = node as ForceGraphNode
      if (!highlightedLabel) return n.val
      return n.label === highlightedLabel ? n.val * 1.35 : n.val * 0.55
    },
    [highlightedLabel],
  )

  const linkColor = useCallback(
    (link: object) => {
      if (!highlightedLabel) return DEFAULT_LINK_COLOR
      const l = link as { source: ForceGraphNode | string; target: ForceGraphNode | string }
      const sourceLabel =
        typeof l.source === 'object'
          ? l.source.label
          : graphData.nodes.find((n) => n.id === l.source)?.label
      const targetLabel =
        typeof l.target === 'object'
          ? l.target.label
          : graphData.nodes.find((n) => n.id === l.target)?.label
      if (sourceLabel === highlightedLabel || targetLabel === highlightedLabel) {
        return HIGHLIGHT_LINK_COLOR
      }
      return DIM_LINK_COLOR
    },
    [highlightedLabel, graphData.nodes],
  )

  const highlightedCount =
    highlightedLabel != null
      ? graphData.nodes.filter((n) => n.label === highlightedLabel).length
      : 0

  return (
    <div className="grid h-full min-h-0 w-full max-w-full grid-cols-1 overflow-hidden lg:grid-cols-[minmax(0,1fr)_280px]">
      {/* Canvas — never wider than viewport */}
      <div
        ref={canvasRef}
        className="relative min-h-[320px] min-w-0 overflow-hidden bg-slate-950"
      >
        <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchGraph()}
            disabled={isLoading}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-lg hover:bg-blue-500 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Fetch Graph
          </button>
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className="flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-900/90 px-3 py-2 text-xs font-medium text-slate-200 shadow-lg hover:bg-slate-800"
          >
            {autoRefresh ? (
              <ToggleRight className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <ToggleLeft className="h-3.5 w-3.5" />
            )}
            Auto {autoRefresh ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="absolute bottom-3 left-3 z-10 max-w-[200px] rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-2 text-[10px] text-slate-300 shadow-lg">
          <div className="mb-1 flex items-center gap-1 font-semibold text-white">
            <Network className="h-3 w-3" />
            Legenda
          </div>
          <ul className="space-y-0.5">
            {Object.entries(NODE_COLORS).map(([label, color]) => {
              const isActive = highlightedLabel === label
              return (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => toggleLegendHighlight(label)}
                    title={
                      isActive
                        ? 'Kliknij, aby wyłączyć podświetlenie'
                        : 'Podświetl wszystkie węzły tego typu'
                    }
                    className={`flex w-full items-center gap-1.5 truncate rounded px-1 py-0.5 text-left transition ${
                      isActive
                        ? 'bg-slate-700/90 font-semibold text-white ring-1 ring-slate-500'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <span
                      className="inline-block shrink-0 rounded-full"
                      style={{
                        backgroundColor: color,
                        width: label === 'Voivodeship' ? 8 : 6,
                        height: label === 'Voivodeship' ? 8 : 6,
                        boxShadow: isActive ? `0 0 6px ${color}` : undefined,
                      }}
                    />
                    <span className="truncate">{legendLabelDisplay(label)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          {highlightedLabel && (
            <p className="mt-1 text-emerald-400/90">
              Podświetlono: {highlightedCount} × {legendLabelDisplay(highlightedLabel)}
            </p>
          )}
          <p className="mt-1.5 border-t border-slate-700/80 pt-1 text-slate-500">
            Kliknij typ w legendzie · relacje: CONTRACTING_BODY, HAS_PART…
          </p>
        </div>

        {graphData.nodes.length === 0 && !isLoading ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">
            <div className="px-4 text-center">
              <Database className="mx-auto mb-2 h-8 w-8 text-slate-600" />
              <p>Brak danych w grafie.</p>
            </div>
          </div>
        ) : (
          <ForceGraph2D
            ref={graphRef}
            width={canvasSize.width}
            height={canvasSize.height}
            graphData={graphData}
            backgroundColor="#020617"
            nodeId="id"
            linkSource="source"
            linkTarget="target"
            nodeLabel={(node) => {
              const n = node as ForceGraphNode
              return `${n.label}: ${n.name}`
            }}
            nodeColor={nodeColor}
            nodeVal={nodeVal}
            linkDirectionalArrowLength={4}
            linkDirectionalArrowRelPos={1}
            linkColor={linkColor}
            linkWidth={highlightedLabel ? 1.5 : 1.2}
            onNodeClick={(node) => handleNodeClick(node as ForceGraphNode)}
            onNodeHover={(node) => setHoverNode((node as ForceGraphNode | null) ?? null)}
            onBackgroundClick={() => setSelectedNode(null)}
          />
        )}

        {hoverNode && !selectedNode && (
          <div className="pointer-events-none absolute bottom-3 right-3 z-10 max-w-[min(240px,40%)] truncate rounded-lg border border-slate-600 bg-slate-900/95 px-2 py-1.5 text-xs text-slate-200 shadow-xl">
            {hoverNode.label}: {hoverNode.name}
          </div>
        )}
      </div>

      {/* Sidebar — fixed width, always on screen (lg) */}
      <aside className="flex min-h-0 min-w-0 flex-col overflow-hidden border-t border-slate-700/80 bg-slate-900 lg:border-l lg:border-t-0">
        <div className="shrink-0 border-b border-slate-700/80 px-4 py-3">
          <h2 className="text-sm font-semibold text-white">Node Inspector</h2>
          <p className="text-xs text-slate-400">Kliknij węzeł na grafie</p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-4">
          {selectedNode ? (
            <NodePropertiesPanel node={selectedNode} />
          ) : (
            <p className="text-sm text-slate-500">Nie wybrano węzła</p>
          )}
        </div>

        <GraphDangerZone onGraphCleared={handleGraphCleared} />
      </aside>
    </div>
  )
}

function NodePropertiesPanel({ node }: { node: ForceGraphNode }) {
  const entries = Object.entries(node.properties as GraphNodeProperties)

  return (
    <div className="space-y-3">
      <div>
        <p className="text-[10px] uppercase tracking-wide text-slate-500">Klucz</p>
        <p className="break-all font-mono text-xs text-emerald-300">{node.id}</p>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-wide text-slate-500">Etykieta</p>
        <p className="font-medium text-white">{node.label}</p>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-wide text-slate-500">Nazwa</p>
        <p className="break-words text-sm text-slate-200">{node.name}</p>
      </div>
      <div>
        <p className="mb-2 text-[10px] uppercase tracking-wide text-slate-500">Właściwości</p>
        {entries.length === 0 ? (
          <p className="text-xs text-slate-500">Brak</p>
        ) : (
          <dl className="space-y-2">
            {entries.map(([key, value]) => (
              <div
                key={key}
                className="rounded-md border border-slate-700 bg-slate-800/60 px-2 py-1.5"
              >
                <dt className="font-mono text-[10px] text-blue-300">{key}</dt>
                <dd className="mt-0.5 break-all text-xs text-slate-200">
                  {String(value ?? '—')}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  )
}
