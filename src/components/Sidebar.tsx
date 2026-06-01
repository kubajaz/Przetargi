import {
  Calendar,
  FileText,
  Filter,
  Globe,
  Key,
  Network,
  Search,
  Settings2,
} from 'lucide-react'
import type { ApiSettings, SearchFilters } from '../types/ted'
import { API_ENDPOINTS, DEFAULT_CORS_PROXY, getConnectionModeLabel } from '../services/tedApi'
import { FORM_TYPE_FILTER_OPTIONS, TED_FORM_TYPES } from '../constants/formTypes'
import { NOTICE_TYPE_OPTIONS } from '../types/ted'

interface SidebarProps {
  filters: SearchFilters
  settings: ApiSettings
  builtQuery: string
  limit: number
  onFiltersChange: (filters: SearchFilters) => void
  onSettingsChange: (settings: ApiSettings) => void
  onLimitChange: (limit: number) => void
  onSearch: () => void
  isLoading: boolean
}

function FieldLabel({
  icon,
  children,
}: {
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <label className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-400">
      {icon}
      {children}
    </label>
  )
}

export function Sidebar({
  filters,
  settings,
  builtQuery,
  limit,
  onFiltersChange,
  onSettingsChange,
  onLimitChange,
  onSearch,
  isLoading,
}: SidebarProps) {
  const updateFilter = <K extends keyof SearchFilters>(
    key: K,
    value: SearchFilters[K],
  ) => {
    onFiltersChange({ ...filters, [key]: value })
  }

  const updateSettings = <K extends keyof ApiSettings>(
    key: K,
    value: ApiSettings[K],
  ) => {
    onSettingsChange({ ...settings, [key]: value })
  }

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-r border-slate-700/80 bg-slate-900">
      <div className="border-b border-slate-700/80 px-4 py-4">
        <h1 className="text-lg font-semibold text-white">TED Explorer</h1>
        <p className="mt-1 text-xs text-slate-400">Search API v3 · Expert queries</p>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
            <Settings2 className="h-4 w-4 text-blue-400" />
            API Settings
          </h2>
          <div className="space-y-3">
            <div>
              <FieldLabel icon={<Key className="h-3 w-3" />}>TED API Key</FieldLabel>
              <input
                type="password"
                value={settings.apiKey}
                onChange={(e) => updateSettings('apiKey', e.target.value)}
                placeholder="Ocp-Apim-Subscription-Key"
                className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <FieldLabel icon={<Network className="h-3 w-3" />}>Connection</FieldLabel>
              <select
                value={settings.connectionMode}
                onChange={(e) =>
                  updateSettings(
                    'connectionMode',
                    e.target.value as ApiSettings['connectionMode'],
                  )
                }
                className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="vite-proxy">Vite dev proxy (recommended)</option>
                <option value="direct">Direct</option>
                <option value="cors-proxy">CORS proxy</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                {getConnectionModeLabel(settings.connectionMode)}
              </p>
            </div>

            {settings.connectionMode === 'cors-proxy' && (
              <div>
                <FieldLabel icon={<Globe className="h-3 w-3" />}>CORS Proxy URL</FieldLabel>
                <input
                  type="url"
                  value={settings.corsProxyUrl}
                  onChange={(e) => updateSettings('corsProxyUrl', e.target.value)}
                  placeholder={DEFAULT_CORS_PROXY}
                  className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <FieldLabel icon={<Globe className="h-3 w-3" />}>API Base URL</FieldLabel>
              <select
                value={settings.apiBaseUrl}
                onChange={(e) => updateSettings('apiBaseUrl', e.target.value)}
                className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="https://api.ted.europa.eu">api.ted.europa.eu (working)</option>
                <option value="https://api.tech.ec.europa.eu/ted-eu-notices">
                  api.tech.ec.europa.eu (OJS)
                </option>
              </select>
            </div>
          </div>
        </section>

        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
            <Filter className="h-4 w-4 text-blue-400" />
            Query Builder
          </h2>
          <div className="space-y-3">
            <div>
              <FieldLabel icon={<Search className="h-3 w-3" />}>Keywords</FieldLabel>
              <input
                type="text"
                value={filters.keywords}
                onChange={(e) => updateFilter('keywords', e.target.value)}
                placeholder="e.g. laptops, software"
                className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <FieldLabel icon={<FileText className="h-3 w-3" />}>CPV Code</FieldLabel>
              <input
                type="text"
                value={filters.cpvCode}
                onChange={(e) => updateFilter('cpvCode', e.target.value)}
                placeholder="72000000-5"
                className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <FieldLabel icon={<Globe className="h-3 w-3" />}>Country (ISO-2/3)</FieldLabel>
              <input
                type="text"
                value={filters.country}
                onChange={(e) => updateFilter('country', e.target.value.toUpperCase())}
                placeholder="PL, DE, POL"
                className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <FieldLabel icon={<Calendar className="h-3 w-3" />}>From</FieldLabel>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => updateFilter('dateFrom', e.target.value)}
                  className="w-full rounded-lg border border-slate-600 bg-slate-800 px-2 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
                <p className="mt-1 text-[10px] text-slate-500">
                  Od 2024-02-07 — XML w formacie eForms (UBL)
                </p>
              </div>
              <div>
                <FieldLabel icon={<Calendar className="h-3 w-3" />}>To</FieldLabel>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => updateFilter('dateTo', e.target.value)}
                  className="w-full rounded-lg border border-slate-600 bg-slate-800 px-2 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <FieldLabel icon={<FileText className="h-3 w-3" />}>Form type (BT-03)</FieldLabel>
              <select
                value={filters.formType}
                onChange={(e) => updateFilter('formType', e.target.value)}
                className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                {FORM_TYPE_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value || 'all'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <details className="mt-2 rounded-lg border border-slate-700/80 bg-slate-800/40 px-2 py-1.5">
                <summary className="cursor-pointer text-[10px] font-medium text-slate-400">
                  Wszystkie wartości form-type ({TED_FORM_TYPES.length})
                </summary>
                <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto text-[10px] text-slate-400">
                  {TED_FORM_TYPES.map((ft) => (
                    <li key={ft.value}>
                      <span className="font-mono text-cyan-400/90">{ft.label}</span>
                      {' — '}
                      {ft.description}
                    </li>
                  ))}
                </ul>
              </details>
            </div>

            <div>
              <FieldLabel icon={<FileText className="h-3 w-3" />}>Notice type (szczegółowy)</FieldLabel>
              <select
                value={filters.noticeType}
                onChange={(e) => updateFilter('noticeType', e.target.value)}
                className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                {NOTICE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value || 'all'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <FieldLabel icon={<Filter className="h-3 w-3" />}>Results per page</FieldLabel>
              <select
                value={limit}
                onChange={(e) => onLimitChange(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                {[10, 20, 50, 100, 250].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section>
          <FieldLabel icon={<Search className="h-3 w-3" />}>Generated expert query</FieldLabel>
          <pre className="max-h-28 overflow-auto rounded-lg border border-slate-700 bg-slate-950 p-2 text-[11px] leading-relaxed text-emerald-300/90">
            {builtQuery}
          </pre>
          <p className="mt-1 text-[10px] text-slate-500">
            Endpoint: {API_ENDPOINTS.europa.split('/v3')[0]}
          </p>
        </section>
      </div>

      <div className="border-t border-slate-700/80 p-4">
        <button
          type="button"
          onClick={onSearch}
          disabled={isLoading || !settings.apiKey.trim()}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Search className="h-4 w-4" />
          {isLoading ? 'Searching…' : 'Search notices'}
        </button>
      </div>
    </aside>
  )
}
