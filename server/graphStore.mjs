/**
 * Clean in-memory graph store.
 * Keeps API contract unchanged: /api/graph/* endpoints and GraphSnapshot shape.
 */

const nodesById = new Map()
const edgesByKey = new Map()
const entityIndex = new Map()

const CONSTRAINT_KEYS = [
  'Organization.id',
  'Procedure.id',
  'Tender.id',
  'Lot.id',
  'CPV.code',
  'Location.id',
  'Voivodeship.name',
  'Change.id',
]

let constraintsApplied = false

export async function verifyConnectivity() {
  return { ok: true, engine: 'in-memory-graph' }
}

export async function ensureGraphConstraints(force = false) {
  if (!constraintsApplied || force) constraintsApplied = true
  return { applied: CONSTRAINT_KEYS.length, cached: !force }
}

export async function clearEntireGraph() {
  const deleted = nodesById.size
  nodesById.clear()
  edgesByKey.clear()
  entityIndex.clear()
  constraintsApplied = false
  await ensureGraphConstraints(true)
  return { ok: true, deleted }
}

export async function fetchGraphSnapshot() {
  const nodes = [...nodesById.values()]
  const links = [...edgesByKey.values()].map((e) => ({
    source: e.source,
    target: e.target,
    type: e.type,
  }))
  return { nodes, links }
}

/**
 * @param {import('../src/types/graph.js').ParsedGraphData} data
 */
export async function sendToGraph(data) {
  await ensureGraphConstraints()

  const publicationId = data.publicationNumber ?? data.tenderId
  const procedureId = data.procedureId?.trim() || `proc:${publicationId}`
  const orgId = data.orgId
  const orgName = data.orgName?.trim() || 'Unknown Organization'
  const resolvedOrgId = mergeOrganization({
    orgId,
    orgName,
    nip: data.nip,
    email: data.email,
    role: 'contracting_authority',
  })

  upsertEntity('Procedure', 'id', procedureId, {
    id: procedureId,
    formType: data.formType ?? '',
    contractNature: data.contractNature ?? '',
    procedureType: data.procedureType ?? '',
    referenceNumber: data.procedureId ?? '',
    updatedAt: new Date().toISOString(),
  })

  upsertEntity('Tender', 'id', publicationId, {
    id: publicationId,
    title: data.title ?? '',
    deadline: data.deadline ?? '',
    budget: data.budget ?? '',
    formType: data.formType ?? '',
    publicationDate: data.publicationDate ?? '',
    xmlFormat: data.xmlFormat ?? '',
    procedureId,
    updatedAt: new Date().toISOString(),
  })

  ensureEdge(entityNodeId('Organization', 'id', resolvedOrgId), 'CONTRACTING_BODY', entityNodeId('Tender', 'id', publicationId))
  ensureEdge(entityNodeId('Tender', 'id', publicationId), 'IN_PROCEDURE', entityNodeId('Procedure', 'id', procedureId))

  if (data.previousPublicationRef) {
    const prevId = normalizePreviousRef(data.previousPublicationRef)
    upsertEntity('Tender', 'id', prevId, {
      id: prevId,
      title: prevId,
      isReferenceOnly: true,
    })
    ensureEdge(entityNodeId('Tender', 'id', publicationId), 'UPDATES', entityNodeId('Tender', 'id', prevId))
  }

  for (const lot of data.lots ?? []) {
    upsertEntity('Lot', 'id', lot.id, {
      id: lot.id,
      number: lot.number ?? '',
      title: lot.title ?? '',
      estimatedValue: lot.estimatedValue ?? '',
      performancePlace: lot.performancePlace ?? '',
    })
    ensureEdge(entityNodeId('Tender', 'id', publicationId), 'HAS_PART', entityNodeId('Lot', 'id', lot.id))

    if (lot.cpv) {
      upsertEntity('CPV', 'code', lot.cpv, {
        code: lot.cpv,
        description: lot.cpvDescription ?? '',
      })
      ensureEdge(entityNodeId('Lot', 'id', lot.id), 'FOR_CATEGORY', entityNodeId('CPV', 'code', lot.cpv))
    }

    const lotLocId = locationId(lot.nutsCode, lot.cityName)
    if (lotLocId) {
      mergeLocation({
        locId: lotLocId,
        cityName: lot.cityName ?? lot.nutsCode,
        nutsCode: lot.nutsCode ?? '',
        country: data.countryCode ?? '',
        postcode: data.postcode ?? '',
        voivodeshipName: lot.nutsCode ? voivodeshipFromNutsCode(lot.nutsCode) : data.voivodeshipName ?? '',
        publicationId,
        procedureId,
        lotId: lot.id,
        linkTender: false,
      })
    }
  }

  const cpvEntries = data.cpvEntries?.length
    ? data.cpvEntries
    : (data.cpvCodes ?? []).map((code) => ({ code, description: '' }))

  for (const entry of cpvEntries) {
    const code = entry.code ?? entry
    const description = typeof entry === 'object' ? (entry.description ?? '') : ''
    upsertEntity('CPV', 'code', code, { code, description })
    ensureEdge(entityNodeId('Tender', 'id', publicationId), 'HAS_CPV', entityNodeId('CPV', 'code', code))
  }

  const buyerLocId = locationId(data.nutsCode, data.cityName ?? data.city)
  if (buyerLocId) {
    mergeLocation({
      locId: buyerLocId,
      cityName: data.cityName ?? data.city ?? data.nutsCode,
      nutsCode: data.nutsCode ?? '',
      country: data.countryCode ?? '',
      postcode: data.postcode ?? '',
      voivodeshipName: data.voivodeshipName ?? '',
      publicationId,
      procedureId,
      linkTender: true,
    })
  }

  if (data.appealsBody?.orgId && data.appealsBody?.orgName) {
    const appealsOrgId = mergeOrganization({
      orgId: data.appealsBody.orgId,
      orgName: data.appealsBody.orgName,
      role: 'appeals_body',
    })
    ensureEdge(entityNodeId('Tender', 'id', publicationId), 'HAS_APPEALS_BODY', entityNodeId('Organization', 'id', appealsOrgId))
  }

  for (const contractor of data.contractors ?? []) {
    if (!contractor.orgId || !contractor.orgName) continue
    const supplierOrgId = mergeOrganization({
      orgId: contractor.orgId,
      orgName: contractor.orgName,
      nip: contractor.nationalId,
      role: 'contractor',
    })
    ensureEdge(entityNodeId('Organization', 'id', supplierOrgId), 'AWARDED', entityNodeId('Tender', 'id', publicationId))
  }

  for (const change of data.changes ?? []) {
    const changeId = `${publicationId}:${change.section ?? 'general'}:${change.lotNo ?? 'all'}`
    upsertEntity('Change', 'id', changeId, {
      id: changeId,
      section: change.section ?? '',
      lotNo: change.lotNo ?? '',
      oldValue: change.oldValue ?? '',
      newValue: change.newValue ?? '',
    })
    ensureEdge(entityNodeId('Tender', 'id', publicationId), 'HAS_CHANGE', entityNodeId('Change', 'id', changeId))
  }

  return { ok: true, tenderId: publicationId, procedureId, orgId: resolvedOrgId }
}

function entityNodeId(label, key, value) {
  return entityIndex.get(`${label}:${key}:${String(value)}`)
}

function upsertEntity(label, uniqueKey, uniqueValue, props) {
  const indexKey = `${label}:${uniqueKey}:${String(uniqueValue)}`
  const existingNodeId = entityIndex.get(indexKey)
  const nodeId = existingNodeId ?? buildNodeId(label, props)
  const prev = nodesById.get(nodeId)
  const mergedProps = mergeNonEmpty(prev?.properties ?? {}, props)
  const node = {
    id: nodeId,
    elementId: nodeId,
    label,
    labels: [label],
    properties: mergedProps,
    displayName: buildDisplayName(label, mergedProps),
  }
  nodesById.set(nodeId, node)
  entityIndex.set(indexKey, nodeId)

  if (label === 'Organization') {
    if (mergedProps.id) entityIndex.set(`Organization:id:${mergedProps.id}`, nodeId)
    if (mergedProps.nip) entityIndex.set(`Organization:nip:${mergedProps.nip}`, nodeId)
    if (mergedProps.name) entityIndex.set(`Organization:name:${String(mergedProps.name).toLowerCase()}`, nodeId)
  }
  if (label === 'Location') {
    if (mergedProps.id) entityIndex.set(`Location:id:${mergedProps.id}`, nodeId)
    if (mergedProps.nutsCode) entityIndex.set(`Location:nutsCode:${mergedProps.nutsCode}`, nodeId)
    if (mergedProps.name) entityIndex.set(`Location:name:${mergedProps.name}`, nodeId)
  }

  return nodeId
}

function ensureEdge(source, type, target) {
  if (!source || !target) return
  const key = `${source}|${type}|${target}`
  if (!edgesByKey.has(key)) edgesByKey.set(key, { source, target, type })
}

function mergeOrganization({ orgId, orgName, nip, email, role = 'contracting_authority' }) {
  const nipNorm = normalizeNip(nip)
  const nameNorm = orgName?.trim() || 'Unknown Organization'
  const existingById = entityIndex.get(`Organization:id:${orgId}`)
  const existingByNip = nipNorm ? entityIndex.get(`Organization:nip:${nipNorm}`) : null
  const existingByName = !nipNorm ? entityIndex.get(`Organization:name:${nameNorm.toLowerCase()}`) : null
  const nodeId = existingById ?? existingByNip ?? existingByName ?? upsertEntity('Organization', 'id', orgId, { id: orgId, name: nameNorm })
  const node = nodesById.get(nodeId)
  const canonicalId = node?.properties?.id ?? orgId
  upsertEntity('Organization', 'id', canonicalId, {
    id: canonicalId,
    name: nameNorm,
    role,
    email: email ?? '',
    nip: nipNorm,
  })
  return canonicalId
}

function mergeLocation({
  locId,
  cityName,
  nutsCode,
  country,
  postcode,
  voivodeshipName,
  publicationId,
  procedureId,
  lotId,
  linkTender,
}) {
  const existing =
    entityIndex.get(`Location:id:${locId}`)
    ?? (nutsCode ? entityIndex.get(`Location:nutsCode:${nutsCode}`) : null)
    ?? (cityName ? entityIndex.get(`Location:name:${cityName}`) : null)

  const canonicalLocId = existing
    ? (nodesById.get(existing)?.properties?.id ?? locId)
    : locId

  upsertEntity('Location', 'id', canonicalLocId, {
    id: canonicalLocId,
    name: cityName ?? '',
    nutsCode: nutsCode ?? '',
    postcode: postcode ?? '',
    country: country ?? '',
  })

  if (voivodeshipName) {
    upsertEntity('Voivodeship', 'name', voivodeshipName, {
      name: voivodeshipName,
      nutsCode: nutsCode ?? '',
    })
    ensureEdge(entityNodeId('Location', 'id', canonicalLocId), 'BELONGS_TO', entityNodeId('Voivodeship', 'name', voivodeshipName))
  }
  if (linkTender) {
    ensureEdge(entityNodeId('Tender', 'id', publicationId), 'PERFORMED_AT', entityNodeId('Location', 'id', canonicalLocId))
  }
  if (lotId) {
    ensureEdge(entityNodeId('Lot', 'id', lotId), 'PERFORMED_AT', entityNodeId('Location', 'id', canonicalLocId))
  }
}

function buildNodeId(label, props) {
  switch (label) {
    case 'Organization':
      return `org:${props.id ?? props.nip ?? 'unknown'}`
    case 'Procedure':
      return `proc:${props.id ?? 'unknown'}`
    case 'Tender':
      return `tender:${props.id ?? 'unknown'}`
    case 'Lot':
      return `lot:${props.id ?? 'unknown'}`
    case 'CPV':
      return `cpv:${props.code ?? 'unknown'}`
    case 'Location':
      return `loc:${props.id ?? props.name ?? 'unknown'}`
    case 'Voivodeship':
      return `voiv:${props.name ?? 'unknown'}`
    case 'Change':
      return `change:${props.id ?? 'unknown'}`
    default:
      return `node:${Math.random().toString(36).slice(2)}`
  }
}

function mergeNonEmpty(base, patch) {
  const out = { ...base }
  for (const [k, v] of Object.entries(patch ?? {})) {
    if (v === null || v === undefined) continue
    if (typeof v === 'string' && v === '') continue
    out[k] = v
  }
  return out
}

function normalizeNip(nip) {
  const raw = nip?.trim()
  if (!raw) return null
  return raw.replace(/\s/g, '')
}

function locationId(nuts, city) {
  if (nuts?.trim()) return `nuts:${nuts.trim()}`
  if (city?.trim()) return `city:${city.trim().toLowerCase()}`
  return null
}

function normalizePreviousRef(ref) {
  const trimmed = String(ref).trim()
  const tail = trimmed.match(/(\d+)\s*-\s*(\d{4})\s*$/)
  if (tail) return `${Number.parseInt(tail[1], 10)}-${tail[2]}`
  const tedOjs = trimmed.match(/(\d{4})\/S\s*[\d-]+-(\d+)/i)
  if (tedOjs) return `${Number.parseInt(tedOjs[2], 10)}-${tedOjs[1]}`
  return `ref:${trimmed.replace(/\s+/g, '')}`
}

function voivodeshipFromNutsCode(nuts) {
  const map = {
    PL11: 'dolnośląskie',
    PL12: 'kujawsko-pomorskie',
    PL14: 'lubelskie',
    PL15: 'lubuskie',
    PL16: 'łódzkie',
    PL17: 'małopolskie',
    PL18: 'mazowieckie',
    PL19: 'opolskie',
    PL21: 'podkarpackie',
    PL22: 'podlaskie',
    PL23: 'pomorskie',
    PL24: 'śląskie',
    PL25: 'świętokrzyskie',
    PL26: 'warmińsko-mazurskie',
    PL27: 'wielkopolskie',
    PL28: 'zachodniopomorskie',
    PL127: 'mazowieckie',
  }
  const prefix = nuts?.slice(0, 4) ?? nuts?.slice(0, 5)
  return map[nuts] ?? map[prefix] ?? undefined
}

function buildDisplayName(label, props) {
  switch (label) {
    case 'Organization':
      return props.name ?? props.id ?? 'Organization'
    case 'Procedure':
      return props.referenceNumber ? `${props.id} (${props.referenceNumber})` : (props.id ?? 'Procedure')
    case 'Tender':
      return props.title ?? props.id ?? 'Publication'
    case 'Lot':
      return props.title ? `Pakiet ${props.number}: ${props.title}` : `Pakiet ${props.number ?? props.id}`
    case 'CPV':
      return props.description ? `${props.code} — ${props.description}` : (props.code ?? 'CPV')
    case 'Location':
      return props.nutsCode ? `${props.name ?? props.id} (${props.nutsCode})` : (props.name ?? props.id ?? 'Location')
    case 'Voivodeship':
      return props.name ?? 'Voivodeship'
    case 'Change':
      return props.section ? `Zmiana ${props.section}` : 'Change'
    default:
      return label
  }
}
