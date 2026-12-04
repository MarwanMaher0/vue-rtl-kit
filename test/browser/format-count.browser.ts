import { afterEach, describe, expect, it } from 'vitest'
import { formatCount } from '../../src'
import type { PluralForms } from '../../src'
import { FSI, PDI } from '../../src/bidi'
import { attachHost, removeHosts } from './hosts'

const FILES: PluralForms = {
  zero: 'لا ملفات',
  one: 'ملف واحد',
  two: 'ملفان',
  few: '{n} ملفات',
  many: '{n} ملفًا',
  other: '{n} ملف',
}

function rectOf(textNode: Text, start: number, end: number): DOMRect {
  const range = document.createRange()
  range.setStart(textNode, start)
  range.setEnd(textNode, end)
  return range.getBoundingClientRect()
}

describe('formatCount inside a dir="rtl" sentence in real Chromium', () => {
  afterEach(removeHosts)

  it('keeps the isolated number between its neighbours instead of moving it to a sentence edge', () => {
    const host = attachHost(document.createElement('div'))
    const p = document.createElement('p')
    p.setAttribute('dir', 'rtl')
    p.setAttribute('lang', 'ar')
    p.style.cssText = 'margin: 0; padding: 8px; width: 420px; font-size: 20px; line-height: 1.8;'

    const count = formatCount(11, FILES, { locale: 'ar-EG' })
    expect(count).toBe(`${FSI}١١${PDI} ملفًا`)

    const sentence = `تمت إضافة ${count} إلى السلة`
    p.textContent = sentence
    host.appendChild(p)

    const textNode = p.firstChild as Text
    expect(p.textContent).toBe(sentence)
    expect(window.getComputedStyle(p).direction).toBe('rtl')

    const numberAt = sentence.indexOf('١١')
    const nounAt = sentence.indexOf('ملفًا')
    const beforeAt = sentence.indexOf('إضافة')
    expect(numberAt).toBeGreaterThan(-1)
    expect(nounAt).toBeGreaterThan(numberAt)
    expect(beforeAt).toBeGreaterThan(-1)

    const numberRect = rectOf(textNode, numberAt, numberAt + '١١'.length)
    const nounRect = rectOf(textNode, nounAt, nounAt + 'ملفًا'.length)
    const beforeRect = rectOf(textNode, beforeAt, beforeAt + 'إضافة'.length)
    const paragraphRect = p.getBoundingClientRect()

    expect(numberRect.width).toBeGreaterThan(0)
    expect(numberRect.height).toBeGreaterThan(0)
    expect(numberRect.left).toBeGreaterThanOrEqual(paragraphRect.left - 1.5)
    expect(numberRect.right).toBeLessThanOrEqual(paragraphRect.right + 1.5)

    // Logical order runs right to left: "إضافة" (before the number) is to the
    // right of the number, and "ملفًا" (after it) is to the left. A number
    // that escaped its isolate and jumped to an edge would fail both checks.
    const epsilon = 2
    expect(numberRect.right).toBeLessThanOrEqual(beforeRect.left + epsilon)
    expect(numberRect.left).toBeGreaterThanOrEqual(nounRect.right - epsilon)
  })

  it('renders the Western-digit variant in the same place', () => {
    const host = attachHost(document.createElement('div'))
    const p = document.createElement('p')
    p.setAttribute('dir', 'rtl')
    p.setAttribute('lang', 'ar')
    p.style.cssText = 'margin: 0; padding: 8px; width: 420px; font-size: 20px;'
    const sentence = `لديك ${formatCount(3, FILES, { locale: 'ar-EG', numberingSystem: 'latn' })} في السلة`
    p.textContent = sentence
    host.appendChild(p)

    const textNode = p.firstChild as Text
    const numberAt = sentence.indexOf('3')
    const nounAt = sentence.indexOf('ملفات')
    const numberRect = rectOf(textNode, numberAt, numberAt + 1)
    const nounRect = rectOf(textNode, nounAt, nounAt + 'ملفات'.length)
    expect(numberRect.width).toBeGreaterThan(0)
    expect(numberRect.left).toBeGreaterThanOrEqual(nounRect.right - 2)
  })
})
