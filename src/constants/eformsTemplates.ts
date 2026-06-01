/**
 * Mapowanie: form-type (API) → notice-type (BT-03) → korzeń UBL eForms → rola w grafie.
 * @see https://docs.ted.europa.eu/eforms/latest/reference/code-lists/notice-type.html
 */

export type EformsUblRoot =
  | 'ContractNotice'
  | 'ContractAwardNotice'
  | 'PriorInformationNotice'
  | 'ContractModificationNotice'
  | 'QualificationSystemNotice'
  | 'SubcontractNotice'
  | 'BusinessRegistrationInformationNotice'

export interface EformsTemplateDefinition {
  /** Klucz techniczny szablonu (korzeń XML lub alias) */
  id: EformsUblRoot | 'TED_EXPORT'
  /** Etykieta w UI */
  label: string
  /** Skrót eForms */
  code: string
  /** Obsługiwany przez ekstrakcję do grafu */
  graphParser: boolean
  /** Typowe notice-type (nie wyczerpujące) */
  noticeTypes: string[]
  /** Typowe form-type z API TED */
  formTypes: string[]
  notes?: string
}

/** Wszystkie główne schematy UBL eForms używane na TED (publikacja od ~02/2024). */
export const EFORMS_UBL_TEMPLATES: EformsTemplateDefinition[] = [
  {
    id: 'ContractNotice',
    code: 'CN',
    label: 'Contract Notice — ogłoszenie o zamówieniu / konkurs',
    graphParser: true,
    noticeTypes: [
      'cn-standard',
      'cn-social',
      'cn-desg',
      'corr',
      'qu-sy',
      'pin-cfc-standard',
      'pin-cfc-social',
    ],
    formTypes: ['competition', 'change', 'planning'],
    notes: 'Konkurs (competition), sprostowania (corr), część planowania jako PIN+CFC.',
  },
  {
    id: 'ContractAwardNotice',
    code: 'CAN',
    label: 'Contract Award Notice — wynik / udzielenie / modyfikacja na CAN',
    graphParser: true,
    noticeTypes: [
      'can-standard',
      'can-social',
      'can-desg',
      'can-modif',
      'can-tran',
      'veat',
      'compl',
    ],
    formTypes: ['result', 'cont-modif', 'dir-awa-pre'],
    notes: 'Wynik (result), modyfikacja umowy (can-modif), VEAT, zakończenie (compl).',
  },
  {
    id: 'PriorInformationNotice',
    code: 'PIN',
    label: 'Prior Information Notice — planowanie / wyłącznie informacja',
    graphParser: true,
    noticeTypes: [
      'pin-only',
      'pin-rtl',
      'pin-buyer',
      'pin-tran',
      'pin-cfc-standard',
      'pin-cfc-social',
      'pmc',
    ],
    formTypes: ['planning'],
    notes: 'Planowanie; PMC (pre-market consultation) też na PIN.',
  },
  {
    id: 'ContractModificationNotice',
    code: 'CM',
    label: 'Contract Modification Notice — dedykowany schemat modyfikacji',
    graphParser: true,
    noticeTypes: [],
    formTypes: ['cont-modif'],
    notes: 'Rzadki na endpoint /xml; często can-modif jest publikowany jako CAN z efac:ContractModification.',
  },
  {
    id: 'QualificationSystemNotice',
    code: 'QS',
    label: 'Qualification System Notice — system kwalifikacji',
    graphParser: true,
    noticeTypes: ['qu-sy'],
    formTypes: ['competition'],
    notes: 'Na TED często jako CN z notice-subtype qu-sy.',
  },
  {
    id: 'SubcontractNotice',
    code: 'SUB',
    label: 'Subcontract Notice — podwykonawstwo',
    graphParser: true,
    noticeTypes: ['subco'],
    formTypes: [],
    notes: 'Rzadkie w PL; parser bazuje na wspólnej logice CN/CAN.',
  },
  {
    id: 'BusinessRegistrationInformationNotice',
    code: 'BRIN',
    label: 'Business Registration Information — rejestr podmiotu',
    graphParser: true,
    noticeTypes: ['brin-ecs', 'brin-eeig'],
    formTypes: ['bri'],
    notes: 'Minimalny graf: organizacja + publikacja, bez procedury/lotów.',
  },
  {
    id: 'TED_EXPORT',
    code: 'LEGACY',
    label: 'TED_EXPORT (stary format)',
    graphParser: false,
    noticeTypes: [],
    formTypes: [],
    notes: 'Publikacje przed ~07.02.2024 lub wyjątki; nieobsługiwane.',
  },
]

/** form-type z aplikacji → preferowany szablon UBL */
export const FORM_TYPE_TO_UBL: Record<string, EformsUblRoot> = {
  competition: 'ContractNotice',
  change: 'ContractNotice',
  planning: 'PriorInformationNotice',
  result: 'ContractAwardNotice',
  'cont-modif': 'ContractAwardNotice',
  'dir-awa-pre': 'ContractAwardNotice',
  bri: 'BusinessRegistrationInformationNotice',
}

export function templateByUblRoot(root: string): EformsTemplateDefinition | undefined {
  return EFORMS_UBL_TEMPLATES.find((t) => t.id === root)
}

export function templatesForFormType(formType?: string): EformsTemplateDefinition[] {
  if (!formType) return EFORMS_UBL_TEMPLATES.filter((t) => t.graphParser)
  return EFORMS_UBL_TEMPLATES.filter(
    (t) => t.graphParser && t.formTypes.includes(formType),
  )
}
