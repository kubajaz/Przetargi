export const EFORMS_NOTICE_LABELS: Record<string, string> = {
  ContractNotice: 'eForms · CN',
  ContractAwardNotice: 'eForms · CAN',
  PriorInformationNotice: 'eForms · PIN',
  ContractModificationNotice: 'eForms · mod.',
  QualificationSystemNotice: 'eForms · QS',
  SubcontractNotice: 'eForms · podwykonawstwo',
  BusinessRegistrationInformationNotice: 'eForms · BRI',
}

export function xmlFormBadgeClass(formKey?: string): string {
  if (!formKey) return 'border-slate-600 bg-slate-800/80 text-slate-400'
  if (formKey === 'TED_EXPORT') return 'border-red-600/50 bg-red-500/10 text-red-200'
  if (formKey.includes('Award') || formKey.includes('CAN'))
    return 'border-emerald-600/50 bg-emerald-500/10 text-emerald-200'
  if (formKey.includes('Modification') || formKey.includes('mod'))
    return 'border-orange-600/50 bg-orange-500/10 text-orange-200'
  if (formKey.includes('ContractNotice'))
    return 'border-sky-600/50 bg-sky-500/10 text-sky-200'
  if (formKey.includes('PriorInformation') || formKey.includes('PIN'))
    return 'border-violet-600/50 bg-violet-500/10 text-violet-200'
  return 'border-teal-600/50 bg-teal-500/10 text-teal-200'
}
