import { useCallback, useState } from 'react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { Check, Copy, Database, Download, FileJson, Search } from 'lucide-react'
import toast from 'react-hot-toast'
import { EFORMS_MIN_DATE, noticeLikelyHasEformsXml } from '../constants/eforms'
import type { TedNotice } from '../types/ted'
import { getPublicationDate } from '../utils/noticeDisplay'
import type { ExtractionSummary, ParsedGraphData } from '../types/graph'
import {
  buildExtractionSummary,
  extractGraphDataFromXml,
  ingestNoticeToGraph,
  parseNeo4jError,
} from '../services/graphService'
import { ExtractionSummaryPanel } from './ExtractionSummaryPanel'

interface JsonInspectorProps {
  notice: TedNotice | null
}

export function JsonInspector({ notice }: JsonInspectorProps) {
  const [copied, setCopied] = useState(false)
  const [isExtracting, setIsExtracting] = useState(false)
  const [isIngesting, setIsIngesting] = useState(false)
  const [parsed, setParsed] = useState<ParsedGraphData | null>(null)
  const [summary, setSummary] = useState<ExtractionSummary | null>(null)

  const formType = notice?.['form-type']
  const lacksEformsXml = notice != null && !noticeLikelyHasEformsXml(notice)
  const json = notice ? JSON.stringify(notice, null, 2) : null
  const filename = notice
    ? `ted-notice-${notice['publication-number'] ?? 'export'}.json`
    : 'ted-notice.json'

  const handleCopy = useCallback(async () => {
    if (!json) return
    await navigator.clipboard.writeText(json)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }, [json])

  const handleDownload = useCallback(() => {
    if (!json) return
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.click()
    URL.revokeObjectURL(url)
  }, [json, filename])

  const handleExtract = useCallback(async () => {
    if (!notice) return

    setIsExtracting(true)
    toast.loading('Pobieranie XML eForms i ekstrakcja do grafu…', { id: 'extract' })

    try {
      const result = await extractGraphDataFromXml(notice)
      if (!result) {
        toast.error('Nie rozpoznano struktury eForms w XML.', { id: 'extract' })
        return
      }
      setParsed(result)
      setSummary(buildExtractionSummary(result))
      toast.success(
        `eForms: ${result.lots.length} części, ${result.cpvEntries.length} CPV, ${result.contractors?.length ?? 0} wykonawców`,
        { id: 'extract', duration: 4000 },
      )
    } catch (err) {
      toast.error(parseNeo4jError(err), { id: 'extract' })
    } finally {
      setIsExtracting(false)
    }
  }, [notice])

  const handleCloseSummary = useCallback(() => {
    setParsed(null)
    setSummary(null)
  }, [])

  const handleConfirmIngest = useCallback(async () => {
    if (!parsed || isIngesting) return
    setIsIngesting(true)
    toast.loading('Zapis do grafu…', { id: 'ingest' })
    try {
      await ingestNoticeToGraph(parsed)
      toast.success('Zapisano w grafie. Otwórz Graph Explorer.', { id: 'ingest', duration: 5000 })
      handleCloseSummary()
    } catch (err) {
      toast.error(parseNeo4jError(err), { id: 'ingest' })
    } finally {
      setIsIngesting(false)
    }
  }, [parsed, isIngesting, handleCloseSummary])

  return (
    <div className="flex h-full flex-col bg-slate-950">
      {parsed && summary && (
        <ExtractionSummaryPanel
          data={parsed}
          summary={summary}
          isSubmitting={isIngesting}
          onConfirm={() => void handleConfirmIngest()}
          onCancel={handleCloseSummary}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <FileJson className="h-4 w-4 text-amber-400" />
          <div>
            <h2 className="text-sm font-semibold text-white">Tender Detail · Raw JSON</h2>
            <p className="text-xs text-slate-400">
              Ekstrakcja eForms (UBL) → model grafu · wszystkie form-type
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleExtract()}
            disabled={!notice || isExtracting}
            title="Pobierz XML eForms i przygotuj dane do grafu"
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
          >
            <Search className="h-3.5 w-3.5" />
            {isExtracting ? 'Ekstrakcja…' : 'Extract → graf'}
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={!json}
            className="flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!json}
            className="flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Download JSON
          </button>
        </div>
      </div>

      {notice && lacksEformsXml && (
        <p className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          Publikacja {getPublicationDate(notice)} — TED zwraca stary TED_EXPORT, nie UBL eForms.
          Ustaw filtr „Od” na {EFORMS_MIN_DATE} lub wybierz nowsze ogłoszenie.
        </p>
      )}

      {notice && formType && !lacksEformsXml && (
        <p className="border-b border-slate-700/80 bg-slate-900/50 px-4 py-2 text-xs text-slate-400">
          form-type API: <span className="font-medium text-slate-200">{formType}</span>
          {' · '}
          <Database className="mb-0.5 inline h-3 w-3 text-violet-400" /> XML eForms (UBL) od{' '}
          {EFORMS_MIN_DATE}
        </p>
      )}

      <div className="flex-1 overflow-auto p-4">
        {!notice ? (
          <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-700 text-sm text-slate-500">
            Select a notice from the list to inspect its raw JSON
          </div>
        ) : (
          <SyntaxHighlighter
            language="json"
            style={oneDark}
            customStyle={{
              margin: 0,
              borderRadius: '0.5rem',
              fontSize: '12px',
              lineHeight: 1.5,
              background: '#0c1222',
            }}
            showLineNumbers
            wrapLongLines
          >
            {json!}
          </SyntaxHighlighter>
        )}
      </div>
    </div>
  )
}
