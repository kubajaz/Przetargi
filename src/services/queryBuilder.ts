import { EFORMS_MIN_DATE } from '../constants/eforms'
import type { SearchFilters } from '../types/ted'
import { normalizeCountryCode } from '../utils/countryCodes'

function formatDateForQuery(isoDate: string): string {
  return isoDate.replace(/-/g, '')
}

function normalizeCpvCode(cpv: string): string {
  return cpv.trim().replace(/-\d$/, '')
}

function buildFormTypeClause(formType: string): string | null {
  const value = formType.trim()
  if (!value) return null
  return `form-type = (${value})`
}

function buildNoticeTypeClause(noticeType: string): string | null {
  const value = noticeType.trim()
  if (!value) return null
  return `notice-type = (${value})`
}

export function buildExpertQuery(filters: SearchFilters): string {
  const clauses: string[] = []

  const keywords = filters.keywords.trim()
  if (keywords) {
    const terms = keywords
      .split(/\s+/)
      .filter(Boolean)
      .map((term) => (term.includes(' ') ? `"${term}"` : term))
    const queryText = terms.length === 1 ? terms[0] : terms.join(' ')
    clauses.push(`FT ~ (${queryText})`)
  }

  const cpv = normalizeCpvCode(filters.cpvCode)
  if (cpv) {
    clauses.push(`classification-cpv = (${cpv})`)
  }

  const country = normalizeCountryCode(filters.country)
  if (country) {
    clauses.push(`buyer-country = (${country})`)
  }

  if (filters.dateFrom) {
    clauses.push(`publication-date >= ${formatDateForQuery(filters.dateFrom)}`)
  }

  if (filters.dateTo) {
    clauses.push(`publication-date <= ${formatDateForQuery(filters.dateTo)}`)
  }

  const formClause = buildFormTypeClause(filters.formType)
  if (formClause) clauses.push(formClause)

  const noticeClause = buildNoticeTypeClause(filters.noticeType)
  if (noticeClause) clauses.push(noticeClause)

  if (clauses.length === 0) {
    return `publication-date >= ${formatDateForQuery(EFORMS_MIN_DATE)}`
  }

  return clauses.join(' AND ')
}

export function offsetToPage(offset: number, limit: number): number {
  return Math.floor(offset / limit) + 1
}

export function pageToOffset(page: number, limit: number): number {
  return (page - 1) * limit
}
