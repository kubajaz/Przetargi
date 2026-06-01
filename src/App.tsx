import { useCallback, useMemo, useState } from 'react'
import { Toaster } from 'react-hot-toast'
import { Sidebar } from './components/Sidebar'
import { ResultsList } from './components/ResultsList'
import { JsonInspector } from './components/JsonInspector'
import { ErrorBanner } from './components/ErrorBanner'
import { TabBar, type AppTab } from './components/TabBar'
import { GraphExplorer } from './components/GraphExplorer'
import { useLocalStorage } from './hooks/useLocalStorage'
import { buildExpertQuery } from './services/queryBuilder'
import { parseApiError, searchNotices, DEFAULT_CORS_PROXY } from './services/tedApi'
import type {
  ApiSettings,
  SearchFilters,
  TedNotice,
  TedSearchResponse,
} from './types/ted'
import { DEFAULT_SEARCH_FIELDS } from './types/ted'
import { getNoticeId } from './utils/noticeDisplay'
import { EFORMS_MIN_DATE } from './constants/eforms'
import {
  enrichNoticesXmlForm,
  type XmlFormInfo,
} from './utils/xmlFormSniffer'

const DEFAULT_FILTERS: SearchFilters = {
  keywords: '',
  cpvCode: '',
  country: 'PL',
  dateFrom: EFORMS_MIN_DATE,
  dateTo: '',
  formType: '',
  noticeType: '',
}

const envApiKey = import.meta.env.VITE_TED_API_KEY ?? ''
const envApiBase = import.meta.env.VITE_TED_API_BASE ?? 'https://api.ted.europa.eu'

function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('search')
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS)
  const [settings, setSettings] = useLocalStorage<ApiSettings>('ted-explorer-settings', {
    apiKey: envApiKey,
    connectionMode: 'vite-proxy',
    corsProxyUrl: DEFAULT_CORS_PROXY,
    apiBaseUrl: envApiBase,
  })

  const [limit, setLimit] = useState(20)
  const [offset, setOffset] = useState(0)
  const [notices, setNotices] = useState<TedNotice[]>([])
  const [totalCount, setTotalCount] = useState<number | null>(null)
  const [selectedNotice, setSelectedNotice] = useState<TedNotice | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastResponse, setLastResponse] = useState<TedSearchResponse | null>(null)
  const [xmlForms, setXmlForms] = useState<Record<string, XmlFormInfo>>({})
  const [xmlFormsLoading, setXmlFormsLoading] = useState(false)

  const builtQuery = useMemo(() => buildExpertQuery(filters), [filters])

  const runSearch = useCallback(
    async (searchOffset = 0) => {
      if (!settings.apiKey.trim()) {
        setError('TED API key is required.')
        return
      }

      setIsLoading(true)
      setError(null)
      setOffset(searchOffset)

      try {
        const response = await searchNotices(
          {
            query: builtQuery,
            fields: [...DEFAULT_SEARCH_FIELDS],
            limit,
            offset: searchOffset,
          },
          settings,
        )

        setLastResponse(response)
        const results = response.notices ?? []
        setNotices(results)
        setTotalCount(response.totalNoticeCount ?? null)

        if (results.length > 0) {
          setSelectedNotice(results[0])
          setSelectedId(getNoticeId(results[0]))
        } else {
          setSelectedNotice(null)
          setSelectedId(null)
        }

        setXmlForms({})
        if (results.length > 0) {
          setXmlFormsLoading(true)
          void enrichNoticesXmlForm(results)
            .then(setXmlForms)
            .finally(() => setXmlFormsLoading(false))
        }
      } catch (err) {
        setNotices([])
        setTotalCount(null)
        setSelectedNotice(null)
        setSelectedId(null)
        setXmlForms({})
        setError(parseApiError(err))
      } finally {
        setIsLoading(false)
      }
    },
    [builtQuery, limit, settings],
  )

  const handleSearch = () => void runSearch(0)

  const handlePageChange = (newOffset: number) => {
    void runSearch(newOffset)
  }

  const handleSelectNotice = (notice: TedNotice) => {
    setSelectedNotice(notice)
    setSelectedId(getNoticeId(notice))
  }

  return (
    <div className="flex h-full flex-col">
      <Toaster
        position="top-right"
        toastOptions={{
          className: 'text-sm',
          style: {
            background: '#1e293b',
            color: '#e2e8f0',
            border: '1px solid #334155',
          },
        }}
      />

      <TabBar activeTab={activeTab} onTabChange={setActiveTab} />

      {error && activeTab === 'search' && (
        <ErrorBanner message={error} onDismiss={() => setError(null)} />
      )}

      {activeTab === 'search' ? (
        <div className="flex min-h-0 flex-1">
          <Sidebar
            filters={filters}
            settings={settings}
            builtQuery={builtQuery}
            limit={limit}
            onFiltersChange={setFilters}
            onSettingsChange={setSettings}
            onLimitChange={setLimit}
            onSearch={handleSearch}
            isLoading={isLoading}
          />

          <main className="flex min-w-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1">
              <div className="w-full max-w-[380px] shrink-0">
                <ResultsList
                  notices={notices}
                  selectedId={selectedId}
                  totalCount={totalCount}
                  offset={offset}
                  limit={limit}
                  isLoading={isLoading}
                  xmlForms={xmlForms}
                  xmlFormsLoading={xmlFormsLoading}
                  onSelect={handleSelectNotice}
                  onPageChange={handlePageChange}
                />
              </div>

              <div className="min-w-0 flex-1">
                <JsonInspector notice={selectedNotice} />
              </div>
            </div>

            {lastResponse && (
              <footer className="border-t border-slate-800 px-4 py-1.5 text-center text-[10px] text-slate-500">
                Last request: limit {limit}, offset {offset}, query length {builtQuery.length} chars
              </footer>
            )}
          </main>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-hidden">
          <GraphExplorer />
        </div>
      )}
    </div>
  )
}

export default App
