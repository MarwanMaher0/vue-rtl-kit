import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { TextDiff } from '../../src'
import { attachHost, removeHosts } from './hosts'

const EPSILON = 0.75

function createRtlHost(): HTMLElement {
  const host = document.createElement('div')
  host.setAttribute('dir', 'rtl')
  host.style.cssText = 'white-space: pre; font-family: monospace, sans-serif; font-size: 20px; line-height: 1.5; width: 1400px;'
  attachHost(host)
  return host
}

function charRects(node: Text): DOMRect[] {
  const rects: DOMRect[] = []
  for (let offset = 0; offset < node.data.length; offset++) {
    const range = document.createRange()
    range.setStart(node, offset)
    range.setEnd(node, offset + 1)
    rects.push(range.getBoundingClientRect())
  }
  return rects
}

describe('TextDiff visual order in real Chromium under dir="rtl"', () => {
  afterEach(removeHosts)

  it('lays out delete, insert and equal segments right to left in logical order', () => {
    const host = createRtlHost()
    const wrapper = mount(TextDiff, {
      props: {
        before: 'وافق المجلس على العقد',
        after: 'اعتمد المجلس على العقد الجديد',
        as: 'p',
      },
      attachTo: host,
    })

    try {
      const container = wrapper.element as HTMLElement
      expect(container.getAttribute('dir')).toBe('auto')
      // dir="auto" resolves to RTL from the first strong Arabic character.
      expect(getComputedStyle(container).direction).toBe('rtl')

      const visual = wrapper.find('span[aria-hidden="true"]').element as HTMLElement
      const del = visual.querySelector('del')!
      const inserts = visual.querySelectorAll('ins')
      expect(inserts).toHaveLength(2)
      const firstInsert = inserts[0]!
      const lastInsert = inserts[1]!
      expect(del.textContent).toBe('وافق')
      expect(firstInsert.textContent).toBe('اعتمد')
      expect(lastInsert.textContent).toBe(' الجديد')

      // Logical DOM order: delete, insert, equal span, insert.
      const nodes = [...visual.childNodes]
      expect(nodes[0]).toBe(del)
      expect(nodes[1]).toBe(firstInsert)
      const equal = nodes[2] as HTMLElement
      expect(equal.nodeType).toBe(Node.ELEMENT_NODE)
      expect(equal.tagName).toBe('SPAN')
      expect(equal.textContent).toBe(' المجلس على العقد')
      expect(nodes[3]).toBe(lastInsert)

      // Every segment - including the equal span - is isolated so the bidi
      // algorithm cannot reorder it.
      for (const element of [del, firstInsert, equal, lastInsert]) {
        expect(getComputedStyle(element).unicodeBidi).toBe('isolate')
      }

      const delRect = del.getBoundingClientRect()
      const firstRect = firstInsert.getBoundingClientRect()
      const equalRect = equal.getBoundingClientRect()
      const lastRect = lastInsert.getBoundingClientRect()

      // One line, and visual order mirrors logical order right to left:
      // the deleted word is rightmost, then the inserted replacement, then
      // the unchanged text, then the trailing insertion at the far left.
      for (const rect of [firstRect, equalRect, lastRect]) {
        expect(Math.abs(rect.top - delRect.top)).toBeLessThan(2)
      }
      expect(firstRect.right).toBeLessThanOrEqual(delRect.left + EPSILON)
      expect(equalRect.right).toBeLessThanOrEqual(firstRect.left + EPSILON)
      expect(lastRect.right).toBeLessThanOrEqual(equalRect.left + EPSILON)
      expect(delRect.width).toBeGreaterThan(0)
      expect(firstRect.width).toBeGreaterThan(0)
      expect(lastRect.width).toBeGreaterThan(0)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('keeps a Latin insertion contiguous left-to-right between Arabic neighbours', () => {
    const host = createRtlHost()
    const wrapper = mount(TextDiff, {
      props: { before: 'السعر 100 ريال', after: 'السعر 100 USD ريال', as: 'p' },
      attachTo: host,
    })

    try {
      const visual = wrapper.find('span[aria-hidden="true"]').element as HTMLElement
      const ins = visual.querySelector('ins')!
      expect(ins.textContent).toBe('USD ')
      expect(getComputedStyle(ins).unicodeBidi).toBe('isolate')

      const nodes = [...visual.childNodes]
      const prefix = nodes[0] as HTMLElement
      const suffix = nodes[2] as HTMLElement
      expect(prefix.tagName).toBe('SPAN')
      expect(prefix.textContent).toBe('السعر 100 ')
      expect(nodes[1]).toBe(ins)
      expect(suffix.tagName).toBe('SPAN')
      expect(suffix.textContent).toBe('ريال')
      expect(getComputedStyle(prefix).unicodeBidi).toBe('isolate')
      expect(getComputedStyle(suffix).unicodeBidi).toBe('isolate')

      const prefixRect = prefix.getBoundingClientRect()
      const insRect = ins.getBoundingClientRect()
      const suffixRect = suffix.getBoundingClientRect()

      // The Arabic prefix stays to the right, the suffix to the left.
      expect(insRect.right).toBeLessThanOrEqual(prefixRect.left + EPSILON)
      expect(suffixRect.right).toBeLessThanOrEqual(insRect.left + EPSILON)

      // Inside the isolate the Latin letters advance left to right.
      const letters = charRects(ins.firstChild as Text).slice(0, 3)
      expect(letters[0]!.width).toBeGreaterThan(0)
      expect(letters[0]!.left).toBeLessThan(letters[1]!.left)
      expect(letters[1]!.left).toBeLessThan(letters[2]!.left)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders no ins or del when tashkeel is ignored, keeping the after spelling', () => {
    const host = createRtlHost()
    const wrapper = mount(TextDiff, {
      props: { before: 'محمد كتب العقد', after: 'مُحَمَّد كَتَبَ العقد', ignoreTashkeel: true },
      attachTo: host,
    })

    try {
      const visual = wrapper.find('span[aria-hidden="true"]').element as HTMLElement
      expect(visual.querySelector('ins')).toBeNull()
      expect(visual.querySelector('del')).toBeNull()
      expect(visual.textContent).toBe('مُحَمَّد كَتَبَ العقد')
      expect(wrapper.find('span[lang="ar"]').text()).toBe('لا تغييرات.')
      expect(wrapper.find('span[lang="en"]').text()).toBe('No changes.')
      // The hidden alternative is sized with logical properties only.
      const hidden = wrapper.find('span[lang="ar"]').element.parentElement as HTMLElement
      const hiddenStyle = getComputedStyle(hidden)
      expect(hiddenStyle.inlineSize).toBe('1px')
      expect(hiddenStyle.blockSize).toBe('1px')
    }
    finally {
      wrapper.unmount()
    }
  })
})