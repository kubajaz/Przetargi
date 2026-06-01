export type {
  ChangeEntry,
  ContractorEntity,
  ExtractionFieldReport,
  ParsedGraphData,
  TedFormType,
} from '../../types/graph'

export interface FormTypeExtractor {
  readonly formType: import('../../types/graph').TedFormType
  extractFromXml(
    xml: string,
    hints?: ExtractorHints,
  ): import('../../types/graph').ParsedGraphData | null
}

export interface ExtractorHints {
  publicationNumber?: string
  publicationDate?: string
  minDate?: string
  formType?: string
  fallbackTitle?: string
  fallbackOrg?: string
}
