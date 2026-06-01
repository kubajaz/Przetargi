import type { ExtractionSummary, ParsedGraphData } from '../../types/graph'

export function buildParsedGraphSummary(data: ParsedGraphData): ExtractionSummary {
  const cpvSet = new Set<string>()
  for (const e of data.cpvEntries) cpvSet.add(e.code)
  for (const lot of data.lots) {
    if (lot.cpv) cpvSet.add(lot.cpv)
  }

  const locIds = new Set<string>()
  if (data.nutsCode) locIds.add(`nuts:${data.nutsCode}`)
  else if (data.cityName) locIds.add(`city:${data.cityName}`)
  for (const lot of data.lots) {
    if (lot.nutsCode) locIds.add(`nuts:${lot.nutsCode}`)
    else if (lot.cityName) locIds.add(`city:${lot.cityName}`)
  }

  const organizations =
    (data.orgName ? 1 : 0) + (data.appealsBody ? 1 : 0) + (data.contractors?.length ?? 0)
  const procedures = data.procedureId ? 1 : 0
  const lotCount = data.lots.length
  const cpvCount = cpvSet.size
  const locations = locIds.size
  const voivodeships = data.voivodeshipName ? 1 : 0
  const contractors = data.contractors?.length ?? 0

  return {
    organizations,
    procedures,
    tenders: 1,
    lots: lotCount,
    cpvCount,
    locations,
    voivodeships,
    contractors,
    label: [
      `Org ${organizations}`,
      `Proc ${procedures}`,
      `Publikacja 1`,
      lotCount ? `Pakiety ${lotCount}` : null,
      `CPV ${cpvCount}`,
      locations ? `Lok. ${locations}` : null,
      voivodeships ? `Woj. ${voivodeships}` : null,
    ]
      .filter(Boolean)
      .join(' · '),
  }
}

/** @deprecated użyj buildParsedGraphSummary */
export const buildCompetitionGraphSummary = buildParsedGraphSummary
