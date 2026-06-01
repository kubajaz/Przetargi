/**
 * Raport ekstrakcji XML dla wszystkich form-type.
 * Uruchom: npx tsx scripts/extraction-report.ts
 */
import { readFileSync } from 'node:fs'
import { TED_FORM_TYPES } from '../src/constants/formTypes'
import {
  buildExtractionReport,
  extractFromXml,
  listExtractors,
} from '../src/services/extractors/extractorFactory'

const API_KEY = process.env.TED_API_KEY ?? process.env.VITE_TED_API_KEY

async function fetchSampleXml(formType: string): Promise<{ pub: string; xml: string }> {
  if (!API_KEY) throw new Error('Ustaw TED_API_KEY lub VITE_TED_API_KEY w .env')

  const searchRes = await fetch('https://api.ted.europa.eu/v3/notices/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Ocp-Apim-Subscription-Key': API_KEY,
    },
    body: JSON.stringify({
      query: `publication-date >= 20240101 AND form-type = (${formType})`,
      fields: ['publication-number'],
      limit: 1,
      page: 1,
    }),
  })
  const searchJson = (await searchRes.json()) as {
    notices?: { 'publication-number'?: string }[]
  }
  const pub = searchJson.notices?.[0]?.['publication-number']
  if (!pub) throw new Error(`Brak ogłoszenia dla form-type=${formType}`)

  const xmlRes = await fetch(`https://ted.europa.eu/en/notice/${pub}/xml`)
  const xml = await xmlRes.text()
  return { pub, xml }
}

async function main() {
  console.log('=== TED Extractor Factory — raport pól ===\n')
  console.log('Zarejestrowane ekstraktory:', listExtractors().join(', '))
  console.log('')

  const rows: ReturnType<typeof buildExtractionReport>[] = []

  for (const ft of TED_FORM_TYPES) {
    try {
      const { pub, xml } = await fetchSampleXml(ft.value)
      const parsed = extractFromXml(xml, {
        publicationNumber: pub,
        formType: ft.value,
      })
      if (!parsed) {
        console.log(`[${ft.value}] ${pub} — BRAK DANYCH`)
        continue
      }
      parsed.publicationNumber = pub
      const report = buildExtractionReport(parsed)
      rows.push(report)
      console.log(`--- ${ft.value} (${ft.label}) — ${pub} ---`)
      console.log(`XML: ${report.xmlFormat}`)
      console.log(`Wyciągnięte: ${report.extractedFields.join(', ')}`)
      console.log(`Brakuje (ważne): ${report.missingImportant.join(', ') || '—'}`)
      if (report.sample.procedureId) console.log(`  procedureId: ${report.sample.procedureId}`)
      if (report.sample.orgName) console.log(`  org: ${report.sample.orgName}`)
      if (report.sample.title) console.log(`  title: ${String(report.sample.title).slice(0, 80)}`)
      console.log('')
    } catch (e) {
      console.log(`[${ft.value}] BŁĄD: ${e instanceof Error ? e.message : e}\n`)
    }
  }

  // lokalne próbki z /tmp jeśli istnieją
  for (const ft of TED_FORM_TYPES) {
    try {
      const xml = readFileSync(`/tmp/ted-${ft.value}.xml`, 'utf8')
      const parsed = extractFromXml(xml, { formType: ft.value })
      if (parsed) {
        console.log(`[cache /tmp] ${ft.value}: ${parsed.extractedFields?.join(', ')}`)
      }
    } catch {
      /* ignore */
    }
  }

  console.log('\n=== Podsumowanie ===')
  for (const r of rows) {
    console.log(
      `${r.formType.padEnd(12)} | pola: ${r.extractedFields.length} | XML: ${r.xmlFormat}`,
    )
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
