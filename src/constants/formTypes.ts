/**
 * TED eForms codelist `form-type` (BT-03-notice).
 * @see https://docs.ted.europa.eu/eforms/1.10/reference/code-lists/form-type.html
 */
export interface FormTypeDefinition {
  value: string
  label: string
  description: string
}

export const TED_FORM_TYPES: FormTypeDefinition[] = [
  {
    value: 'competition',
    label: 'competition',
    description: 'Konkurs / ogłoszenie o zamówieniu (Call for Competition)',
  },
  {
    value: 'result',
    label: 'result',
    description: 'Wynik postępowania / udzielenie zamówienia',
  },
  {
    value: 'planning',
    label: 'planning',
    description: 'Planowane postępowanie (przed ogłoszeniem konkursu)',
  },
  {
    value: 'change',
    label: 'change',
    description: 'Zmiana / sprostowanie wcześniejszego ogłoszenia',
  },
  {
    value: 'cont-modif',
    label: 'cont-modif',
    description: 'Modyfikacja umowy (Contract modification)',
  },
  {
    value: 'dir-awa-pre',
    label: 'dir-awa-pre',
    description: 'Wstępne ogłoszenie o zamówieniu z wolnej ręki',
  },
  {
    value: 'bri',
    label: 'bri',
    description: 'Informacje rejestrowe podmiotu (Business registration information)',
  },
]

export const FORM_TYPE_FILTER_OPTIONS = [
  { label: 'Wszystkie form-type', value: '' },
  ...TED_FORM_TYPES.map((ft) => ({
    label: `${ft.label} — ${ft.description.split('(')[0].trim()}`,
    value: ft.value,
  })),
]

export function getFormTypeLabel(value?: string): string {
  if (!value) return '—'
  const found = TED_FORM_TYPES.find((ft) => ft.value === value)
  return found ? found.label : value
}

export function getFormTypeDescription(value?: string): string {
  if (!value) return ''
  return TED_FORM_TYPES.find((ft) => ft.value === value)?.description ?? ''
}
