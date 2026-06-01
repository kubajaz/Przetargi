import type { FormTypeExtractor } from './types'
import { parseEformsXml } from './eformsXml'

export const competitionExtractor: FormTypeExtractor = {
  formType: 'competition',
  extractFromXml(xml, hints) {
    return parseEformsXml(xml, 'competition', hints)
  },
}
