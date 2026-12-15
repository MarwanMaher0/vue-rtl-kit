import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { extractKeywords, lightStem, tokenizeArabic } from '../../src'
import { attachHost, removeHosts } from './hosts'

const LEADING_COMBINING_MARK = /^\p{M}/u

interface Range { start: number, end: number }

/** Wrap the given UTF-16 ranges of `text` in <mark> inside a dir="rtl" paragraph. */
function buildHighlightedParagraph(text: string, ranges: Range[], nowrap = false): HTMLParagraphElement {
  const host = attachHost(document.createElement('div'))
  const p = document.createElement('p')
  p.setAttribute('dir', 'rtl')
  p.style.cssText = [
    'margin: 0;',
    'padding: 8px 12px;',
    'font-size: 20px;',
    'line-height: 1.8;',
    nowrap ? 'white-space: nowrap; display: inline-block;' : 'width: 480px;',
  ].join(' ')

  let cursor = 0
  for (const { start, end } of ranges) {
    if (start > cursor) p.appendChild(document.createTextNode(text.slice(cursor, start)))
    const mark = document.createElement('mark')
    mark.textContent = text.slice(start, end)
    p.appendChild(mark)
    cursor = end
  }
  if (cursor < text.length) p.appendChild(document.createTextNode(text.slice(cursor)))

  host.appendChild(p)
  return p
}

/**
 * Assert the highlighted paragraph preserves the exact text, never starts a
 * node on an orphaned harakat, and every <mark>'s Range rects have positive
 * area and sit inside the paragraph's bounding box.
 */
function assertMarksAndRangeRectsInsideParagraph(p: HTMLParagraphElement, originalText: string, expectedMarkTexts: string[]): DOMRect[] {
  expect(p.getAttribute('dir')).toBe('rtl')
  expect(window.getComputedStyle(p).direction).toBe('rtl')
  expect(p.textContent).toBe(originalText)

  for (const child of Array.from(p.childNodes)) {
    const text = child.textContent ?? ''
    if (text.length > 0) expect(LEADING_COMBINING_MARK.test(text)).toBe(false)
  }

  const marks = Array.from(p.querySelectorAll('mark'))
  expect(marks.map(m => m.textContent)).toEqual(expectedMarkTexts)

  const pRect = p.getBoundingClientRect()
  expect(pRect.width).toBeGreaterThan(0)
  expect(pRect.height).toBeGreaterThan(0)

  const epsilon = 1.5
  const rangeRects: DOMRect[] = []
  for (const mark of marks) {
    const content = mark.textContent ?? ''
    expect(content.length).toBeGreaterThan(0)
    expect(LEADING_COMBINING_MARK.test(content)).toBe(false)

    const range = document.createRange()
    range.selectNodeContents(mark)
    const rect = range.getBoundingClientRect()
    const clientRects = Array.from(range.getClientRects())
    expect(rect.width).toBeGreaterThan(0)
    expect(rect.height).toBeGreaterThan(0)
    expect(clientRects.length).toBeGreaterThan(0)

    expect(rect.left).toBeGreaterThanOrEqual(pRect.left - epsilon)
    expect(rect.right).toBeLessThanOrEqual(pRect.right + epsilon)
    expect(rect.top).toBeGreaterThanOrEqual(pRect.top - epsilon)
    expect(rect.bottom).toBeLessThanOrEqual(pRect.bottom + epsilon)
    for (const cr of clientRects) {
      expect(cr.width).toBeGreaterThan(0)
      expect(cr.height).toBeGreaterThan(0)
      expect(cr.left).toBeGreaterThanOrEqual(pRect.left - epsilon)
      expect(cr.right).toBeLessThanOrEqual(pRect.right + epsilon)
    }

    // Every base+marks cluster inside the <mark> keeps a positive rect inside the box.
    const textNode = mark.firstChild as Text
    for (const cluster of content.matchAll(/\P{M}\p{M}*/gu)) {
      const start = cluster.index!
      const clusterRange = document.createRange()
      clusterRange.setStart(textNode, start)
      clusterRange.setEnd(textNode, start + cluster[0].length)
      const cRect = clusterRange.getBoundingClientRect()
      expect(cRect.width).toBeGreaterThan(0)
      expect(cRect.left).toBeGreaterThanOrEqual(pRect.left - epsilon)
      expect(cRect.right).toBeLessThanOrEqual(pRect.right + epsilon)
    }

    rangeRects.push(rect)
  }
  return rangeRects
}

/** Token ranges whose light stem is one of the top keyword stems. */
function keywordRanges(text: string, limit: number): { ranges: Range[], surfaces: string[] } {
  const stems = new Set(extractKeywords(text, { limit }).map(k => k.stem))
  const tokens = tokenizeArabic(text).filter(t => stems.has(lightStem(t.folded)))
  return { ranges: tokens.map(t => ({ start: t.start, end: t.end })), surfaces: tokens.map(t => t.text) }
}

describe('RTL keyword highlights in real Chromium', () => {
  afterEach(() => {
    removeHosts()
    document.documentElement.removeAttribute('dir')
    document.documentElement.removeAttribute('lang')
  })

  it('wraps vocalized keyword occurrences in <mark> inside a dir="rtl" paragraph with Range rects inside the paragraph', () => {
    const text = 'الْكِتَابُ الْجَمِيلُ فِي الْمَكْتَبَةِ، كِتَابٌ جَمِيلٌ لِلْقِرَاءَةِ، وَالْكِتَابُ هَدِيَّةٌ'
    const { ranges, surfaces } = keywordRanges(text, 1)
    expect(ranges.length).toBeGreaterThanOrEqual(3)

    const p = buildHighlightedParagraph(text, ranges, true)
    const rects = assertMarksAndRangeRectsInsideParagraph(p, text, surfaces)

    // On a single RTL line the first logical occurrence sits to the right of the second.
    expect(rects[0]!.left).toBeGreaterThanOrEqual(rects[1]!.right - 1.5)
  })

  it('highlights keywords across a wrapped multi-line RTL paragraph without splitting harakat', () => {
    const text = 'الْمُعَلِّمُ فِي الْفَصْلِ، وَالْمُعَلِّمُونَ يَشْرَحُونَ الدَّرْسَ، وَالْمُعَلِّمِينَ حَاضِرُونَ مَعَ الطُّلَّابِ فِي الْمَدْرَسَةِ الْكَبِيرَةِ'
    const { ranges, surfaces } = keywordRanges(text, 1)
    expect(ranges.length).toBeGreaterThanOrEqual(3)

    const p = buildHighlightedParagraph(text, ranges)
    assertMarksAndRangeRectsInsideParagraph(p, text, surfaces)
  })

  it('renders reactive Vue keyword highlights inside a dir="rtl" paragraph as the text changes', async () => {
    const text = ref('الْكِتَابُ الْجَمِيلُ، كِتَابٌ جَمِيلٌ')
    const host = attachHost(document.createElement('div'))
    const wrapper = mount(defineComponent({
      setup() {
        return () => {
          const { ranges } = keywordRanges(text.value, 1)
          const nodes: Array<string | ReturnType<typeof h>> = []
          let cursor = 0
          for (const { start, end } of ranges) {
            if (start > cursor) nodes.push(text.value.slice(cursor, start))
            nodes.push(h('mark', text.value.slice(start, end)))
            cursor = end
          }
          if (cursor < text.value.length) nodes.push(text.value.slice(cursor))
          return h('p', { dir: 'rtl', style: 'margin: 0; padding: 8px; width: 420px; font-size: 20px;' }, nodes)
        }
      },
    }), { attachTo: host })

    try {
      const p = wrapper.element as HTMLParagraphElement
      const first = keywordRanges(text.value, 1)
      assertMarksAndRangeRectsInsideParagraph(p, text.value, first.surfaces)

      text.value = 'الْقَلَمُ الْجَدِيدُ، قَلَمٌ جَدِيدٌ'
      await nextTick()
      const second = keywordRanges(text.value, 1)
      assertMarksAndRangeRectsInsideParagraph(p, text.value, second.surfaces)
    }
    finally {
      wrapper.unmount()
    }
  })
})