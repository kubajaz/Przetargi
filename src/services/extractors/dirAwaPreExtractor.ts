import type { FormTypeExtractor } from './types'
import { parseEformsXml } from './eformsXml'

export const dirAwaPreExtractor: FormTypeExtractor = {
  formType: 'dir-awa-pre',
  extractFromXml(xml, hints) {
    return parseEformsXml(xml, 'dir-awa-pre', hints)
  },
}
