/** Badge colors per form-type in results list */
export const FORM_TYPE_BADGE_COLORS: Record<string, string> = {
  competition: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
  result: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  planning: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
  change: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  'cont-modif': 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  'dir-awa-pre': 'bg-pink-500/20 text-pink-300 border-pink-500/40',
  bri: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
}

export function formTypeBadgeClass(value?: string): string {
  if (!value) return 'bg-slate-700/80 text-slate-300'
  return FORM_TYPE_BADGE_COLORS[value] ?? 'bg-slate-700/80 text-slate-300'
}
