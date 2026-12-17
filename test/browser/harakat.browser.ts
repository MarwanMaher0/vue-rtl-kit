import { afterEach, expect, it } from 'vitest'
import { normalizeHarakat } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('renders vowelled equal words with equal width in a dir=rtl paragraph after normalizeHarakat', () => {
  // Equal words written with non-canonical mark order, duplicate vowels and an orphan mark
  const rawPairs: ReadonlyArray<[string, string]> = [
    ['رَب\u0650\u0651', 'رَب\u0651\u0650'],
    ['مُحَم\u064E\u0651\u064Fدٌ', 'مُحَم\u0651\u064Eدٌ'],
    ['الْمُعَل\u0650\u0651\u0650مُ', 'الْمُعَل\u0651\u0650مُ'],
  ]

  function renderParagraph(words: string[]): { paragraph: HTMLParagraphElement, widths: number[] } {
    const p = attachHost(document.createElement('p'))
    p.dir = 'rtl'
    p.lang = 'ar'
    p.style.cssText = 'font-size: 28px; white-space: nowrap; width: max-content'
    const spans: HTMLSpanElement[] = []
    words.forEach((word, index) => {
      if (index > 0) p.appendChild(document.createTextNode(' '))
      const span = document.createElement('span')
      span.textContent = word
      p.appendChild(span)
      spans.push(span)
    })
    return {
      paragraph: p,
      widths: spans.map(span => span.getBoundingClientRect().width),
    }
  }

  // Render before normalization in a dir=rtl paragraph
  const rawWords = rawPairs.flat()
  const before = renderParagraph(rawWords)
  expect(getComputedStyle(before.paragraph).direction).toBe('rtl')
  for (const width of before.widths) {
    expect(width).toBeGreaterThan(0)
  }

  // Render after normalizeHarakat in a dir=rtl paragraph
  const normalizedWords = rawWords.map(word => normalizeHarakat(word))
  const after = renderParagraph(normalizedWords)
  expect(getComputedStyle(after.paragraph).direction).toBe('rtl')

  for (let pairIndex = 0; pairIndex < rawPairs.length; pairIndex++) {
    const leftIndex = pairIndex * 2
    const rightIndex = pairIndex * 2 + 1
    expect(normalizedWords[leftIndex]).toBe(normalizedWords[rightIndex])
    expect(after.widths[leftIndex]).toBeGreaterThan(0)
    expect(Math.abs(after.widths[leftIndex]! - after.widths[rightIndex]!)).toBeLessThan(0.01)
  }
})
