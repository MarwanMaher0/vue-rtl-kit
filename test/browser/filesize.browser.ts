/**
 * Real-Chromium proof for formatFileSize: an Arabic upload list rendered
 * inside an RTL card reads right to left with its unit names and digits
 * intact, the number sits to the right of the unit word, and a Latin IEC
 * name (MiB) keeps its left-to-right order inside the Arabic line.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { formatFileSize } from '../../src'
import type { FormatFileSizeOptions } from '../../src'
import { resetFileSizeCache } from '../../src/filesize'
import { attachHost, removeHosts } from './hosts'

const EPSILON = 0.75

interface UploadRow {
  li: HTMLElement
  name: HTMLElement
  size: HTMLElement
}

interface UploadList {
  card: HTMLElement
  heading: HTMLElement
  rows: UploadRow[]
}

/** An upload list as an Arabic page lays it out: a heading, then file rows. */
function createRtlUploadList(files: { name: string, size: string }[]): UploadList {
  const card = document.createElement('article')
  card.setAttribute('dir', 'rtl')
  card.setAttribute('lang', 'ar')
  card.style.cssText = 'width: 420px; padding: 16px; border: 1px solid #ccc; font-size: 20px; line-height: 1.6;'
  const heading = document.createElement('h3')
  heading.style.cssText = 'margin: 0 0 8px; font-size: 20px;'
  heading.textContent = 'الملفات المرفوعة'
  const list = document.createElement('ul')
  list.style.cssText = 'margin: 0; padding: 0; list-style: none;'
  const rows = files.map((file) => {
    const li = document.createElement('li')
    li.style.cssText = 'display: flex; justify-content: space-between; gap: 12px; white-space: pre;'
    const name = document.createElement('span')
    name.className = 'name'
    name.textContent = file.name
    const size = document.createElement('span')
    size.className = 'size'
    size.textContent = file.size
    li.append(name, size)
    list.append(li)
    return { li, name, size }
  })
  card.append(heading, list)
  attachHost(card)
  return { card, heading, rows }
}

/** The box of the characters from `start` to `end` in the element's text node. */
function rectOf(element: Element, start: number, end: number): DOMRect {
  const range = document.createRange()
  range.setStart(element.firstChild!, start)
  range.setEnd(element.firstChild!, end)
  return range.getBoundingClientRect()
}

/** The box of every space-separated word, in logical order. */
function wordRects(element: Element): { word: string, rect: DOMRect }[] {
  const text = element.textContent!
  return [...text.matchAll(/\S+/g)].map(match => ({
    word: match[0],
    rect: rectOf(element, match.index!, match.index! + match[0].length),
  }))
}

afterEach(() => {
  removeHosts()
  resetFileSizeCache()
})

describe('formatFileSize in real Chromium', () => {
  it('renders an Arabic upload list right to left inside an RTL card', () => {
    const ar: FormatFileSizeOptions = { locale: 'ar-EG', numberingSystem: 'arab' }
    const files = [
      { name: 'تقرير-٢٠٢٤.pdf', bytes: 1_500_000 },
      { name: 'صورة.png', bytes: 240_000 },
      { name: 'نسخة-احتياطية.zip', bytes: 3_000_000_000 },
      { name: 'أرشيف.tar', bytes: 512 },
    ]
    const sizes = files.map(file => formatFileSize(file.bytes, ar))
    expect(sizes).toEqual(['١٫٥ ميغابايت', '٢٤٠ كيلوبايت', '٣ غيغابايت', '٥١٢ بايت'])

    const { card, heading, rows } = createRtlUploadList(files.map((file, at) => ({ name: file.name, size: sizes[at]! })))
    expect(getComputedStyle(rows[0]!.size).direction).toBe('rtl')

    const cardBox = card.getBoundingClientRect()
    const headingBox = rectOf(heading, 0, heading.textContent!.length)
    rows.forEach((row, at) => {
      expect(row.size.textContent).toBe(sizes[at])
      const words = wordRects(row.size)
      // The number is the first word and sits rightmost; the unit word is to its left.
      expect(words.length).toBe(2)
      for (const { rect } of words) expect(rect.width).toBeGreaterThan(0)
      expect(words[1]!.rect.right).toBeLessThanOrEqual(words[0]!.rect.left + EPSILON)

      // The digits of the number read left to right inside the RTL line.
      const number = words[0]!.word
      const start = row.size.textContent!.indexOf(number)
      const characters = Array.from(number, (_char, index) => rectOf(row.size, start + index, start + index + 1))
      for (let index = 1; index < characters.length; index++) {
        expect(characters[index]!.left).toBeGreaterThanOrEqual(characters[index - 1]!.right - EPSILON)
      }

      // The number is flush with the right edge of its own RTL column.
      const sizeBox = row.size.getBoundingClientRect()
      expect(Math.abs(words[0]!.rect.right - sizeBox.right)).toBeLessThanOrEqual(EPSILON)
      // The size column sits to the left of the name column in the RTL row.
      const nameBox = row.name.getBoundingClientRect()
      expect(sizeBox.right).toBeLessThanOrEqual(nameBox.left + EPSILON)
      // The Arabic file name reads from the right edge of the card, under the heading.
      const nameWords = wordRects(row.name)
      expect(Math.abs(nameWords[0]!.rect.right - headingBox.right)).toBeLessThanOrEqual(EPSILON)
      expect(nameWords[0]!.rect.right).toBeLessThanOrEqual(cardBox.right)
      expect(sizeBox.left).toBeGreaterThanOrEqual(cardBox.left)
    })
  })

  it('keeps a Latin IEC name left to right inside the Arabic RTL line', () => {
    const size = formatFileSize(1_572_864, { locale: 'ar-EG', numberingSystem: 'arab', standard: 'iec' })
    expect(size).toBe('١٫٥ \u2066MiB\u2069')

    const { card, rows } = createRtlUploadList([{ name: 'نسخة-احتياطية.zip', size }])
    const value = rows[0]!.size
    expect(getComputedStyle(value).direction).toBe('rtl')
    expect(value.textContent).toBe('١٫٥ \u2066MiB\u2069')

    // M, i and B read left to right even though the line is RTL.
    const start = value.textContent!.indexOf('MiB')
    const characters = Array.from('MiB', (_char, index) => rectOf(value, start + index, start + index + 1))
    for (const rect of characters) expect(rect.width).toBeGreaterThan(0)
    for (let index = 1; index < characters.length; index++) {
      expect(characters[index]!.left).toBeGreaterThanOrEqual(characters[index - 1]!.right - EPSILON)
    }

    // The isolated unit sits to the left of the Arabic-Indic number.
    const number = rectOf(value, 0, '١٫٥'.length)
    const unit = rectOf(value, start, start + 'MiB'.length)
    expect(number.width).toBeGreaterThan(0)
    expect(unit.right).toBeLessThanOrEqual(number.left + EPSILON)

    // The number is flush with the right edge of its own RTL column, and the
    // size column sits to the left of the name column in the RTL row.
    const sizeBox = value.getBoundingClientRect()
    const nameBox = rows[0]!.name.getBoundingClientRect()
    expect(Math.abs(number.right - sizeBox.right)).toBeLessThanOrEqual(EPSILON)
    expect(sizeBox.right).toBeLessThanOrEqual(nameBox.left + EPSILON)
    const cardBox = card.getBoundingClientRect()
    expect(unit.left).toBeGreaterThanOrEqual(cardBox.left)
    expect(nameBox.right).toBeLessThanOrEqual(cardBox.right)
  })

  it('returns the strings Intl.NumberFormat returns for every locale and unit', () => {
    const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte', 'petabyte'] as const
    for (const locale of ['ar', 'ar-EG', 'ar-SA', 'fa', 'he', 'en']) {
      for (const numberingSystem of ['latn', 'arab']) {
        for (const unitDisplay of ['long', 'short', 'narrow'] as const) {
          for (const [at, unit] of units.entries()) {
            const reference = new Intl.NumberFormat(`${locale}-u-nu-${numberingSystem}`, {
              style: 'unit',
              unit,
              unitDisplay,
              maximumFractionDigits: at === 0 ? 0 : 1,
            })
            for (const count of [1, 2, 3, 11, 100]) {
              expect(formatFileSize(count * 1000 ** at, { locale, numberingSystem, unitDisplay })).toBe(reference.format(count))
            }
            expect(formatFileSize(1.5 * 1000 ** at, { locale, numberingSystem, unitDisplay })).toBe(reference.format(1.5))
          }
        }
      }
    }
    expect(formatFileSize(1_500_000, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe('١٫٥ ميغابايت')
    expect(formatFileSize(1000, { locale: 'ar', numberingSystem: 'latn' })).toBe('1 كيلوبايت')
  })
})