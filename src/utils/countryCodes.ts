const ISO2_TO_ISO3: Record<string, string> = {
  AT: 'AUT',
  BE: 'BEL',
  BG: 'BGR',
  HR: 'HRV',
  CY: 'CYP',
  CZ: 'CZE',
  DK: 'DNK',
  EE: 'EST',
  FI: 'FIN',
  FR: 'FRA',
  DE: 'DEU',
  GR: 'GRC',
  EL: 'GRC',
  HU: 'HUN',
  IE: 'IRL',
  IT: 'ITA',
  LV: 'LVA',
  LT: 'LTU',
  LU: 'LUX',
  MT: 'MLT',
  NL: 'NLD',
  PL: 'POL',
  PT: 'PRT',
  RO: 'ROU',
  SK: 'SVK',
  SI: 'SVN',
  ES: 'ESP',
  SE: 'SWE',
  NO: 'NOR',
  CH: 'CHE',
  IS: 'ISL',
  LI: 'LIE',
  UK: 'GBR',
  GB: 'GBR',
}

export function normalizeCountryCode(input: string): string {
  const trimmed = input.trim().toUpperCase()
  if (!trimmed) return ''
  if (trimmed.length === 3) return trimmed
  return ISO2_TO_ISO3[trimmed] ?? trimmed
}
