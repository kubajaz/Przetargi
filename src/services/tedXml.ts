import axios from 'axios'
import type { TedNotice } from '../types/ted'

export function getNoticeXmlUrl(notice: TedNotice): string | undefined {
  const pub = notice['publication-number']
  if (!pub) return undefined
  const fromLinks = notice.links?.xml?.MUL ?? notice.links?.xml?.ENG
  if (fromLinks) return fromLinks
  return `https://ted.europa.eu/en/notice/${pub}/xml`
}

export function resolveNoticeXmlProxyUrl(notice: TedNotice): string | undefined {
  const pub = notice['publication-number']
  if (!pub) return undefined
  return `/api/ted-xml/en/notice/${encodeURIComponent(pub)}/xml`
}

export async function fetchNoticeXml(notice: TedNotice): Promise<string> {
  const proxyUrl = resolveNoticeXmlProxyUrl(notice)
  if (!proxyUrl) {
    throw new Error('Brak publication-number — nie można pobrać XML.')
  }

  const { data } = await axios.get<string>(proxyUrl, {
    responseType: 'text',
    timeout: 120_000,
    maxContentLength: 20 * 1024 * 1024,
    maxBodyLength: 20 * 1024 * 1024,
    transformResponse: [(r) => r],
  })

  if (!data || typeof data !== 'string' || data.length < 50) {
    throw new Error('Pusta lub nieprawidłowa odpowiedź XML z TED.')
  }
  if (data.trimStart().startsWith('{') || data.includes('"message"')) {
    throw new Error(
      'Serwer zwrócił JSON zamiast XML — uruchom ponownie `npm run dev` (poprawka proxy /api/ted-xml).',
    )
  }
  return data
}
