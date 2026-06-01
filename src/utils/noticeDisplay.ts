import type { TedI18nText, TedNotice } from '../types/ted'

function pickI18nText(value: TedI18nText | string | undefined): string {
  if (!value) return '—'
  if (typeof value === 'string') return value
  const preferred = value.eng ?? value.pol ?? value.deu ?? value.fra
  if (preferred?.[0]) return preferred[0]
  const first = Object.values(value)[0]
  return first?.[0] ?? '—'
}

export function getNoticeId(notice: TedNotice): string {
  return (
    notice['publication-number'] ??
    notice['notice-identifier'] ??
    'Unknown ID'
  )
}

export function getNoticeTitle(notice: TedNotice): string {
  return pickI18nText(notice['notice-title'] as TedI18nText | string | undefined)
}

export function getBuyerName(notice: TedNotice): string {
  return pickI18nText(notice['buyer-name'] as TedI18nText | string | undefined)
}

export function getPublicationDate(notice: TedNotice): string {
  const raw = notice['publication-date']
  if (!raw) return '—'
  return raw.split('+')[0] ?? raw
}

export function getFormType(notice: TedNotice): string | undefined {
  const value = notice['form-type']
  return typeof value === 'string' ? value : undefined
}

export function getNoticeType(notice: TedNotice): string | undefined {
  const value = notice['notice-type']
  return typeof value === 'string' ? value : undefined
}
