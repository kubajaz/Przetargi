import { Network, Search } from 'lucide-react'

export type AppTab = 'search' | 'graph'

interface TabBarProps {
  activeTab: AppTab
  onTabChange: (tab: AppTab) => void
}

const TABS: { id: AppTab; label: string; icon: typeof Search }[] = [
  { id: 'search', label: 'TED Search', icon: Search },
  { id: 'graph', label: 'Graph Explorer', icon: Network },
]

export function TabBar({ activeTab, onTabChange }: TabBarProps) {
  return (
    <nav className="flex shrink-0 gap-1 border-b border-slate-700/80 bg-slate-900 px-2">
      {TABS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onTabChange(id)}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === id
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Icon className="h-4 w-4" />
          {label}
        </button>
      ))}
    </nav>
  )
}
