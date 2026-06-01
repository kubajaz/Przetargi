import { useState } from 'react'
import { AlertTriangle, Shield, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  clearEntireGraph,
  parseNeo4jError,
  refreshConstraints,
} from '../services/graphService'

const CLEAR_CONFIRM_MESSAGE =
  'Czy na pewno chcesz usunąć WSZYSTKIE dane z grafu? Tej operacji nie da się cofnąć.'

interface GraphDangerZoneProps {
  onGraphCleared: () => void
}

export function GraphDangerZone({ onGraphCleared }: GraphDangerZoneProps) {
  const [busy, setBusy] = useState<'clear' | 'constraints' | null>(null)

  const handleRefreshConstraints = async () => {
    setBusy('constraints')
    toast.loading('Stosowanie ograniczeń…', { id: 'constraints' })
    try {
      const count = await refreshConstraints()
      toast.success(`Zastosowano ${count} ograniczeń`, { id: 'constraints' })
    } catch (err) {
      toast.error(parseNeo4jError(err), { id: 'constraints' })
    } finally {
      setBusy(null)
    }
  }

  const handleClearGraph = async () => {
    if (!window.confirm(CLEAR_CONFIRM_MESSAGE)) return

    setBusy('clear')
    toast.loading('Usuwanie danych...', { id: 'clear-graph' })

    try {
      await clearEntireGraph()
      toast.success('Baza danych została wyczyszczona.', { id: 'clear-graph' })
      onGraphCleared()
    } catch {
      toast.error('Błąd podczas czyszczenia bazy.', { id: 'clear-graph' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="shrink-0 border-t border-red-900/60 bg-red-950/30 p-4">
      <div className="mb-2 flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
        <h3 className="text-sm font-semibold text-red-200">Danger Zone</h3>
      </div>
      <p className="mb-3 text-xs leading-relaxed text-slate-400">
        Usuwa wszystkie węzły i relacje z Neo4j (pełne wyczyszczenie grafu).
      </p>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => void handleClearGraph()}
          disabled={busy !== null}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4 shrink-0" />
          {busy === 'clear' ? 'Usuwanie…' : 'Wyczyść bazę grafową'}
        </button>

        <button
          type="button"
          onClick={() => void handleRefreshConstraints()}
          disabled={busy !== null}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-700 disabled:opacity-50"
        >
          <Shield className="h-3.5 w-3.5 text-blue-400" />
          {busy === 'constraints' ? 'Stosowanie…' : 'Odśwież ograniczenia'}
        </button>
      </div>
    </section>
  )
}
