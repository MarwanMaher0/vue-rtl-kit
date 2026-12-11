import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { linkifyArabic, useLinkify } from '../../src'
import { attachHost, removeHosts } from './hosts'

const BIDI_CONTROL_CHAR = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/u

interface CharRect {
  char: string
  rect: DOMRect
}

function measureVisibleChars(root: Element): CharRect[] {
  const result: CharRect[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node) {
    const textNode = node as Text
    let offset = 0
    for (const ch of textNode.data) {
      const nextOffset = offset + ch.length
      if (!BIDI_CONTROL_CHAR.test(ch)) {
        const range = document.createRange()
        range.setStart(textNode, offset)
        range.setEnd(textNode, nextOffset)
        result.push({ char: ch, rect: range.getBoundingClientRect() })
      }
      offset = nextOffset
    }
    node = walker.nextNode()
  }
  return result
}

function createRtlHost(): HTMLElement {
  const host = document.createElement('div')
  host.setAttribute('dir', 'rtl')
  host.style.cssText = 'white-space: pre; font-family: monospace, sans-serif; font-size: 20px; line-height: 1.5;'
  attachHost(host)
  return host
}

describe('linkifyArabic and useLinkify in real Chromium RTL paragraphs', () => {
  afterEach(() => {
    removeHosts()
  })

  it('renders link segments left-to-right inside an RTL paragraph without swallowing trailing Arabic punctuation', () => {
    const rawUrl = 'https://example.com/docs/intro?lang=ar&v=2#top/'
    const sentence = `راجع ${rawUrl}، ثم تابع.`
    const host = createRtlHost()

    const Demo = defineComponent({
      setup() {
        const text = ref(sentence)
        const segments = useLinkify(text)
        return () => h(
          'p',
          { class: 'linked', dir: 'rtl', lang: 'ar' },
          segments.value.map((seg, i) =>
            seg.type === 'link'
              ? h('a', { key: i, href: seg.href }, seg.text)
              : seg.text,
          ),
        )
      },
    })

    const wrapper = mount(Demo, { attachTo: host })
    try {
      const anchor = wrapper.find('a')
      expect(anchor.exists()).toBe(true)
      expect(anchor.attributes('href')).toBe(rawUrl)
      // Trailing Arabic comma stays outside the anchor.
      expect(anchor.text().includes('،')).toBe(false)

      const linkChars = measureVisibleChars(anchor.element)
      expect(linkChars.map(c => c.char).join('')).toBe(rawUrl)

      // Every character of the link, including '/', '?', '=', '&', '#', and trailing '/',
      // renders strictly left to right.
      for (let i = 0; i < linkChars.length - 1; i++) {
        expect(linkChars[i]!.rect.left).toBeLessThan(linkChars[i + 1]!.rect.left)
      }

      // Compare against an unisolated control paragraph where trailing '/' reorders to the left.
      const rawControl = document.createElement('p')
      rawControl.setAttribute('dir', 'rtl')
      rawControl.textContent = sentence
      host.appendChild(rawControl)

      const controlChars = measureVisibleChars(rawControl)
      const urlStart = 'راجع '.length
      const controlUrlChars = controlChars.slice(urlStart, urlStart + rawUrl.length)
      const trailingSlash = controlUrlChars[controlUrlChars.length - 1]!
      const firstH = controlUrlChars[0]!
      // Without LRI...PDI isolation, the trailing '/' moves visually to the left of 'h' in 'https://'.
      expect(trailingSlash.rect.left).toBeLessThan(firstH.rect.left)

      // With linkifyArabic/useLinkify, the trailing '/' stays strictly to the right of 'h'.
      expect(linkChars[linkChars.length - 1]!.rect.left).toBeGreaterThan(linkChars[0]!.rect.left)

      // In RTL, the preceding Arabic word sits to the right of the link, and the
      // trailing Arabic comma sits to the left of the link.
      const allChars = measureVisibleChars(wrapper.element)
      const comma = allChars.find(c => c.char === '،')!
      expect(comma.rect.right).toBeLessThanOrEqual(linkChars[0]!.rect.left + 1)
    }
    finally {
      wrapper.unmount()
      host.remove()
    }
  })

  it('decodes punycode and percent-encoded Arabic paths inside rendered anchor elements', () => {
    const text = 'المقال https://xn--mgbh0fb.xn--mgberp4a5d4ar/%D8%B5%D9%81%D8%AD%D8%A9؟'
    const segments = linkifyArabic(text)
    const host = createRtlHost()
    const p = document.createElement('p')
    p.setAttribute('dir', 'rtl')
    for (const seg of segments) {
      if (seg.type === 'link') {
        const a = document.createElement('a')
        a.href = seg.href
        a.textContent = seg.text
        p.appendChild(a)
      }
      else {
        p.appendChild(document.createTextNode(seg.text))
      }
    }
    host.appendChild(p)

    try {
      const a = p.querySelector('a')!
      expect(a.getAttribute('href')).toBe('https://xn--mgbh0fb.xn--mgberp4a5d4ar/%D8%B5%D9%81%D8%AD%D8%A9')
      expect(a.textContent).toContain('https://مثال.السعودية/صفحة')
      expect(a.textContent).not.toContain('؟')
    }
    finally {
      host.remove()
    }
  })
})
