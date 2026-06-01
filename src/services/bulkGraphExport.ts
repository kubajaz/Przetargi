import { noticeLikelyHasEformsXml } from '../constants/eforms'
import type { TedNotice } from '../types/ted'
import { getNoticeId } from '../utils/noticeDisplay'
import { extractGraphDataFromXml, ingestNoticeToGraph } from './graphService'

export interface BulkExportProgress {
  done: number
  total: number
  currentId?: string
  success: number
  failed: number
  skipped: number
}

export interface BulkExportItemResult {
  publicationNumber: string
  status: 'success' | 'failed' | 'skipped'
  error?: string
}

export interface BulkExportResult {
  success: number
  failed: number
  skipped: number
  items: BulkExportItemResult[]
}

export interface BulkExportOptions {
  /** Równoległe pobieranie XML (domyślnie 2, żeby nie przeciążyć proxy TED). */
  concurrency?: number
  onProgress?: (progress: BulkExportProgress) => void
}

async function processNotice(notice: TedNotice): Promise<BulkExportItemResult> {
  const publicationNumber = getNoticeId(notice)

  if (!noticeLikelyHasEformsXml(notice)) {
    return { publicationNumber, status: 'skipped', error: 'Publikacja przed okresem eForms UBL' }
  }

  try {
    const parsed = await extractGraphDataFromXml(notice)
    if (!parsed) {
      return { publicationNumber, status: 'failed', error: 'Nie rozpoznano struktury eForms w XML' }
    }
    await ingestNoticeToGraph(parsed)
    return { publicationNumber, status: 'success' }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { publicationNumber, status: 'failed', error: message }
  }
}

/**
 * Ekstrakcja + zapis do grafu dla wielu ogłoszeń (np. bieżąca strona wyników wyszukiwania).
 */
export async function ingestNoticesToGraph(
  notices: TedNotice[],
  options?: BulkExportOptions,
): Promise<BulkExportResult> {
  const concurrency = Math.max(1, options?.concurrency ?? 2)
  const items: BulkExportItemResult[] = []
  let success = 0
  let failed = 0
  let skipped = 0
  let done = 0
  const total = notices.length

  const report = (currentId?: string) => {
    options?.onProgress?.({ done, total, currentId, success, failed, skipped })
  }

  report()

  const queue = [...notices]

  async function worker() {
    while (queue.length > 0) {
      const notice = queue.shift()
      if (!notice) return
      const id = getNoticeId(notice)
      report(id)
      const result = await processNotice(notice)
      items.push(result)
      if (result.status === 'success') success += 1
      else if (result.status === 'skipped') skipped += 1
      else failed += 1
      done += 1
      report()
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, total) }, () => worker())
  await Promise.all(workers)

  return { success, failed, skipped, items }
}
