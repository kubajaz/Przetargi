import { getDriver } from './neo4jDriver.mjs'
import { ensureGraphConstraints, resetConstraintsCache } from './graphConstraints.mjs'

/**
 * Wipes the entire graph: all nodes and relationships (batched).
 */
export async function clearEntireGraph() {
  const { client } = getDriver()

  try {
    const countRes = await client.submit('g.V().count()')
    const totalDeleted = Number(countRes?._items?.[0] ?? 0)
    await client.submit('g.V().drop().iterate()')

    resetConstraintsCache()
    await ensureGraphConstraints(true)

    return { ok: true, deleted: totalDeleted }
  } finally {}
}
