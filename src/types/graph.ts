export type GraphNodeLabel =
  | 'Organization'
  | 'Procedure'
  | 'Tender'
  | 'Publication'
  | 'Lot'
  | 'CPV'
  | 'Location'
  | 'Voivodeship'
  | string

export type TedFormType =
  | 'competition'
  | 'result'
  | 'planning'
  | 'change'
  | 'cont-modif'
  | 'dir-awa-pre'
  | 'bri'

export interface CpvEntry {
  code: string
  description?: string
}

export interface TenderLot {
  number: string
  id: string
  title?: string
  cpv?: string
  cpvDescription?: string
  nutsCode?: string
  cityName?: string
  estimatedValue?: string
  performancePlace?: string
}

export interface AppealsBodyEntity {
  orgId: string
  orgName: string
  email?: string
  city?: string
}

export interface ContractorEntity {
  orgId: string
  orgName: string
  nationalId?: string
  email?: string
  city?: string
  country?: string
}

export interface ChangeEntry {
  section?: string
  lotNo?: string
  oldValue?: string
  newValue?: string
}

export interface ParsedGraphData {
  formType?: TedFormType | string
  /** Publication id (publication-number) — stored on Tender node */
  tenderId: string
  publicationNumber?: string
  procedureId?: string
  previousPublicationRef?: string
  noticeIdentifier?: string
  orgId: string
  orgName: string
  nip?: string
  email?: string
  title: string
  deadline?: string
  budget?: string
  cpvEntries: CpvEntry[]
  /** @deprecated legacy */
  cpvCodes?: string[]
  lots: TenderLot[]
  cityName?: string
  city?: string
  postcode?: string
  nutsCode?: string
  voivodeshipName?: string
  countryCode?: string
  publicationDate?: string
  contractNature?: string
  procedureType?: string
  contractors?: ContractorEntity[]
  appealsBody?: AppealsBodyEntity
  changes?: ChangeEntry[]
  extractedFields?: string[]
  xmlFormat?: 'eforms-ubl' | 'unknown'
}

export interface ExtractionFieldReport {
  formType: string
  publicationNumber: string
  xmlFormat: string
  extractedFields: string[]
  missingImportant: string[]
  sample: Partial<ParsedGraphData>
}

export interface ExtractionSummary {
  organizations: number
  procedures: number
  tenders: number
  lots: number
  cpvCount: number
  locations: number
  voivodeships: number
  contractors: number
  label: string
}

export interface GraphNodeProperties {
  [key: string]: string | number | boolean | null | undefined
}

export interface GraphNodeDTO {
  id: string
  elementId?: string
  label: GraphNodeLabel
  labels: string[]
  properties: GraphNodeProperties
  displayName: string
}

export interface GraphLinkDTO {
  source: string
  target: string
  type: string
}

export interface GraphSnapshot {
  nodes: GraphNodeDTO[]
  links: GraphLinkDTO[]
}

export interface ForceGraphNode {
  id: string
  name: string
  label: GraphNodeLabel
  val: number
  color: string
  properties: GraphNodeProperties
  elementId?: string
  x?: number
  y?: number
}

export interface ForceGraphLink {
  source: string
  target: string
  type: string
}

export interface ForceGraphData {
  nodes: ForceGraphNode[]
  links: ForceGraphLink[]
}

export const NODE_COLORS: Record<string, string> = {
  Organization: '#3b82f6',
  Procedure: '#8b5cf6',
  Tender: '#ef4444',
  Publication: '#ef4444',
  Lot: '#eab308',
  CPV: '#22c55e',
  Location: '#f97316',
  Voivodeship: '#a855f7',
}

export const NODE_SIZES: Record<string, number> = {
  Organization: 3,
  Procedure: 5,
  Tender: 4,
  Publication: 4,
  Lot: 2.5,
  CPV: 2,
  Location: 2,
  Voivodeship: 6,
}
