import type { TedNotice } from '../types/ted'
import type {
  ExtractionFieldReport,
  ExtractionSummary,
  ForceGraphData,
  GraphSnapshot,
  ParsedGraphData,
} from '../types/graph'
import { NODE_COLORS, NODE_SIZES } from '../types/graph'
import {
  buildExtractionReport,
  extractFromNoticeXml,
  extractFromXml,
} from './extractors/extractorFactory'
import { buildParsedGraphSummary } from './extractors/parsedGraphSummary'
import { fetchNoticeXml } from './tedXml'
import {
  clearGraphInNeo4j,
  fetchGraphFromNeo4j,
  parseNeo4jError,
  refreshGraphConstraints,
  sendToGraph as postToNeo4j,
} from './neo4jClient'

export { parseNeo4jError, buildExtractionReport }

export async function extractGraphDataFromXml(
  notice: TedNotice,
  xml?: string,
): Promise<ParsedGraphData | null> {
  const source = xml ?? (await fetchNoticeXml(notice))
  const parsed = extractFromNoticeXml(notice, source)
  if (parsed) {
    parsed.publicationNumber = parsed.publicationNumber ?? parsed.tenderId
  }
  return parsed
}

export function extractGraphDataFromXmlString(
  xml: string,
  hints?: {
    publicationNumber?: string
    formType?: string
    fallbackTitle?: string
    fallbackOrg?: string
  },
): ParsedGraphData | null {
  return extractFromXml(xml, hints)
}

export function buildExtractionSummary(data: ParsedGraphData): ExtractionSummary {
  return buildParsedGraphSummary(data)
}

export async function ingestNoticeToGraph(
  data: ParsedGraphData,
): Promise<ParsedGraphData> {
  await postToNeo4j(data)
  return data
}

export async function sendToGraph(data: ParsedGraphData): Promise<void> {
  await postToNeo4j(data)
}

export function recordsToForceGraph(snapshot: GraphSnapshot): ForceGraphData {
  const nodeIds = new Set(snapshot.nodes.map((n) => n.id))

  const nodes = snapshot.nodes.map((node) => ({
    id: node.id,
    name: node.displayName,
    label: node.label,
    val: NODE_SIZES[node.label] ?? 2,
    color: NODE_COLORS[node.label] ?? '#94a3b8',
    properties: node.properties,
    elementId: node.elementId,
  }))

  const links = snapshot.links
    .filter((link) => nodeIds.has(link.source) && nodeIds.has(link.target))
    .map((link) => ({
      source: link.source,
      target: link.target,
      type: link.type,
    }))

  return { nodes, links }
}

export async function loadForceGraphData(): Promise<ForceGraphData> {
  const snapshot = await fetchGraphFromNeo4j()
  return recordsToForceGraph(snapshot)
}

export async function clearEntireGraph(): Promise<number> {
  const result = await clearGraphInNeo4j()
  return result.deleted
}

export async function refreshConstraints(): Promise<number> {
  const result = await refreshGraphConstraints()
  return result.applied
}

export type { ExtractionFieldReport }
