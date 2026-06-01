import { useCallback, useState } from 'react'
import { Building2, Calendar, ChevronLeft, ChevronRight, Database, Hash } from 'lucide-react'
import toast from 'react-hot-toast'
import type { TedNotice } from '../types/ted'
import { ingestNoticesToGraph } from '../services/bulkGraphExport'
import { parseNeo4jError } from '../services/graphService'
import { getFormTypeLabel } from '../constants/formTypes'
import { formTypeBadgeClass } from '../constants/formTypeColors'
import { xmlFormBadgeClass } from '../constants/xmlFormTypes'
import type { XmlFormInfo } from '../utils/xmlFormSniffer'
import {
  getBuyerName,
  getFormType,
  getNoticeId,
  getNoticeTitle,
  getNoticeType,
  getPublicationDate,
} from '../utils/noticeDisplay'

interface ResultsListProps {
  notices: TedNotice[]
  selectedId: string | null
  totalCount: number | null
  offset: number
  limit: number
  isLoading: boolean
  onSelect: (notice: TedNotice) => void
  onPageChange: (newOffset: number) => void
  xmlForms?: Record<string, XmlFormInfo>
  xmlFormsLoading?: boolean
}

export function ResultsList({
  notices,
  selectedId,
  totalCount,
  offset,
  limit,
  isLoading,
  onSelect,
  onPageChange,
  xmlForms = {},
  xmlFormsLoading = false,
}: ResultsListProps) {
  const currentPage = Math.floor(offset / limit) + 1
  const totalPages =
    totalCount != null ? Math.max(1, Math.ceil(totalCount / limit)) : null
  const canPrev = offset > 0
  const canNext =
    totalCount != null ? offset + limit < totalCount : notices.length === limit

  const [isBulkExporting, setIsBulkExporting] = useState(false)

  const handleBulkExport = useCallback(async () => {
    if (!notices.length || isBulkExporting || isLoading) return

    setIsBulkExporting(true)
    const toastId = 'bulk-graph-export'

    try {
      const result = await ingestNoticesToGraph(notices, {
        concurrency: 2,
        onProgress: ({ done, total, currentId, success, failed }) => {
          toast.loading(
            `Graf: ${done}/${total} · OK ${success}${failed ? ` · błędy ${failed}` : ''}${currentId ? ` · ${currentId}` : ''}`,
            { id: toastId },
          )
        },
      })

      if (result.success > 0 && result.failed === 0 && result.skipped === 0) {
        toast.success(
          `Zapisano ${result.success} ogłoszeń w grafie. Otwórz zakładkę Graph Explorer.`,
          { id: toastId, duration: 6000 },
        )
      } else if (result.success > 0) {
        toast.success(
          `Zapisano ${result.success} · błędy: ${result.failed} · pominięto: ${result.skipped}`,
          { id: toastId, duration: 8000 },
        )
      } else {
        toast.error(
          `Nie udało się zapisać ogłoszeń (błędy: ${result.failed}, pominięto: ${result.skipped}).`,
          { id: toastId, duration: 8000 },
        )
      }
    } catch (err) {
      toast.error(parseNeo4jError(err), { id: toastId })
    } finally {
      setIsBulkExporting(false)
    }
  }, [notices, isBulkExporting, isLoading])

  const canBulkExport = notices.length > 0 && !isLoading && !isBulkExporting

  return (
    <div className="flex h-full flex-col border-r border-slate-700/80 bg-slate-900/50">
      <div className="border-b border-slate-700/80 px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white">Results</h2>
            <p className="text-xs text-slate-400">
              {totalCount != null
                ? `${totalCount.toLocaleString()} notices · page ${currentPage}${totalPages ? ` / ${totalPages.toLocaleString()}` : ''}`
                : 'Run a search to load notices'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={!canPrev || isLoading}
            onClick={() => onPageChange(Math.max(0, offset - limit))}
            className="rounded-md border border-slate-600 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!canNext || isLoading}
            onClick={() => onPageChange(offset + limit)}
            className="rounded-md border border-slate-600 p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          </div>
        </div>

        {notices.length > 0 && (
          <button
            type="button"
            disabled={!canBulkExport}
            onClick={() => void handleBulkExport()}
            title="Pobierz XML eForms i zapisz wszystkie ogłoszenia z tej strony do grafu"
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-40"
          >
            <Database className="h-3.5 w-3.5" />
            {isBulkExporting
              ? 'Eksport do grafu…'
              : `Wyeksportuj do grafu (${notices.length})`}
          </button>
        )}
        {totalCount != null && totalCount > notices.length && notices.length > 0 && (
          <p className="mt-1.5 text-[10px] text-slate-500">
            Eksport obejmuje bieżącą stronę ({notices.length} z {totalCount.toLocaleString()}).
            Zwiększ limit wyszukiwania lub przewiń strony, aby wyeksportować więcej.
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {isLoading && notices.length === 0 && (
          <div className="flex h-40 items-center justify-center text-sm text-slate-400">
            Loading notices…
          </div>
        )}

        {!isLoading && notices.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-600 p-6 text-center text-sm text-slate-400">
            No results. Adjust filters and search again.
          </div>
        )}

        <ul className="space-y-2">
          {notices.map((notice) => {
            const id = getNoticeId(notice)
            const isSelected = selectedId === id
            const xmlForm = xmlForms[id]

            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onSelect(notice)}
                  className={`w-full rounded-lg border p-3 text-left transition ${
                    isSelected
                      ? 'border-blue-500 bg-blue-500/10 ring-1 ring-blue-500/40'
                      : 'border-slate-700 bg-slate-800/60 hover:border-slate-500 hover:bg-slate-800'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-mono text-blue-300">
                    <Hash className="h-3 w-3 shrink-0" />
                    {id}
                  </div>
                  <p className="line-clamp-2 text-sm font-medium text-white">
                    {getNoticeTitle(notice)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {getFormType(notice) && (
                      <span
                        className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] ${formTypeBadgeClass(getFormType(notice))}`}
                        title={
                          getNoticeType(notice)
                            ? `API form-type · notice-type: ${getNoticeType(notice)}`
                            : 'API form-type (eForms)'
                        }
                      >
                        {getFormTypeLabel(getFormType(notice))}
                      </span>
                    )}
                    {xmlForm ? (
                      <span
                        className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] ${xmlFormBadgeClass(xmlForm.formKey)}`}
                        title={`XML: ${xmlForm.formKey} · ${xmlForm.format}`}
                      >
                        {xmlForm.label}
                      </span>
                    ) : xmlFormsLoading ? (
                      <span className="rounded-md border border-slate-600 bg-slate-800/60 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                        XML…
                      </span>
                    ) : null}
                    {getNoticeType(notice) && (
                      <span className="rounded-md bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        {getNoticeType(notice)}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Building2 className="h-3 w-3" />
                      <span className="line-clamp-1">{getBuyerName(notice)}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {getPublicationDate(notice)}
                    </span>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
