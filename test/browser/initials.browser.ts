/**
 * Arabic initials must reach the screen as separate letters, not as one
 * connected shape: `عبد الرحمن` renders `ع` and `ر` with the zero width
 * non-joiner between them, inside an element whose computed direction is
 * right to left. Each letter keeps its own box — the advance of the pair is
 * the two letters side by side, not a cursive ligature — and the separator
 * itself takes no space.
 */
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest'
import { createApp, h, ref } from 'vue'
import { getInitials, useInitials } from '../../src'
import { attachHost, removeHosts } from './hosts'

// Measure against the same loaded font in isolation and in a full run.
// System fallback can shape or round the advances differently across Chromium hosts.
const arabicFontUrl = new URL('../../site/public/fonts/NotoSansArabic-arabic.woff2', import.meta.url).href
const font = new FontFace('Initials test Arabic', `url(${arabicFontUrl})`)
const fontFamily = font.family
beforeAll(async () => { document.fonts.add(await font.load()) })
afterAll(() => { document.fonts.delete(font) })
afterEach(removeHosts)

/** The box of a slice of an element's first text node. */
function rectOf(element: HTMLElement, start: number, end: number): DOMRect {
  const range = document.createRange()
  range.setStart(element.firstChild!, start)
  range.setEnd(element.firstChild!, end)
  return range.getBoundingClientRect()
}

/** A standalone span in `dir=rtl`, to measure a letter on its own. */
function measure(letter: string): number {
  const span = document.createElement('span')
  span.dir = 'rtl'
  span.lang = 'ar'
  span.style.fontFamily = fontFamily
  span.textContent = letter
  document.body.append(span)
  const width = span.getBoundingClientRect().width
  span.remove()
  return width
}

it('renders Arabic initials as separate letters in a dir=rtl element', () => {
  const { text, letters, dir } = getInitials('عبد الرحمن')
  expect(letters).toEqual(['ع', 'ر'])
  expect(text).toBe('ع\u200Cر')
  expect(dir).toBe('rtl')

  const host = attachHost(document.createElement('div'))
  const app = createApp({
    setup() {
      return () => h('div', [
        h('span', { class: 'separated', dir: 'rtl', lang: 'ar', style: { fontFamily } }, text),
        h('span', { class: 'joined', dir: 'rtl', lang: 'ar', style: { fontFamily } }, letters.join('')),
      ])
    },
  })
  app.mount(host)

  try {
    const separated = host.querySelector<HTMLElement>('.separated')!
    const joined = host.querySelector<HTMLElement>('.joined')!

    // The element lays the letters out right to left, and the string that
    // reaches it carries the zero width non-joiner.
    expect(separated.getAttribute('dir')).toBe('rtl')
    expect(getComputedStyle(separated).direction).toBe('rtl')
    expect(separated.textContent).toBe('ع\u200Cر')
    expect(separated.textContent).toContain('\u200C')
    expect(joined.textContent).toBe('عر')

    // Each letter has its own box, laid out right to left, adjacent and
    // without overlap: `ع` sits to the right of `ر`, as two letters.
    const first = rectOf(separated, 0, 1)
    const second = rectOf(separated, 2, 3)
    expect(first.width).toBeGreaterThan(0)
    expect(second.width).toBeGreaterThan(0)
    expect(second.right).toBeLessThanOrEqual(first.left + 1)

    // The pair advances by exactly the two letters side by side, each with
    // the width of the letter rendered alone: nothing is shaped into one
    // connected form and the separator takes no space of its own.
    const total = separated.getBoundingClientRect().width
    expect(total).toBeCloseTo(measure('ع') + measure('ر'), 1)
    expect(total).toBeCloseTo(first.width + second.width, 1)
  }
  finally {
    app.unmount()
  }
})

it('renders useInitials dir, text and color into the DOM', () => {
  const palette = ['#336699', '#993366']
  const host = attachHost(document.createElement('div'))
  const app = createApp({
    setup() {
      const name = ref('محمد بن سلمان')
      const { initials, dir, color } = useInitials(name, { palette })
      return () => h('span', {
        class: 'avatar',
        dir: dir.value,
        lang: 'ar',
        style: { fontFamily },
        'data-color': String(color.value),
      }, initials.value.text)
    },
  })
  app.mount(host)

  try {
    const avatar = host.querySelector<HTMLElement>('.avatar')!
    expect(avatar.textContent).toBe('م\u200Cس')
    expect(avatar.getAttribute('dir')).toBe('rtl')
    expect(getComputedStyle(avatar).direction).toBe('rtl')
    expect(palette).toContain(avatar.getAttribute('data-color'))

    // The zero width non-joiner keeps the two letters apart, so each has its
    // own box, right to left, with the width of the letter on its own.
    const first = rectOf(avatar, 0, 1)
    const second = rectOf(avatar, 2, 3)
    expect(first.width).toBeGreaterThan(0)
    expect(second.width).toBeGreaterThan(0)
    expect(second.right).toBeLessThanOrEqual(first.left + 1)
    expect(avatar.getBoundingClientRect().width)
      .toBeCloseTo(measure('م') + measure('س'), 1)
  }
  finally {
    app.unmount()
  }
})