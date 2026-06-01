import { buildOrganizationId } from '../../utils/slugify'
import { voivodeshipFromNuts } from '../../utils/nutsVoivodeship'
import type {
  AppealsBodyEntity,
  ChangeEntry,
  ContractorEntity,
  CpvEntry,
  ParsedGraphData,
  TedFormType,
  TenderLot,
} from '../../types/graph'
import type { EformsUblRoot } from '../../constants/eformsTemplates'
import type { ExtractorHints } from './types'
import {
  asArray,
  attr,
  collectByLocalName,
  formatCpvCode,
  getXmlRoot,
  localName,
  parseXmlDocument,
  textVal,
  trackFields,
} from './xmlUtils'

export type { EformsUblRoot }

function asRecord(node: unknown): Record<string, unknown> | undefined {
  return node && typeof node === 'object' ? (node as Record<string, unknown>) : undefined
}

const EFORMS_ROOT_NAMES = [
  'ContractNotice',
  'ContractAwardNotice',
  'PriorInformationNotice',
  'ContractModificationNotice',
  'QualificationSystemNotice',
  'SubcontractNotice',
  'BusinessRegistrationInformationNotice',
]

export function detectEformsUblRoot(doc: unknown): EformsUblRoot | null {
  const root = getXmlRoot(doc)
  if (!root) return null
  const key = Object.keys(root).find((k) =>
    EFORMS_ROOT_NAMES.includes(localName(k) as EformsUblRoot),
  )
  return key ? (localName(key) as EformsUblRoot) : null
}

function eformsRoot(doc: unknown): Record<string, unknown> | null {
  const root = getXmlRoot(doc)
  if (!root) return null
  const key = Object.keys(root).find((k) => EFORMS_ROOT_NAMES.includes(localName(k)))
  return key ? (root[key] as Record<string, unknown>) : null
}

function partyRefId(node: unknown): string | undefined {
  const first = asArray(node)[0] ?? node
  const rec = asRecord(first)
  if (!rec) return textVal(first)
  return textVal(rec['cbc:ID'] ?? rec.ID)
}

function contractingPartyOrgId(
  notice: Record<string, unknown>,
  eforms: Record<string, unknown> | undefined,
): string | undefined {
  for (const cp of collectByLocalName(notice, 'ContractingParty', 8)) {
    const party = asRecord((cp as Record<string, unknown>)?.['cac:Party'] ?? (cp as Record<string, unknown>)?.Party)
    const pid = asRecord(party?.['cac:PartyIdentification'] ?? party?.PartyIdentification)
    const id = partyRefId(pid)
    if (id) return id
  }
  const contracting = asArray(
    eforms?.['efac:ContractingParty'] ?? eforms?.ContractingParty,
  )[0] as Record<string, unknown> | undefined
  const party = asRecord(contracting?.['cac:Party'] ?? contracting?.Party)
  const pid = asRecord(party?.['cac:PartyIdentification'] ?? party?.PartyIdentification)
  return partyRefId(pid)
}

function extensionBlock(notice: Record<string, unknown>): Record<string, unknown> | undefined {
  const ext = notice['ext:UBLExtensions'] ?? notice.UBLExtensions
  for (const extItem of asArray(ext)) {
    const extRec = asRecord(extItem)
    if (!extRec) continue
    for (const ublExt of asArray(extRec['ext:UBLExtension'] ?? extRec.UBLExtension)) {
      const ublRec = asRecord(ublExt)
      if (!ublRec) continue
      for (const content of asArray(ublRec['ext:ExtensionContent'] ?? ublRec.ExtensionContent)) {
        const contentRec = asRecord(content)
        if (!contentRec) continue
        const eforms = contentRec['efext:EformsExtension'] ?? contentRec.EformsExtension
        const ef = asRecord(asArray(eforms)[0] ?? eforms)
        if (ef) return ef
      }
    }
  }
  return undefined
}

function organizations(
  eforms: Record<string, unknown> | undefined,
  notice?: Record<string, unknown>,
): Record<string, unknown>[] {
  const orgs = eforms?.['efac:Organizations'] ?? eforms?.Organizations
  const raw = asArray(
    (orgs as Record<string, unknown>)?.['efac:Organization'] ??
      (orgs as Record<string, unknown>)?.Organization,
  )
  const fromExt = raw
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => !!item)

  if (fromExt.length > 1) return fromExt

  const walked = collectByLocalName(notice ?? eforms, 'Organization', 60)
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => !!item)

  return walked.length > fromExt.length ? walked : fromExt
}

function companyFromOrg(org: unknown): Record<string, unknown> | undefined {
  const rec = asRecord(org)
  if (!rec) return undefined
  return (rec['efac:Company'] ?? rec.Company) as Record<string, unknown> | undefined
}

function companyPartyId(company: Record<string, unknown> | undefined): string | undefined {
  const pid = asRecord(company?.['cac:PartyIdentification'] ?? company?.PartyIdentification)
  return partyRefId(pid)
}

function companyDisplayName(company: Record<string, unknown> | undefined): string | undefined {
  const partyName = asRecord(company?.['cac:PartyName'] ?? company?.PartyName)
  return textVal(partyName?.['cbc:Name'] ?? partyName?.Name)
}

function companyContact(company: Record<string, unknown> | undefined) {
  const contact = asRecord(company?.['cac:Contact'] ?? company?.Contact)
  const postal = asRecord(company?.['cac:PostalAddress'] ?? company?.PostalAddress)
  const legal = asRecord(company?.['cac:PartyLegalEntity'] ?? company?.PartyLegalEntity)
  const countryNode = asRecord(postal?.['cac:Country'] ?? postal?.Country)
  return {
    email: textVal(contact?.['cbc:ElectronicMail'] ?? contact?.ElectronicMail),
    nip:
      textVal(legal?.['cbc:CompanyID'] ?? legal?.CompanyID) ??
      textVal(collectByLocalName(company, 'CompanyID', 3)[0]),
    city: textVal(postal?.['cbc:CityName'] ?? postal?.CityName),
    country: textVal(countryNode?.['cbc:IdentificationCode'] ?? countryNode?.IdentificationCode),
  }
}

function orgCompanyByPartyId(
  eforms: Record<string, unknown> | undefined,
  partyId?: string,
  notice?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!partyId) return undefined
  for (const org of organizations(eforms, notice)) {
    const company = companyFromOrg(org)
    if (companyPartyId(company) === partyId) return company
  }
  return undefined
}

function buyerCompany(
  notice: Record<string, unknown>,
  eforms: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  const orgId = contractingPartyOrgId(notice, eforms)
  const fromList = orgCompanyByPartyId(eforms, orgId, notice)
  if (fromList) return fromList
  const firstOrg = organizations(eforms, notice)[0]
  return firstOrg ? companyFromOrg(firstOrg) : undefined
}

/** BRIN: podmiot z cac:BusinessParty (brak ContractingParty). */
function brinBusinessParty(notice: Record<string, unknown>): {
  orgName: string
  nip?: string
  email?: string
  city?: string
  nutsCode?: string
  country?: string
} | null {
  const party = asRecord(
    collectByLocalName(notice, 'BusinessParty', 3)[0] ??
      collectByLocalName(notice, 'SenderParty', 3)[0],
  )
  if (!party) return null
  const legal = asRecord(
    asArray(party['cac:PartyLegalEntity'] ?? party.PartyLegalEntity)[0],
  )
  const postal = asRecord(party['cac:PostalAddress'] ?? party.PostalAddress)
  const contact = asRecord(party['cac:Contact'] ?? party.Contact)
  const countryNode = asRecord(postal?.['cac:Country'] ?? postal?.Country)
  const orgName =
    textVal(legal?.['cbc:RegistrationName'] ?? legal?.RegistrationName) ??
    textVal(legal?.['cbc:CompanyID'] ?? legal?.CompanyID) ??
    textVal(collectByLocalName(party, 'Name', 3)[0])
  if (!orgName) return null
  return {
    orgName,
    nip: textVal(legal?.['cbc:CompanyID'] ?? legal?.CompanyID),
    email: textVal(contact?.['cbc:ElectronicMail'] ?? contact?.ElectronicMail),
    city: textVal(postal?.['cbc:CityName'] ?? postal?.CityName),
    nutsCode: textVal(postal?.['cbc:CountrySubentityCode'] ?? postal?.CountrySubentityCode),
    country: textVal(countryNode?.['cbc:IdentificationCode'] ?? countryNode?.IdentificationCode),
  }
}

function parseAmount(node: unknown): string | undefined {
  const rec = asRecord(node)
  if (!rec) return textVal(node)
  const amount =
    textVal(rec['cbc:EstimatedOverallContractAmount'] ?? rec.EstimatedOverallContractAmount) ??
    textVal(rec['cbc:Amount'] ?? rec.Amount) ??
    textVal(rec['cbc:TaxExclusiveAmount'] ?? rec.TaxExclusiveAmount) ??
    textVal(rec)
  const currency = attr(rec, 'currencyID')
  if (!amount) return undefined
  return currency ? `${amount} ${currency}` : amount
}

function cpvFromClassification(node: unknown): CpvEntry | null {
  const rec = asRecord(node)
  if (!rec) {
    const code = textVal(node)
    if (code && /^\d{8}/.test(code)) {
      return { code: formatCpvCode(code.slice(0, 8), code[8] ? code[9] : undefined) }
    }
    return null
  }
  const codeNode = rec['cbc:ItemClassificationCode'] ?? rec.ItemClassificationCode
  const code = textVal(codeNode)
  if (!code || !/^\d{8}/.test(code)) return null
  const check = attr(codeNode, 'listVersionID') ?? (code.length > 8 ? code[8] : undefined)
  const description =
    textVal(rec['cbc:Name'] ?? rec.Name) ??
    textVal(asRecord(rec['cac:Item'] ?? rec.Item)?.['cbc:Description'] ?? undefined)
  return { code: formatCpvCode(code.slice(0, 8), check), description }
}

function collectCpvEntries(notice: Record<string, unknown>, lots: TenderLot[]): CpvEntry[] {
  const seen = new Set<string>()
  const out: CpvEntry[] = []
  const add = (entry: CpvEntry | null) => {
    if (!entry || seen.has(entry.code)) return
    seen.add(entry.code)
    out.push(entry)
  }

  for (const item of collectByLocalName(notice, 'ItemClassificationCode', 60)) {
    add(cpvFromClassification(item))
  }
  for (const mcc of collectByLocalName(notice, 'MainCommodityClassification', 40)) {
    add(cpvFromClassification(mcc))
  }
  for (const addCpv of collectByLocalName(notice, 'AdditionalCommodityClassification', 40)) {
    add(cpvFromClassification(addCpv))
  }
  for (const lot of lots) {
    if (lot.cpv) add({ code: lot.cpv, description: lot.cpvDescription })
  }
  return out
}

function addressFromLocation(locNode: unknown) {
  const loc = asRecord(locNode)
  const addr =
    asRecord(loc?.['cac:Address'] ?? loc?.Address) ??
    asRecord(asRecord(loc?.['cac:RealizedLocation'] ?? loc?.RealizedLocation)?.['cac:Address'])
  if (!addr) return {}
  const countryNode = asRecord(addr['cac:Country'] ?? addr.Country)
  return {
    city: textVal(addr['cbc:CityName'] ?? addr.CityName),
    nutsCode: textVal(addr['cbc:CountrySubentityCode'] ?? addr.CountrySubentityCode),
    postcode: textVal(addr['cbc:PostalZone'] ?? addr.PostalZone),
    country: textVal(countryNode?.['cbc:IdentificationCode'] ?? countryNode?.IdentificationCode),
    performancePlace: textVal(addr['cbc:StreetName'] ?? addr.StreetName),
  }
}

function parseLots(
  notice: Record<string, unknown>,
  publicationNumber: string,
): TenderLot[] {
  const lots: TenderLot[] = []
  for (const lotNode of collectByLocalName(notice, 'ProcurementProjectLot', 50)) {
    const lotRec = asRecord(lotNode)
    if (!lotRec) continue
    const lotId = textVal(lotRec['cbc:ID'] ?? lotRec.ID)
    const num = lotId?.replace(/\D/g, '') || String(lots.length + 1)
    const project = asRecord(lotRec['cac:ProcurementProject'] ?? lotRec.ProcurementProject)
    const title =
      textVal(project?.['cbc:Name'] ?? project?.Name) ??
      textVal(project?.['cbc:Description'] ?? project?.Description)

    let cpv: string | undefined
    let cpvDescription: string | undefined
    const mcc = collectByLocalName(project ?? lotNode, 'MainCommodityClassification', 5)[0]
    const cpvEntry = cpvFromClassification(mcc)
    if (cpvEntry) {
      cpv = cpvEntry.code
      cpvDescription = cpvEntry.description
    }

    const locNode =
      collectByLocalName(project ?? lotNode, 'RealizedLocation', 5)[0] ??
      collectByLocalName(project ?? lotNode, 'ActivityPeriodLocation', 5)[0]
    const loc = addressFromLocation(locNode)

    const valueNode =
      collectByLocalName(project ?? lotNode, 'RequestedTenderTotal', 3)[0] ??
      collectByLocalName(project ?? lotNode, 'EstimatedOverallContractAmount', 3)[0] ??
      collectByLocalName(project ?? lotNode, 'BudgetAmount', 3)[0]

    lots.push({
      number: num,
      id: `${publicationNumber}_${num}`,
      title,
      cpv,
      cpvDescription,
      nutsCode: loc.nutsCode,
      cityName: loc.city,
      estimatedValue: parseAmount(valueNode),
      performancePlace: loc.performancePlace,
    })
  }

  if (lots.length === 0) {
    const project = asRecord(collectByLocalName(notice, 'ProcurementProject', 8)[0])
    if (project) {
      const loc = addressFromLocation(collectByLocalName(project, 'RealizedLocation', 3)[0])
      const mcc = collectByLocalName(project, 'MainCommodityClassification', 3)[0]
      const cpvEntry = cpvFromClassification(mcc)
      lots.push({
        number: '1',
        id: `${publicationNumber}_1`,
        title:
          textVal(project['cbc:Name'] ?? project.Name) ??
          textVal(project['cbc:Description'] ?? project.Description),
        cpv: cpvEntry?.code,
        cpvDescription: cpvEntry?.description,
        nutsCode: loc.nutsCode,
        cityName: loc.city,
        estimatedValue: parseAmount(
          collectByLocalName(project, 'RequestedTenderTotal', 3)[0] ??
            collectByLocalName(project, 'EstimatedOverallContractAmount', 3)[0],
        ),
        performancePlace: loc.performancePlace,
      })
    }
  }

  return lots
}

function contractorFromCompany(
  company: Record<string, unknown> | undefined,
  fallbackName?: string,
): ContractorEntity | null {
  const name = companyDisplayName(company) ?? fallbackName
  if (!name) return null
  const contact = companyContact(company)
  return {
    orgName: name,
    orgId: buildOrganizationId(name, contact.nip),
    nationalId: contact.nip,
    email: contact.email,
    city: contact.city,
    country: contact.country,
  }
}

function parseContractors(
  notice: Record<string, unknown>,
  eforms: Record<string, unknown> | undefined,
): ContractorEntity[] {
  const out: ContractorEntity[] = []
  const seen = new Set<string>()

  const push = (c: ContractorEntity | null) => {
    if (!c || seen.has(c.orgId)) return
    seen.add(c.orgId)
    out.push(c)
  }

  for (const org of organizations(eforms, notice)) {
    const roles = collectByLocalName(org, 'OrganizationRoleCode', 8)
    const roleText = roles.map((r) => textVal(r)?.toLowerCase() ?? '').join(' ')
    if (
      roleText.includes('winner') ||
      roleText.includes('tenderer') ||
      roleText.includes('supplier') ||
      roleText.includes('can')
    ) {
      push(contractorFromCompany(companyFromOrg(org)))
    }
  }

  for (const tpa of collectByLocalName(eforms ?? notice, 'TenderingParty', 40)) {
    for (const tenderer of collectByLocalName(tpa, 'Tenderer', 10)) {
      const partyId = partyRefId(tenderer)
      push(contractorFromCompany(orgCompanyByPartyId(eforms, partyId, notice)))
    }
    const tpaId = partyRefId(tpa)
    if (tpaId?.startsWith('ORG-')) {
      push(contractorFromCompany(orgCompanyByPartyId(eforms, tpaId, notice)))
    }
  }

  for (const tenderer of collectByLocalName(eforms, 'Tenderer', 40)) {
    const partyId = partyRefId(tenderer)
    push(contractorFromCompany(orgCompanyByPartyId(eforms, partyId, notice)))
  }

  for (const wp of collectByLocalName(notice, 'WinningParty', 30)) {
    const party = asRecord((wp as Record<string, unknown>)?.['cac:Party'] ?? (wp as Record<string, unknown>)?.Party)
    const partyIdNode = asRecord(party?.['cac:PartyIdentification'] ?? party?.PartyIdentification)
    const partyId = textVal(partyIdNode?.['cbc:ID'] ?? partyIdNode?.ID)
    const company = orgCompanyByPartyId(eforms, partyId, notice)
    push(contractorFromCompany(company, textVal(collectByLocalName(party, 'Name', 3)[0])))
  }

  for (const result of collectByLocalName(eforms, 'LotResult', 40)) {
    for (const tenderer of collectByLocalName(result, 'Tenderer', 10)) {
      const partyId = partyRefId(tenderer)
      push(contractorFromCompany(orgCompanyByPartyId(eforms, partyId, notice)))
    }
    for (const contract of collectByLocalName(result, 'SettledContract', 10)) {
      for (const party of collectByLocalName(contract, 'Party', 10)) {
        const partyIdNode = asRecord(
          (party as Record<string, unknown>)?.['cac:PartyIdentification'] ??
            (party as Record<string, unknown>)?.PartyIdentification,
        )
        const partyId = textVal(partyIdNode?.['cbc:ID'] ?? partyIdNode?.ID)
        push(contractorFromCompany(orgCompanyByPartyId(eforms, partyId, notice)))
      }
    }
  }

  return out
}

function parseAppeals(
  notice: Record<string, unknown>,
  eforms: Record<string, unknown> | undefined,
): AppealsBodyEntity | undefined {
  const receiver = asRecord(collectByLocalName(notice, 'AppealReceiverParty', 8)[0])
  const partyNode =
    asRecord(receiver?.['cac:Party'] ?? receiver?.Party) ??
    collectByLocalName(notice, 'ReviewBody', 5)[0] ??
    collectByLocalName(eforms, 'AppealReceiverParty', 5)[0]

  const party = asRecord((partyNode as Record<string, unknown>)?.['cac:Party'] ?? partyNode)
  const partyIdNode = asRecord(party?.['cac:PartyIdentification'] ?? party?.PartyIdentification)
  const partyId =
    partyRefId(partyIdNode) ??
    partyRefId(asRecord(receiver?.['cac:PartyIdentification'] ?? receiver?.PartyIdentification))
  const company = orgCompanyByPartyId(eforms, partyId, notice)
  const name =
    companyDisplayName(company) ??
    textVal(collectByLocalName(party, 'Name', 4)[0]) ??
    textVal(collectByLocalName(partyNode, 'Name', 4)[0])

  if (!name) return undefined
  const contact = companyContact(company)
  return {
    orgName: name,
    orgId: buildOrganizationId(name, contact.nip),
    email: contact.email,
    city: contact.city,
  }
}

function parseChanges(
  notice: Record<string, unknown>,
  eforms: Record<string, unknown> | undefined,
): ChangeEntry[] {
  const changes: ChangeEntry[] = []

  for (const sec of collectByLocalName(eforms, 'ChangedSection', 30)) {
    const rec = asRecord(sec)
    changes.push({
      section: textVal(rec?.['efbc:ChangedSectionIdentifier'] ?? rec?.ChangedSectionIdentifier),
      lotNo: textVal(rec?.['efbc:ChangedSectionLotIdentifier'] ?? rec?.ChangedSectionLotIdentifier),
      oldValue: textVal(rec?.['efbc:ChangedSectionPreviousContent'] ?? rec?.ChangedSectionPreviousContent),
      newValue: textVal(rec?.['efbc:ChangedSectionContent'] ?? rec?.ChangedSectionContent),
    })
  }

  for (const mod of [
    ...collectByLocalName(eforms, 'ContractModification', 15),
    ...collectByLocalName(notice, 'ContractModification', 20),
  ]) {
    const desc = textVal(
      collectByLocalName(mod, 'Description', 3)[0] ??
        collectByLocalName(mod, 'ChangeDescription', 3)[0],
    )
    if (desc) {
      changes.push({ section: 'contract_modification', newValue: desc })
    }
  }

  for (const reason of collectByLocalName(notice, 'ChangeReasonCode', 15)) {
    const code = textVal(reason)
    if (code) changes.push({ section: 'change_reason', newValue: code })
  }

  for (const ch of collectByLocalName(eforms, 'Change', 25)) {
    const desc = textVal(collectByLocalName(ch, 'ChangeDescription', 3)[0])
    if (desc) changes.push({ section: 'change', newValue: desc })
  }

  return changes.filter((c) => c.section || c.newValue || c.oldValue)
}

function parseDeadline(notice: Record<string, unknown>): string | undefined {
  const period = collectByLocalName(notice, 'TenderSubmissionDeadlinePeriod', 5)[0]
  const endDate =
    textVal(collectByLocalName(period ?? notice, 'EndDate', 5)[0]) ??
    textVal(collectByLocalName(notice, 'EndDate', 8)[0])
  const endTime = textVal(collectByLocalName(period ?? notice, 'EndTime', 3)[0])
  if (endDate && endTime) return `${endDate} ${endTime}`
  return endDate
}

export function parseEformsXml(
  xml: string,
  formType: TedFormType,
  hints?: ExtractorHints,
): ParsedGraphData | null {
  const doc = parseXmlDocument(xml)
  const notice = eformsRoot(doc)
  if (!notice) return null

  const ublRoot = detectEformsUblRoot(doc)
  const eforms = extensionBlock(notice)

  const brinParty =
    ublRoot === 'BusinessRegistrationInformationNotice' ? brinBusinessParty(notice) : null

  const buyer = brinParty ? undefined : buyerCompany(notice, eforms)
  const buyerContact = brinParty
    ? {
        nip: brinParty.nip,
        email: brinParty.email,
        city: brinParty.city,
        country: brinParty.country,
      }
    : companyContact(buyer)

  const orgName =
    brinParty?.orgName ??
    companyDisplayName(buyer) ??
    hints?.fallbackOrg ??
    'Nieznany zamawiający'

  const publicationNumber =
    hints?.publicationNumber ??
    textVal(collectByLocalName(eforms, 'NoticePublicationID', 5)[0]) ??
    'unknown'

  const procedureId =
    textVal(collectByLocalName(eforms, 'ProcedureIdentifier', 5)[0]) ??
    textVal(collectByLocalName(notice, 'ContractFolderID', 5)[0])

  const noticeIds = collectByLocalName(eforms, 'NoticeIdentifier', 8)
  const noticeIdentifier = textVal(noticeIds[0])
  const previousPublicationRef =
    textVal(noticeIds[1]) ??
    textVal(collectByLocalName(eforms, 'ChangedNoticeIdentifier', 5)[0])

  const title =
    hints?.fallbackTitle ??
    textVal(notice['cbc:Title'] ?? notice.Title) ??
    textVal(collectByLocalName(notice, 'Description', 5)[0]) ??
    textVal(collectByLocalName(notice, 'Name', 5)[0]) ??
    'Ogłoszenie eForms'

  const lots = parseLots(notice, publicationNumber)
  const cpvEntries = collectCpvEntries(notice, lots)
  const contractors = parseContractors(notice, eforms)
  const appealsBody = parseAppeals(notice, eforms)
  const changes = parseChanges(notice, eforms)

  const postal = asRecord(buyer?.['cac:PostalAddress'] ?? buyer?.PostalAddress)
  const city =
    brinParty?.city ??
    buyerContact.city ??
    textVal(postal?.['cbc:CityName'] ?? postal?.CityName)
  const postcode = textVal(postal?.['cbc:PostalZone'] ?? postal?.PostalZone)
  const nutsCode =
    brinParty?.nutsCode ??
    textVal(postal?.['cbc:CountrySubentityCode'] ?? postal?.CountrySubentityCode)
  const countryNode = asRecord(postal?.['cac:Country'] ?? postal?.Country)
  const country = textVal(
    countryNode?.['cbc:IdentificationCode'] ?? countryNode?.IdentificationCode,
  )

  const budget =
    parseAmount(collectByLocalName(notice, 'EstimatedOverallContractAmount', 5)[0]) ??
    parseAmount(collectByLocalName(notice, 'TotalAmount', 5)[0]) ??
    parseAmount(collectByLocalName(eforms, 'PayableAmount', 8)[0])

  const publicationDate =
    textVal(collectByLocalName(notice, 'IssueDate', 5)[0]) ??
    textVal(collectByLocalName(eforms, 'DispatchDate', 5)[0]) ??
    textVal(collectByLocalName(notice, 'PublicationDate', 5)[0])

  const contractNature =
    textVal(collectByLocalName(notice, 'ProcurementTypeCode', 8)[0]) ??
    textVal(collectByLocalName(notice, 'ContractNatureCode', 8)[0])

  const procedureType =
    textVal(collectByLocalName(notice, 'ProcedureCode', 8)[0]) ??
    textVal(collectByLocalName(notice, 'ProcurementProcedureTypeCode', 8)[0])

  const data: ParsedGraphData = {
    formType,
    tenderId: publicationNumber,
    publicationNumber,
    procedureId,
    previousPublicationRef,
    noticeIdentifier,
    orgId: buildOrganizationId(orgName, buyerContact.nip),
    orgName,
    nip: buyerContact.nip,
    email: buyerContact.email,
    title,
    deadline: parseDeadline(notice),
    budget,
    cpvEntries,
    cpvCodes: cpvEntries.map((c) => c.code),
    lots,
    cityName: city,
    city,
    postcode,
    nutsCode,
    voivodeshipName: nutsCode ? voivodeshipFromNuts(nutsCode) : undefined,
    countryCode: country ?? buyerContact.country,
    publicationDate,
    contractNature,
    procedureType,
    contractors,
    appealsBody,
    changes: changes.length > 0 ? changes : undefined,
    extractedFields: [],
    xmlFormat: 'eforms-ubl',
  }

  data.extractedFields = trackFields(data)
  return data
}
