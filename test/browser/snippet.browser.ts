import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { HighlightText, buildSnippet, segmentsToHtml, stripBidiControls } from '../../src'
import type { SnippetSegment } from '../../src'
import { attachHost, removeHosts } from './hosts'

const EPSILON = 1
const ELLIPSIS = '…'
const ARTICLE = 'في يوم من الأيام ذهب مُحَمَّدٌ إلى المدرسة صباحًا مع صديقه أحمد ثم عاد إلى البيت بعد الظهر وقرأ كتابًا عن تاريخ الأندلس'

const LIST_STYLE = 'margin: 0; padding: 0; list-style: none; width: 900px; font-family: sans-serif; font-size: 20px; line-height: 1.8;'
const ITEM_STYLE = 'margin: 0; padding: 0; white-space: nowrap;'

/** Range rect of the `nth` occurrence of `needle` inside one text node under `root`. */
function textRect(root: Node, needle: string, nth = 0): DOMRect {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let seen = 0
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    let index = node.data.indexOf(needle)
    while (index !== -1) {
      if (seen++ === nth) {
        const range = document.createRange()
        range.setStart(node, index)
        range.setEnd(node, index + needle.length)
        return range.getBoundingClientRect()
      }
      index = node.data.indexOf(needle, index + needle.length)
    }
  }
  throw new Error(`"${needle}" (#${nth}) not found in "${root.textContent}"`)
}

/** Range rects of everything inside `element`. */
function contentRects(element: Element): DOMRect[] {
  const range = document.createRange()
  range.selectNodeContents(element)
  return [...range.getClientRects()].filter(rect => rect.width > 0)
}

/** A `dir="rtl"` result list with one item per render function. */
function mountList(items: (() => ReturnType<typeof h>)[]) {
  const host = attachHost(document.createElement('div'))
  const List = defineComponent({
    render: () => h('ul', { dir: 'rtl', style: LIST_STYLE }, items.map(item => h('li', { style: ITEM_STYLE }, [item()]))),
  })
  const wrapper = mount(List, { attachTo: host })
  return { wrapper, items: [...wrapper.element.querySelectorAll('li')] as HTMLLIElement[] }
}

/** A `dir="rtl"` list item (or a container in `dir`) filled with snippet HTML. */
function htmlItem(segments: SnippetSegment[], dir: 'rtl' | 'ltr' = 'rtl'): HTMLLIElement {
  const list = attachHost(document.createElement('ul'))
  list.setAttribute('dir', dir)
  list.style.cssText = LIST_STYLE
  const item = document.createElement('li')
  item.style.cssText = ITEM_STYLE
  item.innerHTML = segmentsToHtml(segments)
  list.appendChild(item)
  return item
}

/** The same segments with the direction marks taken off every ellipsis. */
function bare(segments: SnippetSegment[]): SnippetSegment[] {
  return segments.map(segment => ({ ...segment, text: stripBidiControls(segment.text) }))
}

describe('snippets in a dir="rtl" result list in real Chromium', () => {
  afterEach(removeHosts)

  it('lays out marks right to left with the ellipses on the cut sides', () => {
    const { wrapper, items } = mountList([() => h(HighlightText, { text: ARTICLE, query: 'الى', radius: 5 })])
    try {
      const item = items[0]!
      const root = item.firstElementChild as HTMLElement
      expect(root.tagName).toBe('SPAN')
      expect(root.getAttribute('dir')).toBe('rtl')
      expect(getComputedStyle(root).direction).toBe('rtl')
      expect(stripBidiControls(root.textContent!)).toBe('…مُحَمَّدٌ إلى المدرسة … عاد إلى البيت…')

      // Text nodes and <mark> elements only, and no node starts on a combining mark.
      const children = [...root.childNodes]
      expect(children.map(node => (node.nodeType === Node.TEXT_NODE ? '#text' : (node as Element).tagName)))
        .toEqual(['#text', 'MARK', '#text', 'MARK', '#text'])
      for (const node of children) expect(node.textContent).not.toMatch(/^\p{M}/u)

      const itemRect = item.getBoundingClientRect()
      const rootRect = root.getBoundingClientRect()
      const marks = [...root.querySelectorAll('mark')]
      expect(marks.map(mark => mark.textContent)).toEqual(['إلى', 'إلى'])
      const markRects = marks.map((mark) => {
        const rects = contentRects(mark)
        // One line, so one rect per mark, with a real area, inside the item.
        expect(rects).toHaveLength(1)
        const rect = rects[0]!
        expect(rect.width).toBeGreaterThan(8)
        expect(rect.height).toBeGreaterThan(8)
        expect(rect.left).toBeGreaterThanOrEqual(itemRect.left - EPSILON)
        expect(rect.right).toBeLessThanOrEqual(itemRect.right + EPSILON)
        expect(rect.top).toBeGreaterThanOrEqual(itemRect.top - EPSILON)
        expect(rect.bottom).toBeLessThanOrEqual(itemRect.bottom + EPSILON)
        // The Range rect and the element box agree.
        const box = mark.getBoundingClientRect()
        expect(Math.abs(rect.left - box.left)).toBeLessThanOrEqual(EPSILON)
        expect(Math.abs(rect.right - box.right)).toBeLessThanOrEqual(EPSILON)
        return rect
      })
      // Reading order is right to left: the first match is right of the second.
      expect(markRects[0]!.left).toBeGreaterThanOrEqual(markRects[1]!.right - EPSILON)

      const leading = textRect(root, ELLIPSIS, 0)
      const between = textRect(root, ELLIPSIS, 1)
      const trailing = textRect(root, ELLIPSIS, 2)
      for (const rect of [leading, between, trailing]) expect(rect.width).toBeGreaterThan(2)

      // The excerpt starts at the right edge of the item with the leading ellipsis...
      expect(Math.abs(rootRect.right - itemRect.right)).toBeLessThanOrEqual(EPSILON)
      expect(Math.abs(leading.right - rootRect.right)).toBeLessThanOrEqual(EPSILON)
      expect(leading.left).toBeGreaterThanOrEqual(textRect(root, 'مُحَمَّدٌ').right - EPSILON)
      // ...the middle one sits between the two windows...
      expect(between.right).toBeLessThanOrEqual(textRect(root, 'المدرسة').left + EPSILON)
      expect(between.left).toBeGreaterThanOrEqual(textRect(root, 'عاد').right - EPSILON)
      expect(between.right).toBeLessThanOrEqual(markRects[0]!.left + EPSILON)
      expect(between.left).toBeGreaterThanOrEqual(markRects[1]!.right - EPSILON)
      // ...and the trailing one ends the excerpt at its left edge.
      expect(Math.abs(trailing.left - rootRect.left)).toBeLessThanOrEqual(EPSILON)
      expect(trailing.right).toBeLessThanOrEqual(textRect(root, 'البيت').left + EPSILON)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('keeps a highlighted word with harakat in one piece', () => {
    const { wrapper, items } = mountList([() => h(HighlightText, { text: ARTICLE, query: 'محمد', radius: 3, wordBoundary: false })])
    try {
      const root = items[0]!.firstElementChild as HTMLElement
      const mark = root.querySelector('mark')!
      expect(mark.textContent).toBe('مُحَمَّدٌ')
      const rects = contentRects(mark)
      expect(rects).toHaveLength(1)
      expect(rects[0]!.width).toBeGreaterThan(20)

      // Four letters, four positions: every haraka is measured on its own letter.
      const node = mark.firstChild as Text
      expect(node.data).toHaveLength(9)
      const range = document.createRange()
      const positions = new Set([...node.data].map((_, index) => {
        range.setStart(node, index)
        range.setEnd(node, index + 1)
        const rect = range.getBoundingClientRect()
        expect(rect.width).toBeGreaterThan(1)
        return Math.round(rect.left)
      }))
      expect(positions.size).toBe(4)
      for (const child of root.childNodes) expect(child.textContent).not.toMatch(/^\p{M}/u)

      // The cut text on both sides is still inside the item, next to the mark.
      const markRect = rects[0]!
      expect(textRect(root, 'هب').left).toBeGreaterThanOrEqual(markRect.right - EPSILON)
      expect(textRect(root, 'إل').right).toBeLessThanOrEqual(markRect.left + EPSILON)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('keeps two Latin windows in reading order around the wrapped ellipsis', () => {
    const text = 'نستخدم في المشروع مكتبة Vue Router ثم نضيف إليها بعد ذلك كله Pinia Store لإدارة الحالة في كل صفحة'
    const { segments, dir } = buildSnippet(text, ['router', 'pinia'], { radius: 0 })
    expect(dir).toBe('rtl')
    expect(stripBidiControls(segments.map(segment => segment.text).join(''))).toBe('…Router … Pinia…')

    const item = htmlItem(segments)
    const router = textRect(item, 'Router')
    const pinia = textRect(item, 'Pinia')
    const between = textRect(item, ELLIPSIS, 1)
    // First window on the right, ellipsis in the middle, second window on the left.
    expect(between.right).toBeLessThanOrEqual(router.left + EPSILON)
    expect(pinia.right).toBeLessThanOrEqual(between.left + EPSILON)
    // The ends of the excerpt are the outer ellipses.
    expect(textRect(item, ELLIPSIS, 0).left).toBeGreaterThanOrEqual(router.right - EPSILON)
    expect(textRect(item, ELLIPSIS, 2).right).toBeLessThanOrEqual(pinia.left + EPSILON)
    // Each Latin word still reads left to right.
    expect(textRect(item, 'R').left).toBeLessThan(textRect(item, 'ter').left)
    expect(textRect(item, 'P').left).toBeLessThan(textRect(item, 'nia').left)

    // Without the marks the ellipsis joins the two Latin runs into one
    // left-to-right run, and the second window is drawn before the first.
    const control = htmlItem(bare(segments))
    expect(control.textContent).toBe('…Router … Pinia…')
    expect(textRect(control, 'Router').right).toBeLessThanOrEqual(textRect(control, 'Pinia').left + EPSILON)
  })

  it('keeps the trailing ellipsis after the last word of an English result', () => {
    const english = 'The quick brown fox jumps over the lazy dog near the river bank'
    const { segments, dir, truncatedStart, truncatedEnd } = buildSnippet(english, 'quick', { radius: 6 })
    expect({ dir, truncatedStart, truncatedEnd }).toEqual({ dir: 'ltr', truncatedStart: false, truncatedEnd: true })

    // As a component: the root carries dir="ltr" inside the RTL list.
    const { wrapper, items } = mountList([() => h(HighlightText, { text: english, query: 'quick', radius: 6 })])
    try {
      const root = items[0]!.firstElementChild as HTMLElement
      expect(root.getAttribute('dir')).toBe('ltr')
      expect(textRect(root, ELLIPSIS).left).toBeGreaterThanOrEqual(textRect(root, 'brown').right - EPSILON)
      expect(textRect(root, 'The').right).toBeLessThanOrEqual(contentRects(root.querySelector('mark')!)[0]!.left + EPSILON)
      // The item still starts on the right edge of the RTL list.
      expect(Math.abs(root.getBoundingClientRect().right - items[0]!.getBoundingClientRect().right)).toBeLessThanOrEqual(EPSILON)
    }
    finally {
      wrapper.unmount()
    }

    // As HTML dropped straight into the RTL item, with no dir of its own.
    const item = htmlItem(segments)
    expect(getComputedStyle(item).direction).toBe('rtl')
    const ellipsis = textRect(item, ELLIPSIS)
    expect(ellipsis.left).toBeGreaterThanOrEqual(textRect(item, 'brown').right - EPSILON)

    // A bare ellipsis jumps to the far left, where it reads as a cut start.
    const control = htmlItem(bare(segments))
    expect(textRect(control, ELLIPSIS).right).toBeLessThanOrEqual(textRect(control, 'The').left + EPSILON)
  })

  it('keeps the trailing ellipsis at the end of an Arabic excerpt inside a left-to-right container', () => {
    const { segments, truncatedStart, truncatedEnd } = buildSnippet('ذهب مُحَمَّدٌ إلى المدرسة صباحًا مع صديقه', 'محمد', { radius: 6 })
    expect({ truncatedStart, truncatedEnd }).toEqual({ truncatedStart: false, truncatedEnd: true })

    const item = htmlItem(segments, 'ltr')
    expect(getComputedStyle(item).direction).toBe('ltr')
    // The Arabic run reads right to left; its end, and the ellipsis, are on the left.
    const last = textRect(item, 'المدرسة')
    expect(textRect(item, 'ذهب').left).toBeGreaterThanOrEqual(last.right - EPSILON)
    expect(textRect(item, ELLIPSIS).right).toBeLessThanOrEqual(last.left + EPSILON)

    // A bare ellipsis lands on the right, beside the first word.
    const control = htmlItem(bare(segments), 'ltr')
    expect(textRect(control, ELLIPSIS).left).toBeGreaterThanOrEqual(textRect(control, 'ذهب').right - EPSILON)
  })

  it('keeps an emoji sequence and a flag whole next to the cut', () => {
    const text = 'فاز الفريق 🇸🇦 بالمباراة النهائية وسط فرحة 👨‍👩‍👧 كبيرة في المدرجات'
    const { wrapper, items } = mountList([
      () => h(HighlightText, { text, query: 'بالمباراه', radius: 2, wordBoundary: false }),
      () => h(HighlightText, { text, query: 'فرحه', radius: 2, wordBoundary: false }),
    ])
    try {
      const flag = items[0]!.firstElementChild as HTMLElement
      expect(stripBidiControls(flag.textContent!)).toBe('…🇸🇦 بالمباراة ا…')
      const family = items[1]!.firstElementChild as HTMLElement
      expect(stripBidiControls(family.textContent!)).toBe('…ط فرحة 👨‍👩‍👧…')

      // One glyph each: the flag and the family are as wide as one emoji, not two or three.
      const single = textRect(htmlItem([{ text: '😀', match: false }]), '😀').width
      expect(single).toBeGreaterThan(10)
      expect(textRect(flag, '🇸🇦').width).toBeLessThan(single * 1.6)
      expect(textRect(family, '👨‍👩‍👧').width).toBeLessThan(single * 1.6)
    }
    finally {
      wrapper.unmount()
    }
  })
})
