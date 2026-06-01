import { getDriver } from './neo4jDriver.mjs'
import { ensureGraphConstraints } from './graphConstraints.mjs'

/**
 * @param {import('../src/types/graph.js').ParsedGraphData} data
 */
export async function sendToGraph(data) {
  await ensureGraphConstraints()
  const publicationId = data.publicationNumber ?? data.tenderId
  const orgId = data.orgId
  const orgName = data.orgName?.trim() || 'Unknown Organization'
  const procedureId = data.procedureId?.trim() || `proc:${publicationId}`

  const resolvedOrgId = await mergeOrganization({
    orgId,
    orgName,
    email: data.email,
    nip: data.nip,
    role: 'contracting_authority',
  })

  await upsertVertex('Procedure', 'id', procedureId, {
    id: procedureId,
    formType: data.formType ?? '',
    contractNature: data.contractNature ?? '',
    procedureType: data.procedureType ?? '',
    referenceNumber: data.procedureId ?? '',
    updatedAt: new Date().toISOString(),
  })

  await upsertVertex('Tender', 'id', publicationId, {
    id: publicationId,
    title: data.title ?? '',
    deadline: data.deadline ?? '',
    budget: data.budget ?? '',
    formType: data.formType ?? '',
    publicationDate: data.publicationDate ?? '',
    xmlFormat: data.xmlFormat ?? '',
    procedureId,
    updatedAt: new Date().toISOString(),
    nodeType: 'Publication',
  })

  await ensureEdge('Organization', 'id', resolvedOrgId, 'CONTRACTING_BODY', 'Tender', 'id', publicationId)
  await ensureEdge('Organization', 'id', resolvedOrgId, 'RUNS', 'Procedure', 'id', procedureId)
  await ensureEdge('Procedure', 'id', procedureId, 'HAS_PUBLICATION', 'Tender', 'id', publicationId)

  if (data.previousPublicationRef) {
    const prevId = normalizePreviousRef(data.previousPublicationRef)
    await upsertVertex('Tender', 'id', prevId, {
      id: prevId,
      title: prevId,
      isReferenceOnly: true,
      nodeType: 'Publication',
    })
    await ensureEdge('Tender', 'id', publicationId, 'UPDATES', 'Tender', 'id', prevId)
    await ensureEdge('Procedure', 'id', procedureId, 'HAS_PUBLICATION', 'Tender', 'id', prevId)
  }

  for (const lot of data.lots ?? []) {
    await upsertVertex('Lot', 'id', lot.id, {
      id: lot.id,
      number: lot.number ?? '',
      title: lot.title ?? '',
      estimatedValue: lot.estimatedValue ?? '',
      performancePlace: lot.performancePlace ?? '',
    })
    await ensureEdge('Tender', 'id', publicationId, 'HAS_PART', 'Lot', 'id', lot.id)
    await ensureEdge('Procedure', 'id', procedureId, 'HAS_LOT', 'Lot', 'id', lot.id)

    if (lot.cpv) {
      await upsertVertex('CPV', 'code', lot.cpv, {
        code: lot.cpv,
        description: lot.cpvDescription ?? '',
      })
      await ensureEdge('Lot', 'id', lot.id, 'FOR_CATEGORY', 'CPV', 'code', lot.cpv)
      await ensureEdge('Tender', 'id', publicationId, 'HAS_CPV', 'CPV', 'code', lot.cpv)
      await ensureEdge('Procedure', 'id', procedureId, 'HAS_CPV', 'CPV', 'code', lot.cpv)
    }

    const lotLocId = locationId(lot.nutsCode, lot.cityName)
    if (lotLocId) {
      await mergeLocation({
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
    await upsertVertex('CPV', 'code', code, { code, description })
    await ensureEdge('Tender', 'id', publicationId, 'HAS_CPV', 'CPV', 'code', code)
    await ensureEdge('Procedure', 'id', procedureId, 'HAS_CPV', 'CPV', 'code', code)
  }

  const buyerLocId = locationId(data.nutsCode, data.cityName ?? data.city)
  if (buyerLocId) {
    await mergeLocation({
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
    const appealsOrgId = await mergeOrganization({
      orgId: data.appealsBody.orgId,
      orgName: data.appealsBody.orgName,
      role: 'appeals_body',
    })
    await ensureEdge('Organization', 'id', appealsOrgId, 'APPEALS_FOR', 'Procedure', 'id', procedureId)
    await ensureEdge('Tender', 'id', publicationId, 'HAS_APPEALS_BODY', 'Organization', 'id', appealsOrgId)
  }

  for (const contractor of data.contractors ?? []) {
    if (!contractor.orgId || !contractor.orgName) continue
    const supplierOrgId = await mergeOrganization({
      orgId: contractor.orgId,
      orgName: contractor.orgName,
      nip: contractor.nationalId,
      role: 'contractor',
    })
    await ensureEdge('Organization', 'id', supplierOrgId, 'AWARDED', 'Tender', 'id', publicationId)
    await ensureEdge('Procedure', 'id', procedureId, 'HAS_SUPPLIER', 'Organization', 'id', supplierOrgId)
  }

  for (const change of data.changes ?? []) {
    const changeId = `${publicationId}:${change.section ?? 'general'}:${change.lotNo ?? 'all'}`
    await upsertVertex('Change', 'id', changeId, {
      id: changeId,
      section: change.section ?? '',
      lotNo: change.lotNo ?? '',
      oldValue: change.oldValue ?? '',
      newValue: change.newValue ?? '',
    })
    await ensureEdge('Tender', 'id', publicationId, 'HAS_CHANGE', 'Change', 'id', changeId)
  }

  return { ok: true, tenderId: publicationId, procedureId, orgId: resolvedOrgId }
}

function normalizeNip(nip) {
  const raw = nip?.trim()
  if (!raw) return null
  const n = raw.replace(/\s/g, '')
  return n.startsWith('PL') ? n : n
}

/**
 * Reuse existing Organization (by id, NIP, or exact name). Never writes empty `nip`.
 * @returns {Promise<string>} canonical `id` for subsequent MATCH/MERGE
 */
async function mergeOrganization(
  { orgId, orgName, nip, email, role = 'contracting_authority' },
) {
  const nipNorm = normalizeNip(nip)
  const nameNorm = orgName?.trim() || 'Unknown Organization'
  const emailNorm = email?.trim() || null
  const existingById = await findVertexBy('Organization', 'id', orgId)
  const existingByNip = nipNorm ? await findVertexBy('Organization', 'nip', nipNorm) : null
  const existingByName = !nipNorm ? await findOrganizationByNameWithoutNip(nameNorm) : null
  const canonicalId = existingById?.id ?? existingByNip?.id ?? existingByName?.id ?? orgId

  await upsertVertex('Organization', 'id', canonicalId, {
    id: canonicalId,
    name: nameNorm,
    role,
    email: emailNorm,
    nip: nipNorm,
  })
  return canonicalId
}

function locationId(nuts, city) {
  if (nuts?.trim()) return `nuts:${nuts.trim()}`
  if (city?.trim()) return `city:${city.trim().toLowerCase()}`
  return null
}

async function mergeLocation(
  {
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
  },
) {
  const canonicalLocation = (await findVertexBy('Location', 'id', locId))
    ?? ((nutsCode && (await findVertexBy('Location', 'nutsCode', nutsCode))) || null)
    ?? ((cityName && (await findVertexBy('Location', 'name', cityName))) || null)
  const canonicalLocId = canonicalLocation?.id ?? locId

  await upsertVertex('Location', 'id', canonicalLocId, {
    id: canonicalLocId,
    name: cityName ?? '',
    nutsCode: nutsCode ?? '',
    postcode: postcode ?? '',
    country: country ?? '',
  })

  if (voivodeshipName) {
    await upsertVertex('Voivodeship', 'name', voivodeshipName, {
      name: voivodeshipName,
      nutsCode: nutsCode ?? '',
    })
    await ensureEdge('Location', 'id', canonicalLocId, 'BELONGS_TO', 'Voivodeship', 'name', voivodeshipName)
  }

  if (linkTender) {
    await ensureEdge('Tender', 'id', publicationId, 'PERFORMED_AT', 'Location', 'id', canonicalLocId)
    await ensureEdge('Procedure', 'id', procedureId, 'LOCATED_IN', 'Location', 'id', canonicalLocId)
  }

  if (lotId) {
    await ensureEdge('Lot', 'id', lotId, 'PERFORMED_AT', 'Location', 'id', canonicalLocId)
  }
}

/** Uproszczone mapowanie NUTS → województwo (serwer). */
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

function normalizePreviousRef(ref) {
  const trimmed = String(ref).trim()
  const tail = trimmed.match(/(\d+)\s*-\s*(\d{4})\s*$/)
  if (tail) {
    return `${Number.parseInt(tail[1], 10)}-${tail[2]}`
  }
  const tedOjs = trimmed.match(/(\d{4})\/S\s*[\d-]+-(\d+)/i)
  if (tedOjs) {
    return `${Number.parseInt(tedOjs[2], 10)}-${tedOjs[1]}`
  }
  return `ref:${trimmed.replace(/\s+/g, '')}`
}

export { clearEntireGraph } from './graphClear.mjs'

export async function fetchGraphSnapshot() {
  const { client } = getDriver()
  const vertexRes = await client.submit(
    `g.V().project('elementId','label','props')
      .by(id())
      .by(label())
      .by(valueMap())
      .toList()`,
  )
  const edgeRes = await client.submit(
    `g.E().project('sourceId','targetId','type')
      .by(outV().id())
      .by(inV().id())
      .by(label())
      .toList()`,
  )

  const rawNodes = vertexRes?._items ?? []
  const nodes = rawNodes.map((raw) => {
    const n = normalizeVertexRecord(raw)
    const props = serializeProps(n.props)
    const primaryLabel = n.label ?? 'Node'
    return {
      id: graphKey(primaryLabel, props, n.elementId),
      elementId: n.elementId,
      label: primaryLabel,
      labels: [primaryLabel],
      properties: props,
      displayName: buildDisplayName(primaryLabel, props),
    }
  })
  const nodeByElementId = new Map(nodes.map((n) => [n.elementId, n.id]))
  const links = (edgeRes?._items ?? [])
    .map((raw) => {
      const e = normalizeEdgeRecord(raw)
      return {
        source: nodeByElementId.get(e.sourceId),
        target: nodeByElementId.get(e.targetId),
        type: e.type,
      }
    })
    .filter((e) => e.source && e.target)

  return { nodes, links }
}

function normalizeVertexRecord(raw) {
  const fallback = { elementId: undefined, label: 'Node', props: {} }
  const rec = asObjectLike(raw)
  if (!rec) return fallback
  const props = rec.props ?? rec.properties ?? {}
  const elementId = asString(rec.elementId ?? rec.id ?? rec['@id'] ?? rec.ID)
  const label = asString(rec.label ?? rec['@label'] ?? rec.type ?? rec.nodeLabel) ?? 'Node'
  return { elementId, label, props: normalizePropertiesShape(props) }
}

function normalizeEdgeRecord(raw) {
  const rec = asObjectLike(raw)
  if (!rec) return { sourceId: undefined, targetId: undefined, type: 'RELATED' }
  return {
    sourceId: asString(rec.sourceId ?? rec.outV ?? rec.outVertexId ?? rec.from),
    targetId: asString(rec.targetId ?? rec.inV ?? rec.inVertexId ?? rec.to),
    type: asString(rec.type ?? rec.label ?? rec.edgeLabel) ?? 'RELATED',
  }
}

function normalizePropertiesShape(props) {
  const rec = asObjectLike(props)
  if (!rec) return {}
  const out = {}
  for (const [k, v] of Object.entries(rec)) {
    if (Array.isArray(v)) out[k] = v[0]
    else if (v && typeof v === 'object' && 'value' in v) out[k] = v.value
    else out[k] = v
  }
  return out
}

function asString(v) {
  if (v === undefined || v === null) return undefined
  return String(v)
}

function asObjectLike(value) {
  if (!value) return null
  if (typeof value === 'object' && !Array.isArray(value)) return value
  if (Array.isArray(value) && value.length % 2 === 0) {
    const out = {}
    for (let i = 0; i < value.length; i += 2) {
      const k = value[i]
      const key = typeof k === 'string' ? k : asString(k)
      out[key ?? `k${i}`] = value[i + 1]
    }
    return out
  }
  return null
}

function graphKey(label, props, elementId) {
  switch (label) {
    case 'Organization':
      return `org:${props.id ?? props.nip ?? elementId}`
    case 'Procedure':
      return `proc:${props.id ?? elementId}`
    case 'Tender':
      return `tender:${props.id ?? elementId}`
    case 'Lot':
      return `lot:${props.id ?? elementId}`
    case 'CPV':
      return `cpv:${props.code ?? elementId}`
    case 'Location':
      return `loc:${props.id ?? props.name ?? elementId}`
    case 'Voivodeship':
      return `voiv:${props.name ?? elementId}`
    case 'Change':
      return `change:${props.id ?? elementId}`
    default:
      return `node:${elementId}`
  }
}

async function findVertexBy(vertexLabel, propertyName, propertyValue) {
  const { client } = getDriver()
  const res = await client.submit(
    `g.V().hasLabel(vLabel).has(pName, pValue).limit(1).map{
       v = it.get()
       idVal = v.property('id').isPresent() ? v.property('id').value() : null
       [id: idVal]
     }.toList()`,
    { vLabel: vertexLabel, pName: propertyName, pValue: propertyValue },
  )
  return res?._items?.[0] ?? null
}

async function findOrganizationByNameWithoutNip(name) {
  const { client } = getDriver()
  const res = await client.submit(
    `g.V().hasLabel('Organization').has('name', name).filter{ !it.get().property('nip').isPresent() }.limit(1).map{
       v = it.get()
       [id: v.property('id').isPresent() ? v.property('id').value() : null]
     }.toList()`,
    { name },
  )
  return res?._items?.[0] ?? null
}

async function upsertVertex(vertexLabel, propertyName, propertyValue, props) {
  const { client } = getDriver()
  await client.submit(
    `v = g.V().hasLabel(vLabel).has(pName, pValue).tryNext().orElseGet{ g.addV(vLabel).property(pName, pValue).next() };
     props.each { k, val -> if (val != null && (!(val instanceof String) || val != '')) { v.property(k, val) } };
     null`,
    { vLabel: vertexLabel, pName: propertyName, pValue: propertyValue, props },
  )
}

async function ensureEdge(outLabel, outKey, outValue, edgeLabel, inLabel, inKey, inValue) {
  const { client } = getDriver()
  await client.submit(
    `a = g.V().hasLabel(outLabel).has(outKey, outValue).limit(1).next();
     b = g.V().hasLabel(inLabel).has(inKey, inValue).limit(1).next();
     exists = g.V(a.id()).outE(edgeLabel).filter{ it.get().inVertex().id() == b.id() }.hasNext();
     if (!exists) { g.V(a.id()).addE(edgeLabel).to(__.V(b.id())).iterate(); }
     null`,
    { outLabel, outKey, outValue, edgeLabel, inLabel, inKey, inValue },
  )
}

function serializeProps(props) {
  const out = {}
  for (const [key, value] of Object.entries(props)) {
    if (value && typeof value === 'object' && typeof value.toString === 'function') {
      const proto = Object.getPrototypeOf(value)?.constructor?.name
      if (proto === 'Integer' || proto === 'Float') {
        out[key] = value.toNumber()
      } else if (proto === 'DateTime' || proto === 'Date') {
        out[key] = value.toString()
      } else {
        out[key] = value.toString()
      }
    } else {
      out[key] = value
    }
  }
  return out
}

function buildDisplayName(label, props) {
  switch (label) {
    case 'Organization':
      return props.name ?? props.id ?? 'Organization'
    case 'Procedure':
      return props.referenceNumber
        ? `${props.id} (${props.referenceNumber})`
        : (props.id ?? 'Procedure')
    case 'Tender':
    case 'Publication':
      return props.title ?? props.id ?? 'Publication'
    case 'Lot':
      return props.title
        ? `Pakiet ${props.number}: ${props.title}`
        : `Pakiet ${props.number ?? props.id}`
    case 'CPV':
      return props.description
        ? `${props.code} — ${props.description}`
        : (props.code ?? 'CPV')
    case 'Location':
      return props.nutsCode
        ? `${props.name ?? props.id} (${props.nutsCode})`
        : (props.name ?? props.id ?? 'Location')
    case 'Voivodeship':
      return props.name ?? 'Voivodeship'
    case 'Change':
      return props.section ? `Zmiana ${props.section}` : 'Change'
    default:
      return label
  }
}
