import { Building2, FileText, Layers, MapPin, Tags, X } from 'lucide-react'
import type { ExtractionSummary, ParsedGraphData } from '../types/graph'

interface ExtractionSummaryPanelProps {
  data: ParsedGraphData
  summary: ExtractionSummary
  isSubmitting: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ExtractionSummaryPanel({
  data,
  summary,
  isSubmitting,
  onConfirm,
  onCancel,
}: ExtractionSummaryPanelProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-hidden rounded-xl border border-slate-600 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
          <h3 className="text-sm font-semibold text-white">Podsumowanie ekstrakcji</h3>
          <button
            type="button"
            onClick={onCancel}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Zamknij"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4">
          <p className="rounded-lg bg-violet-500/10 px-3 py-2 text-sm font-medium text-violet-200">
            {summary.label}
          </p>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <Stat icon={<Building2 className="h-3.5 w-3.5" />} label="Organizacje" value={summary.organizations} />
            <Stat icon={<FileText className="h-3.5 w-3.5" />} label="Procedury" value={summary.procedures} />
            <Stat icon={<FileText className="h-3.5 w-3.5" />} label="Publikacje" value={summary.tenders} />
            <Stat icon={<Layers className="h-3.5 w-3.5" />} label="Części (Lots)" value={summary.lots} />
            <Stat icon={<Tags className="h-3.5 w-3.5" />} label="Kody CPV" value={summary.cpvCount} />
            <Stat icon={<MapPin className="h-3.5 w-3.5" />} label="Lokalizacje" value={summary.locations} />
            <Stat icon={<MapPin className="h-3.5 w-3.5" />} label="Województwa" value={summary.voivodeships} />
            {summary.contractors > 0 && (
              <Stat icon={<Building2 className="h-3.5 w-3.5" />} label="Wykonawcy" value={summary.contractors} />
            )}
          </div>

          <dl className="space-y-2 rounded-lg border border-slate-700 bg-slate-800/50 p-3 text-xs">
            <Row label="Publikacja" value={data.tenderId} />
            {data.formType && <Row label="form-type" value={data.formType} />}
            {data.procedureId && <Row label="ID procedury" value={data.procedureId} />}
            {data.previousPublicationRef && (
              <Row label="Poprzednie ogł." value={data.previousPublicationRef} />
            )}
            {data.xmlFormat && <Row label="Format XML" value={data.xmlFormat} />}
            <Row label="Organizacja" value={data.orgName} />
            <Row label="ID org." value={data.orgId} />
            {data.nip && <Row label="NIP" value={data.nip} />}
            {data.email && <Row label="E-mail" value={data.email} />}
            <Row label="Tytuł" value={data.title} />
            {data.deadline && <Row label="Termin" value={data.deadline} />}
            {data.cityName && (
              <Row
                label="Lokalizacja"
                value={[data.cityName, data.voivodeshipName].filter(Boolean).join(', ')}
              />
            )}
          </dl>

          {data.lots.length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Wykryte części
              </p>
              <ul className="max-h-32 space-y-1 overflow-y-auto text-xs text-slate-300">
                {data.lots.map((lot) => (
                  <li
                    key={lot.id}
                    className="rounded border border-slate-700/80 bg-slate-800/40 px-2 py-1"
                  >
                    <span className="font-mono text-amber-400/90">#{lot.number}</span>{' '}
                    {lot.title ?? '—'}
                    {lot.cpv && (
                      <span className="ml-1 text-green-400/90"> · {lot.cpv}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex gap-2 border-t border-slate-700 px-4 py-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="flex-1 rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            Anuluj
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="flex-1 rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
          >
            {isSubmitting ? 'Zapis do Neo4j…' : 'Wyślij do Neo4j'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: number
}) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-slate-700 bg-slate-800/60 px-2 py-1.5">
      <span className="text-slate-400">{icon}</span>
      <span className="text-slate-400">{label}</span>
      <span className="ml-auto font-semibold text-white">{value}</span>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="break-words text-slate-200">{value}</dd>
    </div>
  )
}
