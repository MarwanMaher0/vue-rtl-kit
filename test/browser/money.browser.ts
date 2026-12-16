import { afterEach, expect, it } from 'vitest'
import { formatMoney, parseMoney } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

/** Render text in `<p dir="ltr">Total: <span dir="rtl">…</span> due</p>` and measure its pieces. */
function mountRtl(text: string) {
  const p = attachHost(document.createElement('p'))
  p.dir = 'ltr'
  p.style.cssText = 'width: 900px; font: 24px sans-serif; white-space: nowrap;'
  p.append('Total: ')
  const span = document.createElement('span')
  span.dir = 'rtl'
  span.lang = 'ar'
  span.textContent = text
  p.append(span, ' due')
  const node = span.firstChild as Text

  function rect(piece: string) {
    const i = text.indexOf(piece)
    expect(i, piece).toBeGreaterThanOrEqual(0)
    const range = document.createRange()
    range.setStart(node, i)
    range.setEnd(node, i + piece.length)
    const box = range.getBoundingClientRect()
    expect(box.width, piece).toBeGreaterThan(0)
    return box
  }
  function outside(piece: string) {
    const range = document.createRange()
    const textNode = [...p.childNodes].find(child => child.nodeType === 3 && child.textContent!.includes(piece))!
    range.setStart(textNode, textNode.textContent!.indexOf(piece))
    range.setEnd(textNode, textNode.textContent!.indexOf(piece) + piece.length)
    return range.getBoundingClientRect()
  }
  return { span, rect, outside }
}

it('keeps a negative amount, its minus sign and the Arabic symbol in order inside a dir=rtl span', () => {
  const text = formatMoney(-1234.5, 'SAR', { locale: 'ar-SA', numerals: 'arab' })
  const { span, rect, outside } = mountRtl(text)
  expect(getComputedStyle(span).direction).toBe('rtl')
  // RTL reading order: minus, then the amount, then the symbol to its left.
  expect(rect('-').left).toBeGreaterThanOrEqual(rect('١٬٢٣٤٫٥٠').right - 1)
  expect(rect('ر.س').right).toBeLessThanOrEqual(rect('١٬٢٣٤٫٥٠').left + 1)
  // The span stays one unit inside the English sentence.
  const box = span.getBoundingClientRect()
  expect(outside('Total').right).toBeLessThanOrEqual(box.left + 1)
  expect(outside('due').left).toBeGreaterThanOrEqual(box.right - 1)
  expect(parseMoney(span.textContent!)).toEqual({ amount: -1234.5, currency: 'SAR', minor: -123450n, ambiguous: false })
})

it('keeps a Latin ISO code and three minor digits to the left of the amount in RTL', () => {
  const text = formatMoney(1234.5, 'KWD', { locale: 'ar', style: 'code', numerals: 'arab' })
  expect(text).toContain('١٬٢٣٤٫٥٠٠')
  const { span, rect } = mountRtl(text)
  expect(rect('KWD').right).toBeLessThanOrEqual(rect('١٬٢٣٤٫٥٠٠').left + 1)
  expect(parseMoney(span.textContent!, { currency: 'KWD' })!.minor).toBe(1234500n)
})

it('reads words right to left: units, conjunction, subunits', () => {
  const text = formatMoney(1012.5, 'SAR', { style: 'words', numerals: 'arab' })
  expect(text).toBe('١٬٠١٢ ريالًا و٥٠ هللةً')
  const { span, rect } = mountRtl(text)
  expect(rect('١٬٠١٢').left).toBeGreaterThanOrEqual(rect('ريال').right - 1)
  expect(rect('ريال').left).toBeGreaterThan(rect('٥٠').right - 1)
  expect(rect('٥٠').left).toBeGreaterThanOrEqual(rect('هللة').right - 1)
  expect(parseMoney(span.textContent!)).toMatchObject({ amount: 1012.5, currency: 'SAR', ambiguous: false })
})
