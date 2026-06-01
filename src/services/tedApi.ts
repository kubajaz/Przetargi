import axios, { type AxiosError } from 'axios'
import type {
  ApiSettings,
  TedApiErrorBody,
  TedConnectionMode,
  TedSearchRequest,
  TedSearchResponse,
} from '../types/ted'
import { offsetToPage } from './queryBuilder'

export const TED_SEARCH_PATH = '/v3/notices/search'

export const API_ENDPOINTS = {
  ojs: 'https://api.tech.ec.europa.eu/ted-eu-notices/v3/notices/search',
  europa: 'https://api.ted.europa.eu/v3/notices/search',
} as const

export const DEFAULT_CORS_PROXY = 'https://cors-anywhere.herokuapp.com/'

function resolveRequestUrl(settings: ApiSettings): string {
  const base = settings.apiBaseUrl.replace(/\/$/, '')

  switch (settings.connectionMode) {
    case 'vite-proxy':
      return `/api/ted${TED_SEARCH_PATH}`
    case 'cors-proxy': {
      const proxy = settings.corsProxyUrl.replace(/\/$/, '') + '/'
      return `${proxy}${base}${TED_SEARCH_PATH}`
    }
    default:
      return `${base}${TED_SEARCH_PATH}`
  }
}

function buildRequestBody(request: TedSearchRequest) {
  const page =
    request.page ?? offsetToPage(request.offset ?? 0, request.limit)

  return {
    query: request.query,
    fields: request.fields,
    limit: request.limit,
    page,
    paginationMode: request.paginationMode ?? 'PAGE_NUMBER',
    ...(request.checkQuerySyntax !== undefined
      ? { checkQuerySyntax: request.checkQuerySyntax }
      : {}),
  }
}

export function parseApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<TedApiErrorBody>
    const data = axiosError.response?.data
    const status = axiosError.response?.status

    if (status === 401 || status === 403) {
      return 'Unauthorized: invalid or missing TED API key (Ocp-Apim-Subscription-Key).'
    }

    if (data?.message) return data.message
    if (data?.error?.type) return `Query error (${data.error.type})`

    if (axiosError.code === 'ERR_NETWORK') {
      return 'Network error — likely CORS blocked. Enable Vite proxy or CORS proxy.'
    }

    return axiosError.message
  }

  if (error instanceof Error) return error.message
  return 'An unexpected error occurred.'
}

export async function searchNotices(
  request: TedSearchRequest,
  settings: ApiSettings,
): Promise<TedSearchResponse> {
  const url = resolveRequestUrl(settings)
  const body = buildRequestBody(request)

  const response = await axios.post<TedSearchResponse>(url, body, {
    headers: {
      'Content-Type': 'application/json',
      'Ocp-Apim-Subscription-Key': settings.apiKey,
    },
    timeout: 60_000,
  })

  if (response.data.message && !response.data.notices) {
    throw new Error(response.data.message)
  }

  return response.data
}

export function getConnectionModeLabel(mode: TedConnectionMode): string {
  switch (mode) {
    case 'direct':
      return 'Direct (browser → TED API)'
    case 'vite-proxy':
      return 'Vite dev proxy (/api/ted)'
    case 'cors-proxy':
      return 'External CORS proxy'
  }
}
