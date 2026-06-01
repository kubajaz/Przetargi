import type { FormTypeExtractor } from './types'
import { parseEformsXml } from './eformsXml'

export const planningExtractor: FormTypeExtractor = {
  formType: 'planning',
  extractFromXml(xml, hints) {
    return parseEformsXml(xml, 'planning', hints)
  },
}
