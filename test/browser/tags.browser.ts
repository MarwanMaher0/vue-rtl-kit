/**
 * Hashtags and mentions in a right-to-left paragraph, measured with real
 * Range rectangles: the sign of a Latin tag stays on its left, the sign of an
 * Arabic tag stays on its right, and a tag with an underscore and digits stays
 * whole. Unprotected text is measured next to it to show the bug it fixes.
 */
import { mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { tagSegments } from '../../src'
import { attachHost, removeHosts } from './hosts'

const BIDI_CONTROL = /[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/u
const LEAD = 'انضم إلى'
const TAIL = 'الآن'
const LATIN = '#vue'
const ARABIC = '#تقدير_جيد'
const UNDERSCORE = '#vue_٢٠٢٤'
const MENTION = '@vue.core'
const TAGS = [LATIN, ARABIC, UNDERSCORE, MENTION]

interface MeasuredChar {
  char: string
  /** Centre of the glyph, which is what a reader sees as its position. */
  x: number
  left: number
  right: number
}

/** Every visible character under `root`, sorted from the left edge to the right edge. */
function visualChars(root: Element): MeasuredChar[] {
  const chars: MeasuredChar[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    let offset = 0
    for (const char of node.data) {
      if (!BIDI_CONTROL.test(char)) {
        const range = document.createRange()
        range.setStart(node, offset)
        range.setEnd(node, offset + char.length)
        const rect = range.getBoundingClientRect()
        chars.push({ char, x: rect.left + rect.width / 2, left: rect.left, right: rect.right })
      }
      offset += char.length
    }
  }
  return chars.sort((a, b) => a.x - b.x)
}

function visualText(root: Element): string {
  return visualChars(root).map(c => c.char).join('')
}

/** What the browser shows for `tag` on its own, with the isolates removed. */
function shownTag(root: Element): string {
  return visualText(root.querySelector('[data-tag]')!).replace(BIDI_CONTROL, '')
}

/** The characters from the first `char` to the right, read left to right. */
function fromLeft(root: Element, char: string, length: number): string {
  const chars = visualChars(root)
  const index = chars.findIndex(c => c.char === char)
  expect(index).toBeGreaterThanOrEqual(0)
  return chars.slice(index, index + length).map(c => c.char).join('')
}

/** The characters up to and including the last `char`, read left to right. */
function untilRight(root: Element, char: string, length: number): string {
  const chars = visualChars(root)
  const index = lastIndexOf(chars, char)
  return chars.slice(index + 1 - length, index + 1).map(c => c.char).join('')
}

/** Position of the rightmost `char`, which must have been rendered. */
function lastIndexOf(chars: MeasuredChar[], char: string): number {
  const index = chars.map(c => c.char).lastIndexOf(char)
  expect(index).toBeGreaterThanOrEqual(0)
  return index
}

/**
 * A paragraph whose tag is either isolated by `tagSegments` or left as typed.
 * Arabic copy surrounds the tag in the right-to-left paragraph and English
 * copy in the left-to-right one.
 */
const Paragraph = defineComponent({
  props: {
    tag: { type: String, required: true },
    dir: { type: String, default: 'rtl' },
    protected: { type: Boolean, default: false },
  },
  setup(props) {
    return () => {
      const rtl = props.dir === 'rtl'
      const text = rtl ? `${LEAD} ${props.tag} ${TAIL}` : `Join ${props.tag} now`
      const body = props.protected
        ? tagSegments(text).map(segment => (segment.type === 'tag' ? h('a', { 'data-tag': '', 'data-key': segment.key }, segment.text) : segment.text))
        : [h('span', { 'data-raw': '' }, text)]
      return h('p', { 'dir': props.dir, 'lang': rtl ? 'ar' : 'en', 'style': 'font: 20px sans-serif; inline-size: 40em; margin: 4px' }, body)
    }
  },
})

/** Every tag of `TAGS`, unprotected then protected, in a paragraph of `dir`. */
function mountParagraphs(dir: 'rtl' | 'ltr' = 'rtl') {
  const List = defineComponent({
    setup() {
      return () => h('div', TAGS.flatMap(tag => [
        h(Paragraph, { tag, dir, protected: false }),
        h(Paragraph, { tag, dir, protected: true }),
      ]))
    },
  })
  const wrapper = mount(List, { attachTo: attachHost(document.createElement('div')) })
  const raw = [...wrapper.element.querySelectorAll('[data-raw]')].map(node => node.parentElement!)
  const safe = [...wrapper.element.querySelectorAll('[data-tag]')].map(node => node.parentElement!)
  return { wrapper, raw, safe }
}

/** `text` with its letters reversed, which is how an Arabic run is drawn. */
function mirrored(text: string): string {
  return [...text].reverse().join('')
}

afterEach(() => {
  removeHosts()
})

it('keeps the sign of a Latin tag on its left and of an Arabic tag on its right', () => {
  const { wrapper, raw, safe } = mountParagraphs()
  try {
    for (const paragraph of safe) expect(getComputedStyle(paragraph).direction).toBe('rtl')
    expect(wrapper.element.querySelectorAll('[data-tag]')).toHaveLength(TAGS.length)

    // Unprotected, the weak # resolves against the Arabic text around it and
    // lands at the far end of the Latin run: the paragraph reads 'vue#'.
    expect(visualText(raw[0]!)).toBe(`${mirrored(TAIL)} vue# ${mirrored(LEAD)}`)
    expect(visualText(raw[0]!)).not.toContain('#vue')
    expect(visualText(raw[3]!)).toContain('vue.core@')

    // Isolated, the sign is the leftmost character of the tag and the word
    // follows it to the right without a gap.
    expect(shownTag(safe[0]!)).toBe(LATIN)
    expect(fromLeft(safe[0]!, '#', LATIN.length)).toBe(LATIN)
    expect(fromLeft(safe[0]!, '#', LATIN.length + 1)).toBe(`${LATIN} `)
    // Nothing from the rest of the sentence is drawn between the sign and the word.
    const latin = visualChars(safe[0]!)
    const sign = latin.findIndex(c => c.char === '#')
    expect(latin.slice(sign, sign + LATIN.length).map(c => c.char).join('')).toBe(LATIN)
    expect(latin[sign + 1]!.left).toBeLessThan(latin[sign]!.right + 2)
    expect(safe[0]!.querySelector('[data-tag]')!.getAttribute('data-key')).toBe('vue')

    // An Arabic tag starts on its right, so its sign is the rightmost
    // character of the tag and every letter of it is to the left of the sign.
    const arabicShown = `${mirrored(ARABIC.slice(1))}#`
    expect(shownTag(safe[1]!)).toBe(arabicShown)
    expect(untilRight(safe[1]!, '#', ARABIC.length)).toBe(arabicShown)
    const arabic = visualChars(safe[1]!)
    const arabicSign = lastIndexOf(arabic, '#')
    for (const char of ARABIC.slice(2)) {
      const letter = lastIndexOf(arabic, char)
      expect(letter).toBeLessThan(arabicSign)
      expect(arabic[letter]!.right).toBeLessThanOrEqual(arabic[arabicSign]!.left + 2)
    }

    // A mention reads left to right, sign first, like a Latin hashtag.
    expect(shownTag(safe[3]!)).toBe(MENTION)
    expect(fromLeft(safe[3]!, '@', MENTION.length)).toBe(MENTION)
    expect(safe[3]!.querySelector('[data-tag]')!.getAttribute('data-key')).toBe('vue.core')

    // Each tag is drawn as one unbroken run inside its sentence.
    for (const [index, tag] of TAGS.entries()) {
      const shown = shownTag(safe[index]!)
      expect(shown).toBe(index === 1 ? arabicShown : tag)
      expect(visualText(safe[index]!)).toContain(shown)
    }
  }
  finally {
    wrapper.unmount()
  }
})

it('keeps a tag with an underscore and digits whole', () => {
  const { wrapper, raw, safe } = mountParagraphs()
  try {
    // Unprotected, the underscore takes the paragraph direction, the digits
    // are torn off to the far side and the sign lands at the wrong end: the
    // tag reads '٢٠٢٤_vue#'.
    expect(visualText(raw[2]!)).toContain('٢٠٢٤_vue#')
    expect(visualText(raw[2]!)).not.toContain(UNDERSCORE)
    expect(visualText(raw[2]!)).not.toContain('vue_٢٠٢٤')

    // Isolated, every character stays next to the one before it.
    expect(shownTag(safe[2]!)).toBe(UNDERSCORE)
    expect(fromLeft(safe[2]!, '#', UNDERSCORE.length)).toBe(UNDERSCORE)
    const chars = visualChars(safe[2]!)
    const start = chars.findIndex(c => c.char === '#')
    for (let index = start + 1; index < start + UNDERSCORE.length; index++) {
      expect(chars[index]!.char).toBe(UNDERSCORE[index - start])
      expect(chars[index]!.left).toBeLessThanOrEqual(chars[index - 1]!.right + 2)
    }
    // The key writes the Arabic-Indic digits as ASCII.
    expect(safe[2]!.querySelector('[data-tag]')!.getAttribute('data-key')).toBe('vue_2024')
  }
  finally {
    wrapper.unmount()
  }
})

it('keeps the sign of an Arabic tag on its right in an LTR paragraph too', () => {
  const { wrapper, raw, safe } = mountParagraphs('ltr')
  try {
    const arabicShown = `${mirrored(ARABIC.slice(1))}#`
    expect(getComputedStyle(safe[1]!).direction).toBe('ltr')

    // Unprotected, the # takes the paragraph direction and is drawn to the
    // left of the Arabic word, where the tag ends.
    expect(visualText(raw[1]!)).toBe(`Join #${mirrored(ARABIC.slice(1))} now`)

    // Isolated, the sign stays at the start of the tag, on its right.
    expect(shownTag(safe[1]!)).toBe(arabicShown)
    expect(visualText(safe[1]!)).toBe(`Join ${arabicShown} now`)
    expect(untilRight(safe[1]!, '#', ARABIC.length)).toBe(arabicShown)

    // A Latin tag reads the same in both directions.
    expect(shownTag(safe[0]!)).toBe(LATIN)
    expect(visualText(safe[0]!)).toBe(`Join ${LATIN} now`)
    expect(visualText(raw[0]!)).toBe(`Join ${LATIN} now`)
  }
  finally {
    wrapper.unmount()
  }
})
