import type { FormTypeExtractor } from './types'
import { parseEformsXml } from './eformsXml'

export const contModifExtractor: FormTypeExtractor = {
  formType: 'cont-modif',
  extractFromXml(xml, hints) {
    return parseEformsXml(xml, 'cont-modif', hints)
  },
}
