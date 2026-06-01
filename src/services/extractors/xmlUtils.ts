import { XMLParser } from 'fast-xml-parser'
import type { ParsedGraphData } from '../../types/graph'

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
  parseTagValue: false,
  isArray: (name) => {
    const tag = localName(name)
    return [
      'OBJECT_DESCR',
      'AWARDED_CONTRACT',
      'CONTRACTOR',
      'CHANGE',
      'CPV_ADDITIONAL',
      'VALUE',
      'ORGANIZATION',
      'Organization',
      'LOT',
      'TENDERING_PARTY',
      'TenderingParty',
      'Tenderer',
      'LotResult',
      'Change',
      'ProcurementProjectLot',
      'ProcurementProject',
    ].includes(tag)
  },
})

export function parseXmlDocument(xml: string): unknown {
  return parser.parse(xml)
}

export function localName(tag: string): string {
  const idx = tag.indexOf(':')
  return idx >= 0 ? tag.slice(idx + 1) : tag
}

export function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value == null) return []
  return Array.isArray(value) ? value : [value]
}

export function textVal(node: unknown): string | undefined {
  if (node == null) return undefined
  if (typeof node === 'string' || typeof node === 'number') return String(node).trim() || undefined
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>
    if ('#text' in obj) return textVal(obj['#text'])
    if ('@_VALUE' in obj) return textVal(obj['@_VALUE'])
    if ('@_CODE' in obj && !('#text' in obj)) return textVal(obj['@_CODE'])
  }
  return undefined
}

export function attr(node: unknown, name: string): string | undefined {
  if (!node || typeof node !== 'object') return undefined
  const obj = node as Record<string, unknown>
  return textVal(obj[`@_${name}`])
}

export function firstText(...nodes: unknown[]): string | undefined {
  for (const n of nodes) {
    const t = textVal(n)
    if (t) return t
  }
  return undefined
}

export function collectByLocalName(
  root: unknown,
  targetLocal: string,
  max = 200,
): unknown[] {
  const out: unknown[] = []
  const walk = (node: unknown) => {
    if (out.length >= max || node == null) return
    if (typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const item of node) walk(item)
      return
    }
    const obj = node as Record<string, unknown>
    for (const [key, value] of Object.entries(obj)) {
      if (localName(key) === targetLocal) out.push(value)
      walk(value)
    }
  }
  walk(root)
  return out
}

const EFORMS_ROOTS = [
  'ContractNotice',
  'ContractAwardNotice',
  'PriorInformationNotice',
  'ContractModificationNotice',
  'QualificationSystemNotice',
  'SubcontractNotice',
  'BusinessRegistrationInformationNotice',
]

export function detectXmlFormat(doc: unknown): 'eforms-ubl' | 'unknown' {
  if (!doc || typeof doc !== 'object') return 'unknown'
  const keys = Object.keys(doc as object)
  if (keys.some((k) => localName(k) === 'TED_EXPORT')) return 'unknown'
  if (keys.some((k) => EFORMS_ROOTS.includes(localName(k)))) return 'eforms-ubl'
  return 'unknown'
}

export function getXmlRoot(doc: unknown): Record<string, unknown> | null {
  if (!doc || typeof doc !== 'object') return null
  return doc as Record<string, unknown>
}

/** 2024/S 001-000009 → 9-2024 */
export function ojsDocToPublicationNumber(noDocOjs?: string): string | undefined {
  if (!noDocOjs) return undefined
  const m = noDocOjs.match(/(\d+)-(\d{4})$/)
  if (!m) return undefined
  const seq = String(Number.parseInt(m[1], 10))
  return `${seq}-${m[2]}`
}

export function formatCpvCode(base: string, check?: string): string {
  return check ? `${base}-${check}` : base
}

export function trackFields(data: Partial<ParsedGraphData>): string[] {
  const fields: string[] = []
  const add = (name: string, val: unknown) => {
    if (val != null && val !== '' && !(Array.isArray(val) && val.length === 0)) {
      fields.push(name)
    }
  }
  add('publicationNumber', data.publicationNumber ?? data.tenderId)
  add('procedureId', data.procedureId)
  add('previousPublicationRef', data.previousPublicationRef)
  add('orgName', data.orgName)
  add('orgId', data.orgId)
  add('nip', data.nip)
  add('email', data.email)
  add('title', data.title)
  add('deadline', data.deadline)
  add('budget', data.budget)
  add('cpvEntries', data.cpvEntries)
  add('lots', data.lots)
  add('cityName', data.cityName)
  add('nutsCode', data.nutsCode)
  add('voivodeshipName', data.voivodeshipName)
  add('countryCode', data.countryCode)
  add('contractors', data.contractors)
  add('changes', data.changes)
  add('publicationDate', data.publicationDate)
  add('contractNature', data.contractNature)
  add('procedureType', data.procedureType)
  add('appealsBody', data.appealsBody)
  return fields
}
