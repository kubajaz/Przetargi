/**
 * Polish NUTS level-2 codes → Województwo (TED place-of-performance / NUTS fields).
 * @see https://ec.europa.eu/eurostat/web/nuts
 */
export const NUTS_TO_VOIVODESHIP: Record<string, string> = {
  PL21: 'Małopolskie',
  PL22: 'Śląskie',
  PL41: 'Wielkopolskie',
  PL42: 'Zachodniopomorskie',
  PL43: 'Lubuskie',
  PL51: 'Dolnośląskie',
  PL52: 'Opolskie',
  PL61: 'Kujawsko-Pomorskie',
  PL62: 'Warmińsko-Mazurskie',
  PL63: 'Pomorskie',
  PL71: 'Łódzkie',
  PL72: 'Świętokrzyskie',
  PL81: 'Lubelskie',
  PL82: 'Podkarpackie',
  PL84: 'Podlaskie',
  PL91: 'Wielkopolskie',
  PL92: 'Mazowieckie',
}

export function voivodeshipFromNuts(nutsCode: string): string | undefined {
  const normalized = nutsCode.trim().toUpperCase()
  const key = normalized.length >= 4 ? normalized.slice(0, 4) : normalized
  return NUTS_TO_VOIVODESHIP[key]
}

export function extractNutsCode(text: string): string | undefined {
  const patterns = [
    /\b(PL\d{2})\b/i,
    /nuts(?:-3)?[:\s]+(PL\d{2,4})/i,
    /place-of-performance[^:]*:\s*(PL\d{2})/i,
    /"nuts[^"]*"[:\s]+"(PL\d{2,4})"/i,
  ]
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match?.[1]) return match[1].toUpperCase().slice(0, 4)
  }
  return undefined
}
