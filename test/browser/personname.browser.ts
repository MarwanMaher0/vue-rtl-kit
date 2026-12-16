/**
 * Real-Chromium proof that formatArabicName keeps the parts of a mixed
 * Arabic and Latin name in reading order inside a `dir="rtl"` list. Each
 * part is wrapped in FSI … PDI, so the browser lays the parts out right to
 * left as units: `Ali Hassan الحربي` shows `Ali` rightmost, then `Hassan`,
 * then `الحربي`. Without the isolates the two Latin parts form one
 * left-to-right run and `Hassan` jumps to the right of `Ali`.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import { formatArabicName, parseArabicName, useArabicName } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

/** The box of the first occurrence of `part` in the element's only text node. */
function rectOf(element: HTMLElement, part: string): DOMRect {
  const node = element.firstChild as Text
  const start = node.data.indexOf(part)
  expect(start, part).toBeGreaterThanOrEqual(0)
  const range = document.createRange()
  range.setStart(node, start)
  range.setEnd(node, start + part.length)
  return range.getBoundingClientRect()
}

/** True when every part sits strictly left of the one before it. */
function rightToLeft(element: HTMLElement, parts: string[]): boolean {
  const rects = parts.map(part => rectOf(element, part))
  return rects.every((rect, index) => index === 0 || rect.right <= rects[index - 1]!.left + 0.5)
}

describe('formatted mixed names in a dir=rtl list', () => {
  const rows = [
    { full: 'Ali Hassan الحربي', order: 'given-family', parts: ['Ali', 'Hassan', 'الحربي'] },
    { full: 'John Smith العلي', order: 'family-given', parts: ['العلي', 'John', 'Smith'] },
    { full: 'محمد Ali Omar الحربي', order: 'full', parts: ['محمد', 'Ali', 'Omar', 'الحربي'] },
    { full: 'Sara (TEMP) بنت Khalid آل سعود', order: 'given-family', parts: ['Sara', 'بنت Khalid', 'آل سعود'] },
  ] as const

  it('lays the parts out right to left in reading order', () => {
    const host = attachHost(document.createElement('div'))
    const app = createApp({
      setup() {
        return () => h('ul', { dir: 'rtl', lang: 'ar', style: 'font-size: 20px; width: 600px' }, rows.map(row =>
          h('li', { class: 'isolated', style: 'white-space: nowrap' },
            formatArabicName(parseArabicName(row.full), { order: row.order }))))
      },
    })
    app.mount(host)
    try {
      const items = [...host.querySelectorAll<HTMLElement>('li.isolated')]
      expect(items).toHaveLength(rows.length)
      expect(getComputedStyle(items[0]!).direction).toBe('rtl')
      rows.forEach((row, index) => {
        const item = items[index]!
        expect(item.textContent).toMatch(/\u2068/)
        expect(rightToLeft(item, [...row.parts]), row.full).toBe(true)
      })
    }
    finally {
      app.unmount()
    }
  })

  it('would put adjacent Latin parts in the wrong order without the isolates', () => {
    const host = attachHost(document.createElement('ul'))
    host.dir = 'rtl'
    const item = document.createElement('li')
    item.style.whiteSpace = 'nowrap'
    item.textContent = formatArabicName(parseArabicName('Ali Hassan الحربي')).replace(/[\u2066-\u2069]/g, '')
    host.append(item)
    expect(item.textContent).toBe('Ali Hassan الحربي')
    expect(rightToLeft(item, ['Ali', 'Hassan', 'الحربي'])).toBe(false)
    expect(rectOf(item, 'Hassan').left).toBeGreaterThan(rectOf(item, 'Ali').left)
  })

  it('writes Arabic-only names with no controls and keeps their order', () => {
    const host = attachHost(document.createElement('ul'))
    host.dir = 'rtl'
    const item = document.createElement('li')
    item.style.whiteSpace = 'nowrap'
    item.textContent = formatArabicName(parseArabicName('مُحَمَّد بن سلمان آل سعود'), { order: 'family-given' })
    host.append(item)
    expect(item.textContent).toBe('آل سعود، مُحَمَّد بن سلمان')
    expect(rightToLeft(item, ['آل سعود', 'مُحَمَّد', 'سلمان'])).toBe(true)
  })

  it('follows useArabicName as the field changes', async () => {
    const host = attachHost(document.createElement('div'))
    const full = ref('John Smith العلي')
    const app = createApp({
      setup() {
        const { formatted } = useArabicName(full, { order: 'family-given' })
        return () => h('ul', { dir: 'rtl' }, [h('li', { class: 'live', style: 'white-space: nowrap' }, formatted.value)])
      },
    })
    app.mount(host)
    try {
      const item = () => host.querySelector<HTMLElement>('li.live')!
      expect(rightToLeft(item(), ['العلي', 'John', 'Smith'])).toBe(true)
      full.value = 'Mary Ann الخطيب'
      await nextTick()
      expect(rightToLeft(item(), ['الخطيب', 'Mary', 'Ann'])).toBe(true)
    }
    finally {
      app.unmount()
    }
  })
})
