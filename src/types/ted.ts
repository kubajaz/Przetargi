export type TedPaginationMode = 'PAGE_NUMBER' | 'ITERATION'

export type TedConnectionMode = 'direct' | 'vite-proxy' | 'cors-proxy'

export interface TedSearchRequest {
  query: string
  fields: string[]
  limit: number
  page?: number
  offset?: number
  paginationMode?: TedPaginationMode
  iterationNextToken?: string
  scope?: string
  checkQuerySyntax?: boolean
}

export interface TedQuerySyntaxError {
  type: string
  location?: {
    beginColumn: number
    beginLine: number
    endColumn: number
    endLine: number
  }
}

export interface TedApiErrorBody {
  message?: string
  error?: TedQuerySyntaxError
  status?: number
  timestamp?: string
}

export interface TedNoticeLinks {
  xml?: Record<string, string>
  pdf?: Record<string, string>
  pdfs?: Record<string, string>
  html?: Record<string, string>
  htmlDirect?: Record<string, string>
}

export interface TedI18nText {
  [languageCode: string]: string[]
}

export interface TedNotice {
  'publication-number'?: string
  'notice-identifier'?: string
  'notice-title'?: TedI18nText | string
  'buyer-name'?: TedI18nText | string
  'publication-date'?: string
  'form-type'?: string
  'notice-type'?: string
  links?: TedNoticeLinks
  [field: string]: unknown
}

export interface TedSearchResponse {
  totalNoticeCount?: number
  iterationNextToken?: string
  notices?: TedNotice[]
  message?: string
  error?: TedQuerySyntaxError
}

export interface SearchFilters {
  keywords: string
  cpvCode: string
  country: string
  dateFrom: string
  dateTo: string
  /** BT-03 form-type: competition, result, planning, … */
  formType: string
  /** BT-03-notice / notice-type: cn-standard, can-standard, … */
  noticeType: string
}

export interface ApiSettings {
  apiKey: string
  connectionMode: TedConnectionMode
  corsProxyUrl: string
  apiBaseUrl: string
}

export const DEFAULT_SEARCH_FIELDS = [
  'publication-number',
  'notice-title',
  'buyer-name',
  'publication-date',
  'form-type',
  'notice-type',
] as const

export const NOTICE_TYPE_OPTIONS = [
  { label: 'Wszystkie notice-type', value: '' },
  { label: 'cn-standard — Contract Notice', value: 'cn-standard' },
  { label: 'can-standard — Contract Award', value: 'can-standard' },
  { label: 'can-modif — Award modification', value: 'can-modif' },
  { label: 'corr — Correction', value: 'corr' },
] as const
