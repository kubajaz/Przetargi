import axios from 'axios'
import type { TedNotice } from '../types/ted'
import { EFORMS_NOTICE_LABELS } from '../constants/xmlFormTypes'
import { resolveNoticeXmlProxyUrl } from '../services/tedXml'
import { getNoticeId } from './noticeDisplay'

export interface XmlFormInfo {
  format: 'eforms-ubl' | 'unknown'
  formKey: string
  label: string
}

const EFORMS_ROOTS = [
  'ContractNotice',
  'ContractAwardNotice',
  'PriorInformationNotice',
  'ContractModificationNotice',
  'QualificationSystemNotice',
  'SubcontractNotice',
  'BusinessRegistrationInformationNotice',
] as const

function labelForKey(formKey: string): string {
  return EFORMS_NOTICE_LABELS[formKey] ?? formKey
}

/** Wykrycie typu dokumentu eForms z początku pliku XML. */
export function sniffXmlFormFromString(xml: string): XmlFormInfo | null {
  const head = xml.slice(0, 120_000)

  if (head.includes('TED_EXPORT')) {
    return {
      format: 'unknown',
      formKey: 'TED_EXPORT',
      label: 'Stary TED (nieobsługiwany)',
    }
  }

  for (const root of EFORMS_ROOTS) {
    if (head.includes(`<${root}`) || head.includes(`:${root}`)) {
      return {
        format: 'eforms-ubl',
        formKey: root,
        label: labelForKey(root),
      }
    }
  }

  return null
}

export async function fetchXmlFormInfo(
  notice: TedNotice,
): Promise<XmlFormInfo | null> {
  const url = resolveNoticeXmlProxyUrl(notice)
  if (!url) return null

  const { data } = await axios.get<string>(url, {
    responseType: 'text',
    timeout: 25_000,
    transformResponse: [(r) => r],
  })

  if (!data || typeof data !== 'string' || data.length < 40) return null
  return sniffXmlFormFromString(data)
}

export async function enrichNoticesXmlForm(
  notices: TedNotice[],
  concurrency = 4,
): Promise<Record<string, XmlFormInfo>> {
  const out: Record<string, XmlFormInfo> = {}
  const queue = [...notices]

  async function worker() {
    while (queue.length > 0) {
      const notice = queue.shift()
      if (!notice) return
      const id = getNoticeId(notice)
      if (!id || out[id]) continue
      try {
        const info = await fetchXmlFormInfo(notice)
        if (info) out[id] = info
      } catch {
        /* brak XML / timeout */
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, notices.length) },
    () => worker(),
  )
  await Promise.all(workers)
  return out
}
