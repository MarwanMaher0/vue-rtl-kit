// @vitest-environment node
/**
 * The guide pages are executable documentation. This file runs the SSR shell,
 * v-rtl and BidiText examples from `site/guide/ssr.md` through
 * vue/server-renderer and compares the documented server HTML with the real
 * render, and checks documented `// →` results against the real functions,
 * so the guides cannot drift from the implementation.
 */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { compile, createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { getInitial, groupByInitial } from '../src/alphaindex'
import { buildMonthGrid, moveFocus, useCalendarGrid } from '../src/calendargrid'
import { fromHijri } from '../src/hijri'
import { initialsColor, getInitials } from '../src/initials'
import {
  detectDirection,
  hasRtlCharacters,
  isolate,
  isolateRuns,
  splitBidiRuns,
  stripBidiControls,
} from '../src/bidi'
import { createRtl } from '../src/core'
import { directionOfLocale, resolveDirection } from '../src/locale'
import { formatOrdinal } from '../src/ordinal'
import { findPunctuationIssues, localizePunctuation } from '../src/punctuation'
import { slugify } from '../src/slug'
import { separatorAria, snapSize, splitKeyboard, splitSize } from '../src/splitter'
import { fitColumns, pinOffsets, resizeColumn, resizeKeyboard } from '../src/tablecolumns'
import { convertLayout, guessLayoutMistake } from '../src/layout'
import { useLayoutFix } from '../src/composables/useLayoutFix'
import { useSlug } from '../src/composables/useSlug'
import { useSwitch } from '../src/composables/useSwitch'
import { romanizeArabic } from '../src/romanize'
import { useRomanize } from '../src/composables/useRomanize'
import { diffStats, diffText } from '../src/textdiff'
import { useInitials } from '../src/composables/useInitials'
import { amountToArabicWords, numberToArabicWords } from '../src/words'
import { formatAddressText, parseSaudiShortAddress, validatePostalCode } from '../src/address'
import { formatPlate, isSamePlate, normalizePlate } from '../src/plates'
import { decodeCsvBytes, matchHeaders, parseArabicCsv, toNumber } from '../src/csvimport'
import { useCsvImport } from '../src/composables/useCsvImport'
import { csvDelimiterFor, downloadCsv, toCsv } from '../src/csvexport'
import { displayFilename, inspectFilename, sanitizeFilename } from '../src/filename'
import { countTags, findTags, normalizeTag, tagSegments } from '../src/tags'
import { useCsvExport } from '../src/composables/useCsvExport'
import {
  addBusinessDays,
  businessDaysBetween,
  getFirstDayOfWeek,
  getWeekend,
  isBusinessDay,
  isWeekend,
  nextBusinessDay,
  previousBusinessDay,
} from '../src/workweek'
import { formatTimeOfDay, parseTimeInput, stepTime } from '../src/timeinput'
import { convertQuantity, formatQuantity, parseQuantity, UNIT_DIMENSIONS } from '../src/units'
import { buildSnippet, segmentsToHtml } from '../src/snippet'
import { useSnippet } from '../src/composables/useSnippet'
import { HighlightText } from '../src/components/HighlightText'
import { matchesSearch } from '../src/search'
import { comboboxAnnounce, comboboxAria, comboboxFilter, comboboxKeyboard } from '../src/combobox'
import { scrollOffsetFor, virtualItemStyle, virtualKeyboard, virtualRange } from '../src/virtuallist'
import { hasHarakat, inspectHarakat, normalizeHarakat, stripHarakat } from '../src/harakat'
import { formatArabicName, nameSortKey, parseArabicName } from '../src/personname'
import { iconMirrorClass, iconMirrorStyle, shouldMirrorIcon, UnknownIconError } from '../src/icons'
import { RtlIcon } from '../src/components/RtlIcon'

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
  ...args: string[]
) => (...values: unknown[]) => Promise<unknown>

function readSite(path: string): Promise<string> {
  return readFile(fileURLToPath(new URL(`../site/${path}`, import.meta.url)), 'utf8')
}

function fencedBlocks(markdown: string, language?: string): string[] {
  return [...markdown.matchAll(/```([^\n]*)\n([\s\S]*?)```/g)]
    .filter(match => language === undefined || match[1]!.trim() === language)
    .map(match => match[2]!)
}

/** Collapse a documented HTML block to one line, as renderToString emits it. */
function joinHtmlLines(html: string): string {
  return html
    .split('\n')
    .map(line => line.trim())
    .join('')
}

/**
 * Server-render a documented Vue template with the direction store installed.
 *
 * The template is compiled up front instead of being left to the server
 * renderer's on-the-fly compilation. On Vue < 3.5 that path only runs when
 * `instance.render === NOOP` holds across @vue/runtime-core and
 * @vue/server-renderer; the CI's `--no-save` Vue 3.3/3.4 install nests a
 * separate @vue/shared (and so a separate NOOP) under each package, and the
 * component then renders as an empty `<!---->`.
 */
async function renderTemplate(template: string): Promise<string> {
  const app = createSSRApp({ render: compile(template) })
  app.use(createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' }))
  const html = await renderToString(app)
  return html.replace(/<!--\[-->|<!--\]-->/g, '')
}

function headingLevels(markdown: string): number[] {
  return [...markdown.matchAll(/^(#{1,6})\s+/gm)].map(match => match[1]!.length)
}

function section(markdown: string, heading: string): string {
  const start = markdown.indexOf(`## ${heading}`)
  if (start === -1) throw new Error(`Missing section: ${heading}`)
  const rest = markdown.slice(start)
  const end = rest.indexOf('\n## ', 1)
  return end === -1 ? rest : rest.slice(0, end)
}

interface DocumentedResult {
  expression: string
  expected: string
}

function documentedResults(markdown: string): DocumentedResult[] {
  const results: DocumentedResult[] = []
  const lines = markdown.split('\n')
  for (let index = 0; index < lines.length; index++) {
    const match = /^(.+?)\s+\/\/\s+→\s+(.+)$/.exec(lines[index]!.trim())
    if (!match) continue
    let expected = match[2]!.trim()
    // A long result continues on the following `//` comment lines.
    while (index + 1 < lines.length && /^\/\/(?!\s+→)/.test(lines[index + 1]!.trim())) {
      index++
      expected += ` ${lines[index]!.trim().replace(/^\/\/\s*/, '')}`
    }
    results.push({ expression: match[1]!.trim(), expected })
  }
  return results
}

async function evaluate(body: string, names: string[] = [], values: unknown[] = []): Promise<unknown> {
  return new AsyncFunction(...names, body)(...values)
}

interface BlockResult {
  expression: string
  actual: unknown
  expected: unknown
}

/**
 * Run one documented code block from top to bottom, so later lines see the
 * state earlier lines left behind, and collect every `expression // → result`
 * line as the value the expression really has next to the documented one.
 */
async function runDocumentedBlock(code: string, names: string[], values: unknown[]): Promise<BlockResult[]> {
  const body = code
    .split('\n')
    .filter(line => !line.startsWith('import '))
    .map((line) => {
      const match = /^(.+?)\s+\/\/\s+→\s+(.+)$/.exec(line.trim())
      if (!match) return line
      return `__results.push({ expression: ${JSON.stringify(match[1])}, actual: (${match[1]}), expected: (${match[2]}) })`
    })
    .join('\n')
  return await evaluate(`const __results = []\n${body}\nreturn __results`, names, values) as BlockResult[]
}

/** Every table in the text as rows of trimmed cells, without the header and delimiter rows. */
function tables(markdown: string): string[][][] {
  const found: string[][][] = []
  let rows: string[][] | undefined
  for (const line of markdown.split('\n')) {
    if (!line.startsWith('|')) {
      rows = undefined
      continue
    }
    if (!rows) {
      rows = []
      found.push(rows)
      continue
    }
    if (/^\|\s*-/.test(line)) continue
    rows.push(line.split('|').slice(1, -1).map(cell => cell.trim()))
  }
  return found
}

describe('site guide examples', () => {
  it('renders the SSR shell example with dir and lang in the output', async () => {
    const markdown = await readSite('guide/ssr.md')
    const code = fencedBlocks(section(markdown, 'Manual Vue SSR shell'))[0]!
    const executable = code
      .replace(/^import .*$/gm, '')
      .replace(/^export /gm, '')

    const html = await evaluate(
      `${executable}\nreturn renderShell()`,
      ['createSSRApp', 'h', 'renderToString', 'createRtl'],
      [createSSRApp, h, renderToString, createRtl],
    )

    expect(typeof html).toBe('string')
    expect(html).toContain('<html dir="rtl" lang="ar">')
    expect(html).toContain('<main dir="rtl">مرحبا بالعالم</main>')

    const documented = fencedBlocks(section(markdown, 'Manual Vue SSR shell'), 'html')[0]!
    expect(html).toContain(documented.trimEnd())
  })

  it('renders the v-rtl example to its documented server HTML', async () => {
    const markdown = await readSite('guide/ssr.md')
    const examples = section(markdown, 'v-rtl getSSRProps')
    const template = fencedBlocks(examples, 'vue')[0]!.replace(/<\/?template>/g, '')
    const documented = fencedBlocks(examples, 'html')[0]!

    expect(await renderTemplate(template)).toBe(joinHtmlLines(documented))
  })

  it('renders the BidiText example to its documented server HTML', async () => {
    const markdown = await readSite('guide/ssr.md')
    const examples = section(markdown, 'Isolates in server HTML')
    const template = fencedBlocks(examples, 'vue')[0]!
    const documented = fencedBlocks(examples, 'html')[0]!

    expect(await renderTemplate(template)).toBe(joinHtmlLines(documented))
  })

  it('matches every documented text-helper result', async () => {
    const markdown = await readSite('guide/text-helpers.md')
    const results = documentedResults(markdown)
    const names = [
      'isolate',
      'isolateRuns',
      'splitBidiRuns',
      'detectDirection',
      'hasRtlCharacters',
      'stripBidiControls',
      'directionOfLocale',
      'resolveDirection',
    ]
    const values = [
      isolate,
      isolateRuns,
      splitBidiRuns,
      detectDirection,
      hasRtlCharacters,
      stripBidiControls,
      directionOfLocale,
      resolveDirection,
    ]

    expect(results.length).toBeGreaterThanOrEqual(20)
    for (const name of names) {
      expect(results.some(result => result.expression.includes(`${name}(`))).toBe(true)
    }

    for (const result of results) {
      const actual = await evaluate(`return (${result.expression})`, names, values)
      const expected = await evaluate(`return (${result.expected})`)
      expect({ expression: result.expression, value: actual }).toEqual({ expression: result.expression, value: expected })
    }
  })

  it('matches the documented ordinal examples', async () => {
    const results = documentedResults(await readSite('guide/format-ordinal.md'))
    expect(results).toHaveLength(11)
    for (const { expression, expected } of results) {
      const actual = await evaluate(`return (${expression})`, ['formatOrdinal'], [formatOrdinal])
      expect({ expression, value: actual }).toEqual({ expression, value: await evaluate(`return (${expected})`) })
    }
  })

  it('matches every documented slugify and useSlug result', async () => {
    const markdown = await readSite('guide/slugify.md')
    const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(...await runDocumentedBlock(block, ['slugify', 'useSlug', 'ref'], [slugify, useSlug, ref]))
    }

    expect(blocks).toHaveLength(14)
    expect(results).toHaveLength(63)
    expect(results.filter(result => result.expression.startsWith('slugify(')).length).toBeGreaterThanOrEqual(40)
    expect(results.filter(result => result.expression === 'slug.value')).toHaveLength(5)
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }
  })

  it('matches every documented combobox result in both languages', async () => {
    const names = ['comboboxFilter', 'comboboxKeyboard', 'comboboxAria', 'comboboxAnnounce']
    const values = [comboboxFilter, comboboxKeyboard, comboboxAria, comboboxAnnounce]
    for (const path of ['guide/combobox.md', 'ar/guide/combobox.md']) {
      const blocks = fencedBlocks(await readSite(path), 'ts').filter(block => block.includes('// →'))
      expect(blocks).toHaveLength(4)
      const results: BlockResult[] = []
      for (const block of blocks) {
        results.push(...await runDocumentedBlock(block, names, values))
      }
      expect(results).toHaveLength(20)
      for (const { expression, actual, expected } of results) {
        expect({ expression, value: actual }).toEqual({ expression, value: expected })
      }
    }
  })

  it('renders the documented useSwitch markup with the thumb translation as a style, in both languages', async () => {
    for (const path of ['guide/toggle-switch.md', 'ar/guide/toggle-switch.md']) {
      const blocks = fencedBlocks(await readSite(path), 'vue')
      const own = blocks.find(block => block.includes('useSwitch'))!
      expect(own).toContain(':style="thumbStyle"')
      expect(own).not.toContain('v-bind="thumbStyle"')
      const template = /<template>\n([\s\S]*)<\/template>/.exec(own)![1]!
      const html = await renderToString(createSSRApp({
        setup: () => useSwitch({ modelValue: ref(true), label: 'الإشعارات', travel: 24 }),
        render: compile(template),
      }))
      const clean = html.replace(/<!--\[-->|<!--\]-->/g, '')
      // The thumb moves through a style, never through an attribute named transform.
      expect(clean).toContain('<span style="transform:translateX(24px);" class="thumb"></span>')
      expect(clean).not.toContain(' transform=')
      expect(clean).toContain('role="switch"')
      expect(clean).toContain('aria-checked="true"')
      expect(clean).toContain('touch-action:pan-y')
    }
  })

  it('matches every documented virtual list result in both languages', async () => {
    const names = ['virtualRange', 'virtualItemStyle', 'scrollOffsetFor', 'virtualKeyboard']
    const values = [virtualRange, virtualItemStyle, scrollOffsetFor, virtualKeyboard]
    for (const path of ['guide/virtual-list.md', 'ar/guide/virtual-list.md']) {
      const blocks = fencedBlocks(await readSite(path), 'ts').filter(block => block.includes('// →'))
      expect(blocks).toHaveLength(1)
      const results = await runDocumentedBlock(blocks[0]!, names, values)
      expect(results).toHaveLength(11)
      for (const { expression, actual, expected } of results) {
        expect({ expression, value: actual }).toEqual({ expression, value: expected })
      }
    }
  })

  it('documents the ascii tables that slugify uses, in both languages', async () => {
    const english = tables(section(await readSite('guide/slugify.md'), 'ASCII mode'))
    const arabic = tables(section(await readSite('ar/guide/slugify.md'), 'وضع ASCII'))
    const removed: Record<string, string> = { 'removed': '', 'يُحذف': '' }
    const plain = (cell: string): string => removed[cell] ?? cell.replace(/`/g, '')
    const read = (rows: string[][]): string[][] => rows.map(row => row.map(plain))
    const ascii = { mode: 'ascii' } as const

    expect(english.map(rows => rows.length)).toEqual([37, 18, 10])
    expect(arabic.map(read)).toEqual(english.map(read))
    const [arabicLetters, otherLetters, latinLetters] = english.map(read) as [string[][], string[][], string[][]]

    for (const [letter, output] of arabicLetters) {
      expect({ letter, output: slugify(letter!, ascii) }).toEqual({ letter, output })
    }
    for (const [letter, codePoint, output] of otherLetters) {
      expect({ letter, codePoint: `U+${letter!.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}` }).toEqual({ letter, codePoint })
      expect({ letter, output: slugify(letter!, ascii) }).toEqual({ letter, output })
    }
    for (const [letter, output, capital, capitals] of latinLetters) {
      expect({ letter, output: slugify(letter!, ascii) }).toEqual({ letter, output })
      expect({ capital, output: slugify(capital!, ascii) }).toEqual({ capital, output })
      expect({ capital, output: slugify(capital!, { ...ascii, lowercase: false }) }).toEqual({ capital, output: capitals })
    }

    // Every other Arabic letter is a separator, so the page lists all that have an output.
    // Tatweel is removed in both modes, and four letters are split by NFKC before the table.
    const listed = new Set([...arabicLetters, ...otherLetters].map(row => row[0]))
    for (let code = 0x0621; code <= 0x06D5; code++) {
      const letter = String.fromCharCode(code)
      if (!/\p{L}/u.test(letter) || listed.has(letter) || letter === '\u0640' || letter.normalize('NFKC') !== letter) continue
      expect({ letter, output: slugify(`a${letter}b`, ascii) }).toEqual({ letter, output: 'a-b' })
    }

    // The same for Latin: a letter that has no decomposition and is in no table is a separator.
    const latin = new Set(latinLetters.flatMap(row => [row[0], row[2]]))
    for (let code = 0x00C0; code <= 0x024F; code++) {
      const letter = String.fromCharCode(code)
      if (!/\p{L}/u.test(letter) || latin.has(letter) || letter.normalize('NFKD') !== letter) continue
      expect({ letter, output: slugify(`a${letter}b`, ascii) }).toEqual({ letter, output: 'a-b' })
    }
  })

  it('matches the documented Arabic words (tafqit) examples', async () => {
    const results = documentedResults(await readSite('guide/words.md'))
    expect(results).toHaveLength(25)
    for (const { expression, expected } of results) {
      const actual = await evaluate(
        `return (${expression})`,
        ['numberToArabicWords', 'amountToArabicWords'],
        [numberToArabicWords, amountToArabicWords],
      )
      expect({ expression, value: actual }).toEqual({ expression, value: await evaluate(`return (${expected})`) })
    }
  })

  it('matches every documented convertLayout, guessLayoutMistake and useLayoutFix result', async () => {
    const markdown = await readSite('guide/layout.md')
    const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(
        ...await runDocumentedBlock(
          block,
          ['convertLayout', 'guessLayoutMistake', 'useLayoutFix', 'ref'],
          [convertLayout, guessLayoutMistake, useLayoutFix, ref],
        ),
      )
    }

    expect(blocks).toHaveLength(8)
    expect(results).toHaveLength(34)
    for (const name of ['convertLayout', 'guessLayoutMistake']) {
      expect(results.some(result => result.expression.includes(`${name}(`))).toBe(true)
    }
    expect(blocks.some(block => block.includes('useLayoutFix(query)'))).toBe(true)
    expect(results.filter(result => result.expression.startsWith('guessLayoutMistake('))).toHaveLength(17)
    expect(results.filter(result => result.expression === 'mistaken.value')).toHaveLength(2)
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }
  })

  it('matches every documented romanizeArabic and useRomanize result', async () => {
    const markdown = await readSite('guide/romanize.md')
    const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(
        ...await runDocumentedBlock(block, ['romanizeArabic', 'useRomanize', 'ref'], [romanizeArabic, useRomanize, ref]),
      )
    }

    expect(blocks).toHaveLength(8)
    expect(results).toHaveLength(54)
    expect(results.filter(result => result.expression.includes("scheme: 'icao'"))).toHaveLength(10)
    // The hand-checked regression set for the vowel guess.
    for (const name of ['Ziyad', "Diya'", "Du'a'", 'Huwayda', 'Nur al-Shams', 'Film', 'Ayman', 'A']) {
      expect(results.some(result => result.expected === name)).toBe(true)
    }
    expect(results.filter(result => result.expression === 'latin.value')).toHaveLength(3)
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }
  })

  it('documents the passport-name form with useRomanize in both languages', async () => {
    for (const path of ['guide/romanize.md', 'ar/guide/romanize.md']) {
      const vue = fencedBlocks(await readSite(path), 'vue')
      expect(vue).toHaveLength(1)
      expect(vue[0]).toContain("useRomanize(arabicName, { scheme: 'icao' })")
      expect(vue[0]).toContain('الاسم كما في جواز السفر')
    }
  })

  it('matches every documented getInitials, initialsColor and useInitials result', async () => {
    const markdown = await readSite('guide/initials.md')
    const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(
        ...await runDocumentedBlock(
          block,
          ['getInitials', 'initialsColor', 'useInitials', 'ref'],
          [getInitials, initialsColor, useInitials, ref],
        ),
      )
    }

    expect(blocks).toHaveLength(11)
    expect(results).toHaveLength(73)
    for (const name of ['getInitials(', 'initialsColor(']) {
      expect(results.some(result => result.expression.includes(name)), name).toBe(true)
    }
    // The composable block follows the ref through the documented values.
    expect(blocks.some(block => block.includes('useInitials(name, { palette:'))).toBe(true)
    expect(results.filter(result => result.expression === 'getInitials(name, { max: 3 }).text')).toHaveLength(1)
    expect(results.filter(result => result.expression === 'dir.value')).toHaveLength(2)
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }
  })

  it('keeps the Arabic guides in the same heading order with the same code blocks', async () => {
    for (const path of ['guide/ssr.md', 'guide/browser-support.md', 'guide/text-helpers.md', 'guide/format-ordinal.md', 'guide/slugify.md', 'guide/layout.md', 'guide/romanize.md', 'guide/words.md', 'guide/hijri.md', 'guide/initials.md', 'guide/plates.md', 'guide/csv-import.md', 'guide/csv-export.md', 'guide/list-markers.md', 'guide/calendar-grid.md', 'guide/filenames.md', 'guide/tags.md', 'guide/time-input.md', 'guide/units.md', 'guide/snippet.md', 'guide/fonts.md', 'guide/harakat.md', 'guide/personname.md', 'guide/rtlicon.md', 'guide/carousel.md', 'guide/marquee.md', 'guide/combobox.md', 'guide/drawer.md', 'guide/virtual-list.md']) {
      const [english, arabic] = await Promise.all([readSite(path), readSite(`ar/${path}`)])
      expect({ path, headings: headingLevels(arabic) }).toEqual({ path, headings: headingLevels(english) })
      expect({ path, blocks: fencedBlocks(arabic) }).toEqual({ path, blocks: fencedBlocks(english) })
    }
  })

  it('keeps the postal address guides aligned and matches their documented examples', async () => {
    const [english, arabic] = await Promise.all([readSite('guide/address.md'), readSite('ar/guide/address.md')])
    expect(headingLevels(arabic)).toEqual(headingLevels(english))
    expect(fencedBlocks(arabic, 'ts')).toEqual(fencedBlocks(english, 'ts'))
    expect(fencedBlocks(english, 'vue')).toHaveLength(1)
    expect(fencedBlocks(arabic, 'vue')).toHaveLength(1)

    expect(formatAddressText(
      {
        recipient: 'أحمد محمود',
        buildingNumber: '15',
        street: 'شارع التحرير',
        district: 'الدقي',
        city: 'الجيزة',
        postalCode: '12311',
      },
      { country: 'EG', locale: 'ar-EG', isolate: false },
    )).toBe('أحمد محمود\n١٥ شارع التحرير\nالدقي\nالجيزة\nالرمز البريدي ١٢٣١١')
    expect(parseSaudiShortAddress('rrrd ٢٩٢٩')).toEqual({
      valid: true,
      normalized: 'RRRD2929',
      region: 'RRRD',
      digits: '2929',
    })
    expect(parseSaudiShortAddress('RRRD-2929')).toEqual({
      valid: false,
      normalized: '',
      region: '',
      digits: '',
    })
    expect(validatePostalCode('١٢٢١٤', 'SA')).toEqual({
      valid: true,
      required: true,
      normalized: '12214',
      country: 'SA',
    })
    expect(validatePostalCode(' 13 337 ', 'SA')).toEqual({
      valid: true,
      required: true,
      normalized: '13337',
      country: 'SA',
    })
    expect(validatePostalCode('13337-1234', 'SA')).toEqual({
      valid: true,
      required: true,
      normalized: '13337-1234',
      country: 'SA',
    })
    expect(validatePostalCode('', 'AE')).toEqual({
      valid: true,
      required: false,
      normalized: '',
      country: 'AE',
      reason: 'not-required',
    })
    expect(validatePostalCode('12', 'OM')).toEqual({
      valid: false,
      required: true,
      normalized: '',
      country: 'OM',
      reason: 'format',
    })
  })

  it('keeps the alphabet index guides aligned and matches every documented TypeScript result', async () => {
    const [english, arabic] = await Promise.all([readSite('guide/alphabet-index.md'), readSite('ar/guide/alphabet-index.md')])
    const anchors = (markdown: string) => [...markdown.matchAll(/^#{1,6} +(.+)$/gm)]
      .map(match => match[1]!.match(/ \{#([^}]+)\}$/)?.[1])
    expect(headingLevels(arabic)).toEqual(headingLevels(english))
    expect(anchors(english)).toEqual([undefined, 'section-order', 'initials', 'vue-example'])
    expect(anchors(arabic)).toEqual(anchors(english))

    const blocks = fencedBlocks(english, 'ts')
    expect(fencedBlocks(arabic, 'ts')).toEqual(blocks)
    expect(blocks).toHaveLength(2)
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(...await runDocumentedBlock(block, ['getInitial', 'groupByInitial'], [getInitial, groupByInitial]))
    }

    expect(results).toHaveLength(8)
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }
  })

  it('keeps the workweek guides aligned and matches their documented examples', async () => {
    const [english, arabic] = await Promise.all([readSite('guide/workweek.md'), readSite('ar/guide/workweek.md')])
    expect(headingLevels(arabic)).toEqual(headingLevels(english))
    expect(fencedBlocks(arabic, 'ts')).toEqual(fencedBlocks(english, 'ts'))
    expect(fencedBlocks(english, 'vue')).toHaveLength(1)
    expect(fencedBlocks(arabic, 'vue')).toHaveLength(1)

    expect(getWeekend('SA')).toEqual([5, 6])
    expect(getWeekend('AE')).toEqual([6, 0])
    expect(getWeekend('AE', { weekend: [5, 6, 0] })).toEqual([5, 6, 0])
    expect(getFirstDayOfWeek('SA')).toBe(0)
    expect(getFirstDayOfWeek('EG')).toBe(6)
    expect(getFirstDayOfWeek('AE')).toBe(1)
    expect(isWeekend('2026-04-10', 'SA')).toBe(true)
    expect(isWeekend('2026-04-10', 'AE')).toBe(false)

    const saudiHolidays2026 = [
      '2026-02-22',
      { start: '2026-03-19', end: '2026-03-24' },
      '2026-09-23',
    ]
    expect(isBusinessDay('2026-03-22', {
      country: 'SA',
      holidays: saudiHolidays2026,
      timeZone: 'Asia/Riyadh',
    })).toBe(false)
    expect(addBusinessDays('2026-03-18T14:00:00+03:00', 2, {
      country: 'SA',
      holidays: saudiHolidays2026,
      timeZone: 'Asia/Riyadh',
    }).toISOString()).toBe('2026-03-26T11:00:00.000Z')

    const opts = { country: 'SA', timeZone: 'Asia/Riyadh' } as const
    expect(nextBusinessDay('2026-04-09T00:00:00+03:00', opts).toISOString()).toBe('2026-04-11T21:00:00.000Z')
    expect(previousBusinessDay('2026-04-12T00:00:00+03:00', opts).toISOString()).toBe('2026-04-08T21:00:00.000Z')
    expect(businessDaysBetween('2026-04-05', '2026-04-09', opts)).toBe(4)
    expect(businessDaysBetween('2026-04-05', '2026-04-09', { ...opts, inclusive: true })).toBe(5)
  })

  it('matches every documented plate example and official letter table', async () => {
    const markdown = await readSite('guide/plates.md')
    const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(
        ...await runDocumentedBlock(
          block,
          ['normalizePlate', 'formatPlate', 'isSamePlate'],
          [normalizePlate, formatPlate, isSamePlate],
        ),
      )
    }

    expect(blocks).toHaveLength(3)
    expect(results).toHaveLength(17)
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }

    const [saTable, egTable] = tables(section(markdown, 'Official letter tables'))
    expect(saTable).toHaveLength(17)
    expect(egTable).toHaveLength(17)
    for (const [arCell, , laCell] of saTable!) {
      const ar = arCell!.replace(/`/g, '')
      const la = laCell!.replace(/`/g, '')
      expect(normalizePlate(`${ar} 1`)).toMatchObject({ ok: true, letters: ar, latinLetters: la })
      expect(normalizePlate(`${la} 1`)).toMatchObject({ ok: true, letters: ar, latinLetters: la })
    }
    for (const [arCell, , laCell] of egTable!) {
      const ar = arCell!.replace(/`/g, '')
      const la = laCell!.replace(/`/g, '')
      expect(normalizePlate(`${ar} 1`, { country: 'EG' })).toMatchObject({ ok: true, letters: ar, latinLetters: la })
      expect(normalizePlate(`${la} 1`, { country: 'EG' })).toMatchObject({ ok: true, letters: ar, latinLetters: la })
    }
  })

  it('matches every documented CSV import result and header normalization row', async () => {
    const markdown = await readSite('guide/csv-import.md')
    const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(
        ...await runDocumentedBlock(
          block,
          ['decodeCsvBytes', 'parseArabicCsv', 'matchHeaders', 'toNumber', 'useCsvImport'],
          [decodeCsvBytes, parseArabicCsv, matchHeaders, toNumber, useCsvImport],
        ),
      )
    }

    expect(blocks).toHaveLength(8)
    expect(results).toHaveLength(58)
    for (const name of ['decodeCsvBytes(', 'parseArabicCsv(', 'matchHeaders(', 'toNumber(', 'csv.']) {
      expect(results.some(result => result.expression.startsWith(name)), name).toBe(true)
    }
    // Every encoding, every delimiter and every error code has an example.
    for (const encoding of ['utf-8', 'utf-16le', 'utf-16be', 'windows-1256']) {
      expect(results.some(result => (result.expected as { encoding?: string })?.encoding === encoding), encoding).toBe(true)
    }
    const delimiters = results.map(result => result.expected).concat(results.map(result => (result.expected as { delimiter?: string })?.delimiter))
    for (const delimiter of [',', ';', '\t']) expect(delimiters, delimiter).toContain(delimiter)
    for (const code of ['empty', 'too-many-fields', 'unclosed-quote', 'invalid-quote', 'required', 'invalid']) {
      expect(results.some(result => JSON.stringify(result.expected).includes(`"code":"${code}"`)), code).toBe(true)
    }
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }

    // The normalization table: each header in the file column matches the schema name next to it.
    const [normalization] = tables(section(markdown, 'Match headers to your columns'))
    const arabic = tables(section(await readSite('ar/guide/csv-import.md'), 'مطابقة العناوين مع أعمدتك'))[0]!
    expect(normalization).toHaveLength(13)
    expect(arabic.map(row => row.slice(1))).toEqual(normalization!.map(row => row.slice(1)))
    for (const [difference, headerCell, nameCell] of normalization!) {
      const header = headerCell!.replace(/`/g, '')
      const name = nameCell!.replace(/`/g, '')
      expect(header, difference).not.toBe(name)
      expect({ difference, match: matchHeaders([header], { column: [name] }) })
        .toEqual({ difference, match: { columns: { column: 0 }, missing: [], unknown: [] } })
    }
  })

  it('documents the import form with useCsvImport in both languages', async () => {
    for (const path of ['guide/csv-import.md', 'ar/guide/csv-import.md']) {
      const vue = fencedBlocks(await readSite(path), 'vue')
      expect(vue).toHaveLength(1)
      expect(vue[0]).toContain('useCsvImport(columns, { previewRows: 5 })')
      expect(vue[0]).toContain('<form dir="rtl" lang="ar"')
      expect(vue[0]).toContain('ملف العملاء (CSV)')
    }
  })

  it('matches every documented CSV export result', async () => {
    const markdown = await readSite('guide/csv-export.md')
    const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(
        ...await runDocumentedBlock(
          block,
          ['toCsv', 'csvDelimiterFor', 'downloadCsv', 'useCsvExport', 'parseArabicCsv', 'ref'],
          [toCsv, csvDelimiterFor, downloadCsv, useCsvExport, parseArabicCsv, ref],
        ),
      )
    }

    expect(blocks).toHaveLength(9)
    expect(results).toHaveLength(33)
    for (const name of ['toCsv(', 'csvDelimiterFor(', 'downloadCsv(', 'csv.value']) {
      expect(results.some(result => result.expression.startsWith(name)), name).toBe(true)
    }
    // Every formula prefix is guarded, and the semicolon locales are documented.
    for (const prefix of ['=SUM(A1)', '+1+2', '@SUM(A1)']) {
      expect(results.some(result => JSON.stringify(result.expected).includes(`'${prefix}`)), prefix).toBe(true)
    }
    for (const locale of ['de-DE', 'fr-FR', 'ar-EG', 'ar-SA', 'fa-IR']) {
      expect(results.some(result => result.expression === `csvDelimiterFor('${locale}')` && result.expected === ';'), locale).toBe(true)
    }
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }
  })

  it('runs the punctuation examples and the original-offset edit recipe in both guides', async () => {
    for (const path of ['guide/punctuation.md', 'ar/guide/punctuation.md']) {
      const code = fencedBlocks(await readSite(path), 'ts').join('\n')
      const results = await runDocumentedBlock(code, ['localizePunctuation', 'findPunctuationIssues'], [localizePunctuation, findPunctuationIssues])
      expect(results).toHaveLength(7)
      for (const { expression, actual, expected } of results) {
        expect({ path, expression, value: actual }).toEqual({ path, expression, value: expected })
      }
    }
  })

  it('matches every documented file-name result in both languages', async () => {
    for (const path of ['guide/filenames.md', 'ar/guide/filenames.md']) {
      const markdown = await readSite(path)
      const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
      const results: BlockResult[] = []
      for (const block of blocks) {
        results.push(...await runDocumentedBlock(
          block,
          ['inspectFilename', 'sanitizeFilename', 'displayFilename'],
          [inspectFilename, sanitizeFilename, displayFilename],
        ))
      }
      expect({ path, blocks: blocks.length }).toEqual({ path, blocks: 5 })
      expect({ path, results: results.length }).toEqual({ path, results: 25 })
      for (const { expression, actual, expected } of results) {
        expect({ path, expression, value: actual }).toEqual({ path, expression, value: expected })
      }
    }
    const vue = fencedBlocks(await readSite('guide/filenames.md'), 'vue')
    expect(vue).toHaveLength(1)
    expect(vue[0]).toContain('useFileName(picked, { maxBytes: 200 })')
    expect(vue[0]).toContain('body.append(\'file\', picked.value, safeName.value)')
  })

  it('matches every documented hashtag and mention result in both languages', async () => {
    for (const path of ['guide/tags.md', 'ar/guide/tags.md']) {
      const markdown = await readSite(path)
      const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
      const results: BlockResult[] = []
      for (const block of blocks) {
        results.push(...await runDocumentedBlock(
          block,
          ['countTags', 'findTags', 'normalizeTag', 'tagSegments'],
          [countTags, findTags, normalizeTag, tagSegments],
        ))
      }
      expect({ path, blocks: blocks.length }).toEqual({ path, blocks: 7 })
      expect({ path, results: results.length }).toEqual({ path, results: 29 })
      for (const { expression, actual, expected } of results) {
        expect({ path, expression, value: actual }).toEqual({ path, expression, value: expected })
      }
    }
    for (const path of ['guide/tags.md', 'ar/guide/tags.md']) {
      const vue = fencedBlocks(await readSite(path), 'vue')
      expect(vue).toHaveLength(1)
      expect(vue[0]).toContain('useTags(draft, { maxLength: 30 })')
      expect(vue[0]).toContain('<a v-if="segment.type === \'tag\'"')
      expect(vue[0]).toContain('v-for="[key, count] in keys"')
      expect(vue[0]).not.toContain('v-html')
    }
  })

  it('documents the export button with useCsvExport in both languages', async () => {
    for (const path of ['guide/csv-export.md', 'ar/guide/csv-export.md']) {
      const vue = fencedBlocks(await readSite(path), 'vue')
      expect(vue).toHaveLength(1)
      expect(vue[0]).toContain('useCsvExport(rows, {')
      expect(vue[0]).toContain('تصدير CSV')
      expect(vue[0]).toContain('<section dir="rtl" lang="ar"')
    }
  })

  it('matches every documented diffText and diffStats result and keeps the text-diff guides aligned', async () => {
    const [english, arabic] = await Promise.all([readSite('guide/text-diff.md'), readSite('ar/guide/text-diff.md')])
    expect(headingLevels(arabic)).toEqual(headingLevels(english))
    expect(fencedBlocks(arabic)).toEqual(fencedBlocks(english))

    const blocks = fencedBlocks(english, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(...await runDocumentedBlock(block, ['diffText', 'diffStats'], [diffText, diffStats]))
    }
    expect(blocks).toHaveLength(4)
    expect(results).toHaveLength(22)
    expect(results.filter(result => result.expression.startsWith('diffText(')).length).toBeGreaterThanOrEqual(19)
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }
  })

  it('matches every documented splitter result and keeps the splitter guides aligned', async () => {
    const [english, arabic] = await Promise.all([readSite('guide/splitter.md'), readSite('ar/guide/splitter.md')])
    expect(headingLevels(arabic)).toEqual(headingLevels(english))
    expect(fencedBlocks(arabic)).toEqual(fencedBlocks(english))

    const blocks = fencedBlocks(english, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(...await runDocumentedBlock(
        block,
        ['splitSize', 'splitKeyboard', 'snapSize', 'separatorAria'],
        [splitSize, splitKeyboard, snapSize, separatorAria],
      ))
    }
    expect(blocks).toHaveLength(1)
    expect(results).toHaveLength(17)
    expect(results.filter(result => result.expression.startsWith('splitSize('))).toHaveLength(6)
    expect(results.filter(result => result.expression.startsWith('splitKeyboard('))).toHaveLength(8)
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }
  })

  it('matches every documented table column result and keeps the column guides aligned', async () => {
    const [english, arabic] = await Promise.all([readSite('guide/table-columns.md'), readSite('ar/guide/table-columns.md')])
    expect(headingLevels(arabic)).toEqual(headingLevels(english))
    expect(fencedBlocks(arabic)).toEqual(fencedBlocks(english))

    const blocks = fencedBlocks(english, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(...await runDocumentedBlock(
        block,
        ['pinOffsets', 'resizeColumn', 'resizeKeyboard', 'fitColumns'],
        [pinOffsets, resizeColumn, resizeKeyboard, fitColumns],
      ))
    }
    expect(blocks).toHaveLength(2)
    expect(results).toHaveLength(16)
    for (const name of ['pinOffsets(', 'resizeColumn(', 'resizeKeyboard(', 'fitColumns(']) {
      expect(results.filter(result => result.expression.startsWith(name)).length, name).toBeGreaterThanOrEqual(2)
    }
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }

    // Both component examples render against the real exports on the server.
    const composables = fencedBlocks(english, 'vue')
    expect(composables).toHaveLength(2)
    expect(composables[0]).toContain('useTableColumns({')
    expect(composables[0]).toContain('v-bind="handleProps(i)"')
    expect(composables[1]).toContain('<ColumnResizer v-model="widths[i]"')
    for (const path of ['guide/table-columns.md', 'ar/guide/table-columns.md']) {
      expect(fencedBlocks(await readSite(path), 'vue')).toEqual(composables)
    }
  })

  it('matches every documented calendar grid result, table row and the date picker template', async () => {
    const [english, arabic] = await Promise.all([readSite('guide/calendar-grid.md'), readSite('ar/guide/calendar-grid.md')])
    expect(headingLevels(arabic)).toEqual(headingLevels(english))
    expect(fencedBlocks(arabic)).toEqual(fencedBlocks(english))

    const blocks = fencedBlocks(english, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(...await runDocumentedBlock(block, ['buildMonthGrid', 'moveFocus', 'fromHijri'], [buildMonthGrid, moveFocus, fromHijri]))
    }
    expect(blocks).toHaveLength(9)
    expect(results).toHaveLength(53)
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }

    // The country table is the workweek module's, and the grid follows it.
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    const countries = tables(section(english, 'Week start and weekend'))[0]!
    expect(countries.map(row => row[0])).toEqual(['`SA`', '`AE`', '`EG`', '`MA`', '`US`'])
    for (const [code, first, weekend] of countries) {
      const country = code!.replace(/`/g, '')
      expect({ country, first }).toEqual({ country, first: dayNames[getFirstDayOfWeek(country)] })
      expect({ country, weekend: weekend!.split(', ').sort() }).toEqual({ country, weekend: getWeekend(country).map(day => dayNames[day]).sort() })
      const grid = buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', country }).flat()
      expect(dayNames[grid[0]!.date.getDay()]).toBe(first)
      expect([...new Set(grid.filter(cell => cell.isWeekend).map(cell => dayNames[cell.date.getDay()]))].sort()).toEqual(weekend!.split(', ').sort())
    }

    // The key table lists every key, and only Left and Right differ between the directions.
    const keys = tables(section(english, 'Moving focus with the keyboard'))[0]!
    expect(keys.map(row => row[0])).toEqual([
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', 'Shift+PageUp', 'Shift+PageDown',
    ].map(key => `\`${key}\``))
    const from = new Date(2025, 2, 12)
    for (const [name, ltr, rtl] of keys) {
      const key = name!.replace(/`/g, '')
      const move = (dir: 'ltr' | 'rtl'): number => moveFocus(from, key, { dir, calendar: 'gregory', country: 'SA' })!.getTime()
      expect({ key, same: ltr === rtl }).toEqual({ key, same: move('ltr') === move('rtl') })
      expect({ key, same: ltr === rtl }).toEqual({ key, same: !/^Arrow(Left|Right)$/.test(key) })
    }
    expect(moveFocus(from, 'ArrowLeft', { dir: 'rtl', calendar: 'gregory' })).toEqual(moveFocus(from, 'ArrowRight', { dir: 'ltr', calendar: 'gregory' }))

    // The date picker template renders against the composable it documents, on the server.
    const sfc = fencedBlocks(english, 'vue')
    expect(sfc).toHaveLength(1)
    expect(sfc[0]).toContain("useCalendarGrid({\n  calendar: 'hijri',\n  locale: 'ar-SA',\n  modelValue: date,\n})")
    const template = /<template>\n([\s\S]*)<\/template>/.exec(sfc[0]!)![1]!
    let grid!: ReturnType<typeof useCalendarGrid>
    const app = createSSRApp({
      setup() {
        grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', today: '2025-03-10', modelValue: ref<Date | null>(null) })
        return grid
      },
      render: compile(template),
    })
    const html = await renderToString(app)
    expect(html).toContain('<table role="grid" dir="rtl" lang="ar-SA" aria-label="رمضان ١٤٤٦ هـ">')
    expect(html).toContain('<p aria-live="polite">رمضان ١٤٤٦ هـ</p>')
    expect([...html.matchAll(/<th scope="col" abbr="[^"]+">([^<]+)<\/th>/g)].map(match => match[1]).join(' ')).toBe('ح ن ث ر خ ج س')
    expect(html.match(/<td /g)).toHaveLength(35)
    expect(html.match(/tabindex="0"/g)).toHaveLength(1)
    expect(html).toMatch(/<td tabindex="0" data-date="2025-03-10" aria-label="الاثنين، ١٠ رمضان ١٤٤٦ هـ" aria-selected="false" aria-current="date" class="today">\s*10\s*<\/td>/)
    // The prose quotes the same strings.
    for (const quoted of ['رمضان ١٤٤٦ هـ', 'ح ن ث ر خ ج س', 'الاثنين، ١٠ رمضان ١٤٤٦ هـ']) {
      expect(english).toContain(`\`${quoted}\``)
      expect(arabic).toContain(`\`${quoted}\``)
    }

    // Every attribute in the accessibility table is one the composable returns.
    const attributes = tables(section(english, 'Accessibility'))[0]!
    const cell = grid.weeks.value[0]![0]!
    for (const [names, element] of attributes) {
      const owner: object = element === '`<table>`' ? grid.gridAttrs.value : cell.attrs
      for (const name of names!.replace(/`/g, '').split(', ')) expect(Object.keys(owner), `${name} on ${element}`).toContain(name)
    }
    expect(attributes.flatMap(row => row[1] === '`<td>`' ? row[0]!.replace(/`/g, '').split(', ') : []).sort()).toEqual(Object.keys(cell.attrs).sort())
    expect(attributes.flatMap(row => row[1] === '`<table>`' ? row[0]!.replace(/`/g, '').split(', ') : []).sort()).toEqual(Object.keys(grid.gridAttrs.value).sort())
  })

  it('matches every documented time-input result in both languages', async () => {
    for (const path of ['guide/time-input.md', 'ar/guide/time-input.md']) {
      const markdown = await readSite(path)
      const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
      const results: BlockResult[] = []
      for (const block of blocks) {
        results.push(...await runDocumentedBlock(
          block,
          ['parseTimeInput', 'formatTimeOfDay', 'stepTime'],
          [parseTimeInput, formatTimeOfDay, stepTime],
        ))
      }
      expect({ path, blocks: blocks.length }).toEqual({ path, blocks: 5 })
      expect({ path, results: results.length }).toEqual({ path, results: 25 })
      for (const { expression, actual, expected } of results) {
        expect({ path, expression, value: actual }).toEqual({ path, expression, value: expected })
      }
      const vue = fencedBlocks(markdown, 'vue')
      expect(vue).toHaveLength(1)
      expect(vue[0]).toContain('useTimeInput(text, {')
      expect(vue[0]).toContain('v-bind="inputAttrs" autocomplete="off" @blur="onBlur" @keydown="onKeydown"')
    }
  })

  it('matches every documented units result in both languages', async () => {
    for (const path of ['guide/units.md', 'ar/guide/units.md']) {
      const markdown = await readSite(path)
      const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
      const results: BlockResult[] = []
      for (const block of blocks) {
        results.push(...await runDocumentedBlock(
          block,
          ['parseQuantity', 'convertQuantity', 'formatQuantity', 'UNIT_DIMENSIONS'],
          [parseQuantity, convertQuantity, formatQuantity, UNIT_DIMENSIONS],
        ))
      }
      expect({ path, blocks: blocks.length }).toEqual({ path, blocks: 14 })
      expect({ path, results: results.length }).toEqual({ path, results: 73 })
      for (const { expression, actual, expected } of results) {
        expect({ path, expression, value: actual }).toEqual({ path, expression, value: expected })
      }
    }
    const vue = fencedBlocks(await readSite('guide/units.md'), 'vue')
    expect(vue).toHaveLength(1)
    expect(vue[0]).toContain('useQuantity(text, { to: \'mi\', locale: \'ar-EG\' })')
    expect(vue[0]).toContain('<form dir="rtl" lang="ar">')
  })

  it('reads every spelling the units guides list, in both languages', async () => {
    const units = Object.keys(UNIT_DIMENSIONS) as (keyof typeof UNIT_DIMENSIONS)[]
    for (const path of ['guide/units.md', 'ar/guide/units.md']) {
      // The fourth section is the spellings section; its first table lists the alias table.
      const rows = tables((await readSite(path)).split('\n## ')[3]!)[0]!
      expect({ path, rows: rows.length }).toEqual({ path, rows: 23 })
      let spellings = 0
      for (const [cell, list] of rows) {
        const unit = units.find(id => cell === `\`${id}\``)
        expect({ path, cell, known: unit !== undefined }).toEqual({ path, cell, known: true })
        for (const spelling of list!.split(', ').map(item => item.replace(/`/g, ''))) {
          spellings++
          expect({ path, spelling, result: parseQuantity(`5 ${spelling}`, { dimension: UNIT_DIMENSIONS[unit!] }) })
            .toEqual({ path, spelling, result: { ok: true, value: 5, unit, dimension: UNIT_DIMENSIONS[unit!] } })
        }
      }
      expect({ path, spellings }).toEqual({ path, spellings: 114 })
    }
  })

  it('matches every documented snippet result in both languages', async () => {
    for (const path of ['guide/snippet.md', 'ar/guide/snippet.md']) {
      const markdown = await readSite(path)
      const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
      const results: BlockResult[] = []
      for (const block of blocks) {
        results.push(...await runDocumentedBlock(block, ['buildSnippet', 'segmentsToHtml'], [buildSnippet, segmentsToHtml]))
      }
      expect({ path, blocks: blocks.length }).toEqual({ path, blocks: 8 })
      expect({ path, results: results.length }).toEqual({ path, results: 40 })
      for (const { expression, actual, expected } of results) {
        expect({ path, expression, value: actual }).toEqual({ path, expression, value: expected })
      }
    }
  })

  it('renders the documented HighlightText and useSnippet templates on the server', async () => {
    const body = 'في يوم من الأيام ذهب مُحَمَّدٌ إلى المدرسة صباحًا مع صديقه أحمد ثم عاد مُحَمَّدٌ إلى البيت بعد الظهر وزار مُحَمَّدٌ جدّه في المساء'
    const dots = '\u200F…\u200F'
    const [list, own] = fencedBlocks(await readSite('guide/snippet.md'), 'vue')
    expect(fencedBlocks(await readSite('guide/snippet.md'), 'vue')).toHaveLength(2)
    const templateOf = (sfc: string): string => /<template>\n([\s\S]*)<\/template>/.exec(sfc)![1]!
    const clean = (html: string): string => html.replace(/<!--\[-->|<!--\]-->|<!---->/g, '')

    expect(list).toContain('import { HighlightText, matchesSearch } from \'vue-rtl-kit\'')
    const listHtml = clean(await renderToString(createSSRApp({
      components: { HighlightText },
      setup: () => ({
        props: { articles: [{ id: 1, title: 'القصة', body }, { id: 2, title: 'أخرى', body: 'نص لا يطابق' }] },
        query: ref('محمد'),
        matchesSearch,
      }),
      render: compile(templateOf(list!)),
    })))
    // Only the matching article is listed, with its three hits marked.
    expect(listHtml.slice(0, listHtml.indexOf('<ul'))).toMatch(/^<input [^>]*type="search"[^>]*>$/)
    expect(listHtml.slice(listHtml.indexOf('<ul'))).toBe(
      `<ul dir="rtl"><li><h3>القصة</h3><p dir="rtl">في يوم من الأيام ذهب <mark class="hit">مُحَمَّدٌ</mark> إلى المدرسة صباحًا مع صديقه أحمد ثم عاد <mark class="hit">مُحَمَّدٌ</mark> إلى البيت بعد الظهر وزار <mark class="hit">مُحَمَّدٌ</mark> جدّه في المساء</p></li></ul>`,
    )

    expect(own).toContain('const snippet = useSnippet(() => props.body, query, { radius: 40, maxMatches: 2 })')
    const ownHtml = clean(await renderToString(createSSRApp({
      setup: () => ({ snippet: useSnippet(body, 'محمد', { radius: 12, maxMatches: 2 }) }),
      render: compile(templateOf(own!)),
    })))
    expect(ownHtml).toBe(
      `<p dir="rtl">${dots}الأيام ذهب <mark>مُحَمَّدٌ</mark> إلى المدرسة ${dots} أحمد ثم عاد <mark>مُحَمَّدٌ</mark> إلى البيت بعد${dots}</p><small>+1</small>`,
    )
  })

  it('matches every documented harakat example in both languages', async () => {
    for (const path of ['guide/harakat.md', 'ar/guide/harakat.md']) {
      const markdown = await readSite(path)
      const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
      const results: BlockResult[] = []
      for (const block of blocks) {
        results.push(...await runDocumentedBlock(
          block,
          ['hasHarakat', 'stripHarakat', 'inspectHarakat', 'normalizeHarakat'],
          [hasHarakat, stripHarakat, inspectHarakat, normalizeHarakat],
        ))
      }
      expect({ path, blocks: blocks.length }).toEqual({ path, blocks: 2 })
      expect({ path, results: results.length }).toEqual({ path, results: 10 })
      for (const { expression, actual, expected } of results) {
        expect({ path, expression, value: actual }).toEqual({ path, expression, value: expected })
      }
    }
  })

  it('matches every documented parseArabicName, formatArabicName and nameSortKey result', async () => {
    for (const path of ['guide/personname.md', 'ar/guide/personname.md']) {
      const blocks = fencedBlocks(await readSite(path), 'ts').filter(block => block.includes('// →'))
      const results: BlockResult[] = []
      for (const block of blocks) {
        results.push(...await runDocumentedBlock(
          block,
          ['parseArabicName', 'formatArabicName', 'nameSortKey'],
          [parseArabicName, formatArabicName, nameSortKey],
        ))
      }
      expect(blocks.length, path).toBe(7)
      expect(results.length, path).toBe(37)
      for (const { expression, actual, expected } of results) {
        expect({ path, expression, value: actual }).toEqual({ path, expression, value: expected })
      }
    }
  })

  it('matches every documented shouldMirrorIcon, iconMirrorStyle and iconMirrorClass result', async () => {
    const markdown = await readSite('guide/rtlicon.md')
    const blocks = fencedBlocks(markdown, 'ts').filter(block => block.includes('// →'))
    const results: BlockResult[] = []
    for (const block of blocks) {
      results.push(
        ...await runDocumentedBlock(
          block,
          ['shouldMirrorIcon', 'iconMirrorStyle', 'iconMirrorClass', 'UnknownIconError'],
          [shouldMirrorIcon, iconMirrorStyle, iconMirrorClass, UnknownIconError],
        ),
      )
    }

    expect(blocks).toHaveLength(2)
    expect(results).toHaveLength(21)
    for (const name of ['shouldMirrorIcon(', 'iconMirrorStyle(', 'iconMirrorClass(']) {
      expect(results.some(result => result.expression.includes(name)), name).toBe(true)
    }
    // The strict-mode loop reports the one icon that has no rule.
    expect(results.filter(result => result.expression === 'missing')).toHaveLength(1)
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }
  })

  it('renders the documented RtlIcon markup in an RTL scope and without a flip in LTR', async () => {
    const markdown = await readSite('guide/rtlicon.md')
    const [example] = fencedBlocks(markdown, 'vue')
    const template = /<template>\n([\s\S]*)<\/template>/.exec(example!)![1]!
    const documented = /renders `(<span [^`]+>)` around the slot/.exec(markdown)![1]!
    const render = async (dir: 'rtl' | 'ltr') => {
      const app = createSSRApp({ components: { RtlIcon }, render: compile(template) })
      app.use(createRtl({ locales: ['en', 'ar'], defaultLocale: dir === 'rtl' ? 'ar' : 'en' }))
      return await renderToString(app)
    }
    expect(documented).toBe('<span aria-hidden="true" style="display:inline-flex;transform:scaleX(-1);">')
    expect(await render('rtl')).toContain(`<button type="button">${documented}<svg `)
    expect(await render('ltr')).toContain('<button type="button"><span aria-hidden="true" style="display:inline-flex;"><svg ')
  })
})
