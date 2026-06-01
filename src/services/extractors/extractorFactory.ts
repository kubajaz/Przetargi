import {
  EFORMS_MIN_DATE,
  eformsXmlUnavailableMessage,
  noticeLikelyHasEformsXml,
} from '../../constants/eforms'
import type { TedNotice } from '../../types/ted'
import { getNoticeId, getNoticeTitle, getBuyerName, getPublicationDate } from '../../utils/noticeDisplay'
import { sniffXmlFormFromString } from '../../utils/xmlFormSniffer'
import { briExtractor } from './briExtractor'
import { changeExtractor } from './changeExtractor'
import { competitionExtractor } from './competitionExtractor'
import { contModifExtractor } from './contModifExtractor'
import { dirAwaPreExtractor } from './dirAwaPreExtractor'
import { planningExtractor } from './planningExtractor'
import { resultExtractor } from './resultExtractor'
import type {
  ExtractionFieldReport,
  ParsedGraphData,
  TedFormType,
} from '../../types/graph'
import type { ExtractorHints, FormTypeExtractor } from './types'
import { detectXmlFormat, parseXmlDocument } from './xmlUtils'

const EXTRACTORS: Record<TedFormType, FormTypeExtractor> = {
  competition: competitionExtractor,
  result: resultExtractor,
  planning: planningExtractor,
  change: changeExtractor,
  'cont-modif': contModifExtractor,
  'dir-awa-pre': dirAwaPreExtractor,
  bri: briExtractor,
}

const IMPORTANT_FIELDS = [
  'publicationNumber',
  'procedureId',
  'orgName',
  'orgId',
  'title',
  'cpvEntries',
  'cityName',
  'nutsCode',
  'deadline',
  'budget',
  'lots',
  'contractors',
  'changes',
  'appealsBody',
  'previousPublicationRef',
  'publicationDate',
  'contractNature',
  'procedureType',
]

export function getExtractor(formType?: string): FormTypeExtractor {
  const key = formType as TedFormType
  if (key && key in EXTRACTORS) return EXTRACTORS[key]
  return competitionExtractor
}

function assertEformsXml(xml: string, hints?: ExtractorHints): void {
  const sniffed = sniffXmlFormFromString(xml)
  if (sniffed?.formKey === 'TED_EXPORT') {
    throw new Error(
      eformsXmlUnavailableMessage(hints?.publicationNumber, hints?.publicationDate),
    )
  }

  const doc = parseXmlDocument(xml)
  const format = detectXmlFormat(doc)
  if (format !== 'eforms-ubl') {
    const detail = sniffed?.label ? ` Wykryto: ${sniffed.label}.` : ''
    throw new Error(
      `Nie rozpoznano struktury eForms (UBL) w pobranym XML.${detail} ` +
        `Ustaw datę publikacji od ${hints?.minDate ?? EFORMS_MIN_DATE} lub wybierz inne ogłoszenie.`,
    )
  }
}

export function extractFromXml(
  xml: string,
  hints?: ExtractorHints,
): ParsedGraphData | null {
  assertEformsXml(xml, hints)

  const formType = hints?.formType as TedFormType | undefined
  if (!formType) return null

  const extractor = getExtractor(formType)
  const result = extractor.extractFromXml(xml, hints)
  if (result) result.xmlFormat = 'eforms-ubl'
  return result
}

export function extractFromNoticeXml(
  notice: TedNotice,
  xml: string,
): ParsedGraphData | null {
  if (!noticeLikelyHasEformsXml(notice)) {
    throw new Error(
      eformsXmlUnavailableMessage(getNoticeId(notice), getPublicationDate(notice)),
    )
  }

  return extractFromXml(xml, {
    publicationNumber: getNoticeId(notice),
    publicationDate: getPublicationDate(notice),
    formType: notice['form-type'],
    fallbackTitle: getNoticeTitle(notice),
    fallbackOrg: getBuyerName(notice),
  })
}

export function buildExtractionReport(data: ParsedGraphData): ExtractionFieldReport {
  const fields = data.extractedFields ?? []
  const missingImportant = IMPORTANT_FIELDS.filter((f) => !fields.includes(f))
  return {
    formType: data.formType ?? 'unknown',
    publicationNumber: data.publicationNumber ?? data.tenderId,
    xmlFormat: data.xmlFormat ?? 'unknown',
    extractedFields: fields,
    missingImportant,
    sample: {
      procedureId: data.procedureId,
      orgName: data.orgName,
      title: data.title,
      cpvEntries: data.cpvEntries.slice(0, 3),
      lots: data.lots.slice(0, 3),
      contractors: data.contractors?.slice(0, 2),
      changes: data.changes?.slice(0, 2),
    },
  }
}

export function listExtractors(): TedFormType[] {
  return Object.keys(EXTRACTORS) as TedFormType[]
}

export { EXTRACTORS }
