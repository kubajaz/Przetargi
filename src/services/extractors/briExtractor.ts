import type { FormTypeExtractor } from './types'
import { parseEformsXml } from './eformsXml'

export const briExtractor: FormTypeExtractor = {
  formType: 'bri',
  extractFromXml(xml, hints) {
    return parseEformsXml(xml, 'bri', hints)
  },
}
