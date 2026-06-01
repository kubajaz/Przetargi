import axios from 'axios'
import type { TedNotice } from '../types/ted'

export function getNoticeHtmlUrl(notice: TedNotice, lang = 'pl'): string | undefined {
  const pub = notice['publication-number']
  if (!pub) return undefined
  const langUpper = lang.toUpperCase()
  return (
    notice.links?.htmlDirect?.[langUpper] ??
    notice.links?.html?.[langUpper] ??
    `https://ted.europa.eu/${lang}/notice/${pub}/html`
  )
}

export function resolveNoticeHtmlProxyUrl(notice: TedNotice, lang = 'pl'): string | undefined {
  const pub = notice['publication-number']
  if (!pub) return undefined
  return `/api/ted-html/${lang}/notice/${encodeURIComponent(pub)}/html`
}

export async function fetchNoticeHtml(
  notice: TedNotice,
  lang = 'pl',
): Promise<string> {
  const proxyUrl = resolveNoticeHtmlProxyUrl(notice, lang)
  if (!proxyUrl) {
    throw new Error('Brak publication-number — nie można pobrać HTML.')
  }

  const { data } = await axios.get<string>(proxyUrl, {
    responseType: 'text',
    timeout: 60_000,
    transformResponse: [(r) => r],
  })

  if (!data || typeof data !== 'string' || data.length < 200) {
    throw new Error('Pusta lub nieprawidłowa odpowiedź HTML z TED.')
  }
  if (data.trimStart().startsWith('{')) {
    throw new Error(
      'Serwer zwrócił JSON zamiast HTML — uruchom ponownie `npm run dev`.',
    )
  }
  return data
}
