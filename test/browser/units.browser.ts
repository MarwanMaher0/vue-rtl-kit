import { mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { formatQuantity, stripBidiControls, UNIT_DIMENSIONS, useQuantity } from '../../src'
import type { UnitId } from '../../src'
import { attachHost, removeHosts } from './hosts'

const BIDI_CONTROL = /[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/u
const UNITS = Object.keys(UNIT_DIMENSIONS) as UnitId[]

afterEach(() => {
  removeHosts()
})

interface Glyph {
  char: string
  left: number
  right: number
}

/** The visible characters of `root` with their Range rects, sorted from the left edge to the right edge. */
function glyphs(root: Element): Glyph[] {
  const chars: Glyph[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    let offset = 0
    for (const char of node.data) {
      if (!BIDI_CONTROL.test(char)) {
        const range = document.createRange()
        range.setStart(node, offset)
        range.setEnd(node, offset + char.length)
        const rect = range.getBoundingClientRect()
        chars.push({ char, left: rect.left, right: rect.right })
      }
      offset += char.length
    }
  }
  return chars.sort((a, b) => (a.left + a.right) - (b.left + b.right))
}

function visualText(root: Element): string {
  return glyphs(root).map(glyph => glyph.char).join('')
}

/**
 * An Arabic sentence in a `dir="rtl"` paragraph: `before`, one span per
 * entry of `parts`, each followed by Arabic text.
 */
function paragraph(parts: Record<string, string>): HTMLParagraphElement {
  const p = document.createElement('p')
  p.dir = 'rtl'
  p.lang = 'ar'
  p.style.cssText = 'font: 20px sans-serif; inline-size: 60em; white-space: nowrap'
  p.append('المسافة ')
  for (const [name, text] of Object.entries(parts)) {
    const span = document.createElement('span')
    span.className = name
    span.textContent = text
    p.append(span, ' تقريبًا ثم ')
  }
  return attachHost(p)
}

it('keeps 5 left of km inside an RTL paragraph', () => {
  const p = paragraph({ raw: '5 km', safe: formatQuantity(5, 'km') })
  expect(getComputedStyle(p).direction).toBe('rtl')

  // Unprotected, the digit follows the Arabic word before it and the unit
  // is pushed to the other side: the reader sees `km 5`.
  const raw = glyphs(p.querySelector('.raw')!)
  expect(raw.map(glyph => glyph.char).join('')).toBe('km 5')
  expect(raw.find(glyph => glyph.char === '5')!.left).toBeGreaterThan(raw.find(glyph => glyph.char === 'm')!.right - 0.5)

  // Through formatQuantity the quantity is isolated and reads `5 km`.
  const safe = glyphs(p.querySelector('.safe')!)
  expect(safe.map(glyph => glyph.char).join('')).toBe('5 km')
  const five = safe.find(glyph => glyph.char === '5')!
  const k = safe.find(glyph => glyph.char === 'k')!
  const m = safe.find(glyph => glyph.char === 'm')!
  expect(five.right).toBeLessThanOrEqual(k.left + 0.5)
  expect(k.right).toBeLessThanOrEqual(m.left + 0.5)
})

it('draws every English quantity in its reading order inside an RTL paragraph', () => {
  for (const unitDisplay of ['short', 'long'] as const) {
    const parts: Record<string, string> = {}
    for (const [index, unit] of UNITS.entries()) parts[`q${index}`] = formatQuantity(-12.5, unit, { unitDisplay })
    const p = paragraph(parts)
    p.style.whiteSpace = 'normal'
    for (const [index, unit] of UNITS.entries()) {
      const span = p.querySelector(`.q${index}`)!
      // One line box per quantity is not guaranteed for long names; compare per word.
      const logical = stripBidiControls(span.textContent!)
      expect(logical).toMatch(/^-12\.5/)
      const first = glyphs(span).slice(0, 5).map(glyph => glyph.char).join('')
      expect({ unit, first }).toEqual({ unit, first: '-12.5' })
    }
    removeHosts()
  }
})

it('keeps the minus sign of an Arabic negative temperature beside its digits', () => {
  const p = paragraph({
    arab: formatQuantity(-5, 'celsius', { locale: 'ar' }),
    arabWide: formatQuantity(-12, 'celsius', { locale: 'ar-EG' }),
    latn: formatQuantity(-5, 'celsius', { locale: 'ar', numberingSystem: 'latn' }),
    latnRaw: '-5°م',
    english: formatQuantity(-5, 'celsius'),
    englishRaw: '-5°C',
  })

  // Arabic-Indic digits: the sign is on the right of the number, where an
  // Arabic reader starts, and the degree sign and the unit follow on the left.
  expect(visualText(p.querySelector('.arab')!)).toBe('م°٥-')
  expect(visualText(p.querySelector('.arabWide')!)).toBe('م°١٢-')
  const arab = glyphs(p.querySelector('.arab')!)
  const minus = arab.find(glyph => glyph.char === '-')!
  const digit = arab.find(glyph => glyph.char === '٥')!
  expect(Math.abs(minus.left - digit.right)).toBeLessThan(1)

  // Western digits in Arabic text: `-5` stays one number, sign first.
  expect(visualText(p.querySelector('.latn')!)).toBe('م-5°')
  const latn = glyphs(p.querySelector('.latn')!)
  expect(Math.abs(latn.find(glyph => glyph.char === '5')!.left - latn.find(glyph => glyph.char === '-')!.right)).toBeLessThan(1)
  // Typed by hand, without the mark Intl adds, the sign trails the number.
  expect(visualText(p.querySelector('.latnRaw')!)).toBe('م°5-')

  // An English quantity keeps `-5°C`; unprotected, the digit follows the
  // Arabic word before it and the whole quantity is drawn backwards.
  expect(visualText(p.querySelector('.english')!)).toBe('-5°C')
  expect(visualText(p.querySelector('.englishRaw')!)).toBe('C°5-')
})

it('keeps the sign beside the digits for every unit in Arabic', () => {
  for (const unitDisplay of ['short', 'long'] as const) {
    const parts: Record<string, string> = {}
    for (const [index, unit] of UNITS.entries()) parts[`q${index}`] = formatQuantity(-5, unit, { locale: 'ar', unitDisplay })
    const p = paragraph(parts)
    for (const [index, unit] of UNITS.entries()) {
      const shown = glyphs(p.querySelector(`.q${index}`)!)
      const text = shown.map(glyph => glyph.char).join('')
      // The number is the rightmost thing in the quantity: digit, then sign.
      expect({ unit, tail: text.slice(-2) }).toEqual({ unit, tail: '٥-' })
      const minus = shown.at(-1)!
      const digit = shown.at(-2)!
      expect(Math.abs(minus.left - digit.right)).toBeLessThan(1)
    }
    removeHosts()
  }
})

it('renders useQuantity in an RTL form as the text changes', async () => {
  const text = ref('5 km')
  const Field = defineComponent({
    setup() {
      const english = useQuantity(text, { to: 'mi', locale: 'en' })
      const arabic = useQuantity(text, { to: 'mi', locale: 'ar-EG' })
      return () => h('p', { dir: 'rtl', lang: 'ar', style: 'font: 20px sans-serif; inline-size: 40em' }, [
        'تساوي ',
        h('span', { class: 'en' }, english.formatted.value),
        ' أي ',
        h('span', { class: 'ar' }, arabic.formatted.value),
        ' تقريبًا',
      ])
    },
  })
  const wrapper = mount(Field, { attachTo: attachHost(document.createElement('div')) })
  try {
    expect(visualText(wrapper.element.querySelector('.en')!)).toBe('3.107 mi')
    expect(visualText(wrapper.element.querySelector('.ar')!)).toBe('ليم ٣٫١٠٧')

    text.value = '-40 °F'
    await wrapper.vm.$nextTick()
    expect(wrapper.element.querySelector('.en')!.textContent).toBe('')

    text.value = '−١٠ كم'
    await wrapper.vm.$nextTick()
    expect(visualText(wrapper.element.querySelector('.en')!)).toBe('-6.214 mi')
    expect(visualText(wrapper.element.querySelector('.ar')!)).toBe('ليم ٦٫٢١٤-')
  }
  finally {
    wrapper.unmount()
  }
})
