import type { FormTypeExtractor } from './types'
import { parseEformsXml } from './eformsXml'

export const resultExtractor: FormTypeExtractor = {
  formType: 'result',
  extractFromXml(xml, hints) {
    return parseEformsXml(xml, 'result', hints)
  },
}
