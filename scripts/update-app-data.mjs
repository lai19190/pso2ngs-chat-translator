/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

export const STAMP_WIKI_JA_URL = 'https://pso2ngs.swiki.jp/index.php?%E3%82%B9%E3%82%BF%E3%83%B3%E3%83%97'
export const STAMP_WIKI_EN_URL = 'https://pso2na.arks-visiphone.com/wiki/Portal:New_Genesis/Stamps'

const HTML_ENTITIES = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' '
}

function decodeHtmlEntities(text) {
  return text
    .replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (match) => HTML_ENTITIES[match] ?? match)
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
}

function stripTags(html) {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
}

function splitCellLines(html) {
  return html
    .split(/<br\b[^>]*>/gi)
    .map((part) => stripTags(part))
    .filter(Boolean)
}

export function parseStampListHtml(html) {
  const stamps = {}
  const tables = html.match(/<table[\s\S]*?<\/table>/gi) ?? []

  for (const table of tables) {
    const rows = table.match(/<tr[\s\S]*?<\/tr>/gi) ?? []
    for (const row of rows) {
      const cells = [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) => splitCellLines(m[1]))
      const cmdIndex = cells.findIndex((lines) => lines.some((line) => /^\/(?:st|stamp)\s+\d+$/.test(line)))
      if (cmdIndex <= 0) {
        continue
      }

      const cmdLines = cells[cmdIndex]
      const nameLines = cells[cmdIndex - 1]
      if (!nameLines.length) {
        continue
      }

      cmdLines.forEach((cmdLine, index) => {
        const idMatch = cmdLine.match(/^\/(?:st|stamp)\s+(\d+)$/)
        const name = nameLines[index] ?? nameLines[0]
        if (idMatch && name) {
          stamps[idMatch[1]] = name
        }
      })
    }
  }

  return Object.fromEntries(Object.entries(stamps).sort(([a], [b]) => Number(a) - Number(b)))
}

async function fetchStampMap(url, label) {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to fetch ${label} stamp wiki page: ${response.status} ${response.statusText}`)
  }
  const html = await response.text()
  const stamps = parseStampListHtml(html)
  const count = Object.keys(stamps).length
  if (count === 0) {
    throw new Error(`Parsed 0 stamps from ${label} wiki page; aborting update`)
  }
  return stamps
}

async function main() {
  const packageJsonPath = resolve(process.cwd(), 'package.json')
  const packageJson = JSON.parse(await readFile(packageJsonPath, 'utf8'))

  const [ja, en] = await Promise.all([fetchStampMap(STAMP_WIKI_JA_URL, 'JA'), fetchStampMap(STAMP_WIKI_EN_URL, 'EN')])

  const appData = {
    version: packageJson.version,
    stamps: { ja, en }
  }

  const outputPath = resolve(process.cwd(), 'resources', 'app-data.json')
  await writeFile(outputPath, `${JSON.stringify(appData, null, 2)}\n`, 'utf8')
  console.log(`Updated ${outputPath} (version ${appData.version}) with ${Object.keys(ja).length} JA stamps and ${Object.keys(en).length} EN stamps.`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
