import type { TedNotice } from '../types/ted'

/**
 * Od tej daty TED pod /notice/{id}/xml zwraca natywny UBL eForms (ContractNotice, …).
 * Wcześniejsze publikacje 2024 nadal mają TED_EXPORT — nie da się ich wyciągnąć bez konwertera TED.
 */
export const EFORMS_MIN_DATE = '2024-02-07'

const EFORMS_MIN_YMD = EFORMS_MIN_DATE.replace(/-/g, '')

export function publicationDateToYmd(raw?: string): string | undefined {
  if (!raw) return undefined
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[1]}${iso[2]}${iso[3]}`
  const digits = raw.replace(/\D/g, '')
  return digits.length >= 8 ? digits.slice(0, 8) : undefined
}

/** Czy data publikacji sugeruje natywny XML eForms (bez pobierania pliku). */
export function noticeLikelyHasEformsXml(notice: TedNotice): boolean {
  const ymd = publicationDateToYmd(notice['publication-date'] as string | undefined)
  if (!ymd) return true
  return ymd >= EFORMS_MIN_YMD
}

export function eformsXmlUnavailableMessage(
  publicationNumber?: string,
  publicationDate?: string,
): string {
  const pub = publicationNumber ? ` ${publicationNumber}` : ''
  const date = publicationDate ? ` (${publicationDate})` : ''
  return (
    `Ogłoszenie${pub}${date} ma stary format TED_EXPORT. ` +
    `TED udostępnia natywny XML eForms (UBL) od ok. 7.02.2024 — ` +
    `ustaw filtr „Od” na ${EFORMS_MIN_DATE} lub wybierz nowsze ogłoszenie.`
  )
}
