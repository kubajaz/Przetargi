import { getDriver } from './neo4jDriver.mjs'

const CONSTRAINTS = [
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

export async function ensureGraphConstraints(force = false) {
  const { client } = getDriver()

  try {
    await dropLegacyLocationConstraints(client)
    await dropLegacyOrgConstraints(client)

    if (constraintsApplied && !force) {
      return { applied: CONSTRAINTS.length, cached: true }
    }

    // JanusGraph (in-memory) does not expose Neo4j-style runtime constraints.
    // We enforce uniqueness via deterministic upserts in graphOperations.
    constraintsApplied = true
    return { applied: CONSTRAINTS.length, cached: false }
  } finally {}
}

export function resetConstraintsCache() {
  constraintsApplied = false
}

/** Compatibility hook kept for API parity. */
export async function dropLegacyLocationConstraints() {
  return true
}

/** Cleans legacy empty nip values (`nip: ''`). */
export async function dropLegacyOrgConstraints(client) {
  try {
    await client.submit(
      `g.V().hasLabel('Organization').has('nip','').sideEffect(properties('nip').drop()).iterate()`,
    )
  } catch {
    /* optional cleanup */
  }
}

export { CONSTRAINTS }
