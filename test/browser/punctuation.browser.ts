import { afterEach, expect, it } from 'vitest'
import { localizePunctuation } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('places the question mark at the left end of an RTL line and mirrors logical guillemets', () => {
  const p = attachHost(document.createElement('p'))
  p.dir = 'rtl'
  p.style.cssText = 'font-size: 28px; white-space: nowrap; width: max-content'
  const text = localizePunctuation('هل قال "مرحبا" اليوم?', { quotes: 'guillemets' })
  expect(text).toBe('هل قال «مرحبا» اليوم\u061F')
  const node = document.createTextNode(text)
  p.appendChild(node)
  function rect(part: string) {
    const range = document.createRange()
    const start = text.indexOf(part)
    range.setStart(node, start)
    range.setEnd(node, start + part.length)
    const box = range.getBoundingClientRect()
    expect(box.width).toBeGreaterThan(0)
    return box
  }
  const question = rect('\u061F')
  expect(Math.abs(question.left - p.getBoundingClientRect().left)).toBeLessThan(1)
  expect(question.right).toBeLessThanOrEqual(rect('اليوم').left + 1)
  // The logical opener is on the right, the closer on the left. No manual swap.
  const word = rect('مرحبا')
  expect(rect('«').left).toBeGreaterThanOrEqual(word.right - 1)
  expect(rect('»').right).toBeLessThanOrEqual(word.left + 1)

  // Rects establish position, not glyph shape. Compare the browser's rendered
  // glyphs in both directions without depending on a particular font bitmap.
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = getComputedStyle(p).font
  ctx.textAlign = 'left'
  function glyph(direction: 'rtl' | 'ltr', char: string) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.direction = direction
    ctx.fillText(char, 4, 40)
    return canvas.toDataURL()
  }
  expect(glyph('ltr', '«')).not.toBe(glyph('ltr', '»'))
  expect(glyph('rtl', '«')).toBe(glyph('ltr', '»'))
  expect(glyph('rtl', '»')).toBe(glyph('ltr', '«'))
})
