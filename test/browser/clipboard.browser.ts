import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, withDirectives } from 'vue'
import { copyText, sanitizeOnCopy, vCopy } from '../../src'
import { attachHost, removeHosts } from './hosts'

const mixed = 'طَلَب \u2066INV-42\u2069 — الإصدار \u200Ev1.2.3'
const plain = 'طَلَب INV-42 — الإصدار v1.2.3'

describe('bidirectional text on the real Chromium clipboard', () => {
  afterEach(removeHosts)

  it('copies an RTL button’s mixed Arabic/Latin text in logical order without its display controls', async () => {
    const wrapper = mount(defineComponent({
      render: () => withDirectives(h('button', { dir: 'rtl', lang: 'ar' }, mixed), [[vCopy]]),
    }), { attachTo: attachHost(document.createElement('div')) })
    try {
      const button = wrapper.get('button').element
      button.focus()
      button.click()
      await expect.poll(() => button.dataset.copied).toBe('true')
      expect(await navigator.clipboard.readText()).toBe(plain)
      expect(button.textContent).toBe(mixed)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('reads both plain and RTL-tagged HTML back from the same clipboard item', async () => {
    const button = attachHost(document.createElement('button'))
    button.textContent = 'نسخ'
    button.focus() // Clipboard permission is granted, but the document must also be focused.
    expect(await copyText(`${mixed} <em>A&B</em>`, { html: true })).toBe(true)
    const items = await navigator.clipboard.read()
    expect(items).toHaveLength(1)
    const item = items[0]!
    expect(item.types).toEqual(expect.arrayContaining(['text/plain', 'text/html']))
    const text = `${plain} <em>A&B</em>`
    expect(await (await item.getType('text/plain')).text()).toBe(text)
    const html = await (await item.getType('text/html')).text()
    const parsed = new DOMParser().parseFromString(html, 'text/html')
    expect(parsed.querySelector('span[dir="rtl"]')?.textContent).toBe(text)
    expect(parsed.querySelector('em')).toBeNull()
  })

  it('sanitizes a native copy of only the selected substring until unsubscribed', async () => {
    const field = attachHost(document.createElement('textarea'))
    field.dir = 'rtl'
    field.value = `(${mixed})`
    await userEvent.click(field, { timeout: 5000 }) // execCommand needs a real user gesture.
    field.setSelectionRange(1, field.value.length - 1)
    const cleanup = sanitizeOnCopy(field)
    try {
      expect(document.execCommand('copy')).toBe(true)
      expect(await navigator.clipboard.readText()).toBe(plain)
    }
    finally {
      cleanup()
    }
    expect(document.execCommand('copy')).toBe(true)
    expect(await navigator.clipboard.readText()).toBe(mixed)
  })
})
