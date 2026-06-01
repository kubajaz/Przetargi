import type { FormTypeExtractor } from './types'
import { parseEformsXml } from './eformsXml'

export const changeExtractor: FormTypeExtractor = {
  formType: 'change',
  extractFromXml(xml, hints) {
    return parseEformsXml(xml, 'change', hints)
  },
}
