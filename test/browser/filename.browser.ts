import { mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { displayFilename, stripBidiControls, useFileName } from '../../src'
import { attachHost, removeHosts } from './hosts'

const BIDI_CONTROL = /[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/u
const SPOOF = 'invoice_\u202Efdp.exe'

afterEach(() => {
  removeHosts()
})

/** The visible characters of `root`, sorted from the left edge to the right edge. */
function visualText(root: Element): string {
  const chars: { char: string, left: number }[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    let offset = 0
    for (const char of node.data) {
      if (!BIDI_CONTROL.test(char)) {
        const range = document.createRange()
        range.setStart(node, offset)
        range.setEnd(node, offset + char.length)
        const rect = range.getBoundingClientRect()
        chars.push({ char, left: rect.left + rect.width / 2 })
      }
      offset += char.length
    }
  }
  return chars.sort((a, b) => a.left - b.left).map(c => c.char).join('')
}

it('shows the real extension last for a spoofed name in an RTL list', async () => {
  const names = [SPOOF, 'تقرير المبيعات.pdf', 'pdf.تقرير.exe', 'photo_\u2067gpj\u2069.scr']
  const List = defineComponent({
    setup() {
      const rows = names.map(name => useFileName(name))
      return () => h('ul', { 'dir': 'rtl', 'lang': 'ar', 'style': 'font: 16px sans-serif; inline-size: 30em; list-style: none' }, rows.map(row =>
        h('li', [
          h('span', { 'class': 'raw' }, row.name.value),
          ' — ',
          h('span', { 'class': 'safe', 'data-risk': String(row.risk.value) }, row.display.value),
        ]),
      ))
    },
  })
  const wrapper = mount(List, { attachTo: attachHost(document.createElement('div')) })
  try {
    const items = [...wrapper.element.querySelectorAll('li')]
    expect(items).toHaveLength(names.length)
    expect(getComputedStyle(items[0]!).direction).toBe('rtl')

    // Unprotected, the override reverses the tail into 'exe.pdf' and the
    // RTL paragraph moves it to the left: the name looks like a PDF.
    const raw = visualText(items[0]!.querySelector('.raw')!)
    expect(raw).toContain('exe.pdf')
    expect(raw.endsWith('.exe')).toBe(false)

    // Through displayFilename the override is gone and '.exe' is the last
    // thing shown, on the right edge, read left to right.
    const safe = items[0]!.querySelector('.safe')!
    expect(safe.textContent).toBe(displayFilename(SPOOF))
    expect(safe.getAttribute('data-risk')).toBe('true')
    expect(visualText(safe)).toBe('invoice_fdp.exe')

    // An Arabic base keeps its own right-to-left order; the extension still ends the name.
    const arabic = items[1]!.querySelector('.safe')!
    expect(arabic.getAttribute('data-risk')).toBe('false')
    expect(visualText(arabic)).toMatch(/\.pdf$/)
    expect(visualText(arabic).slice(0, -4)).toBe([...'تقرير المبيعات'].reverse().join(''))

    // Mixed scripts without any control: unprotected, the first Latin run
    // takes the left edge in RTL; isolated, the real extension is on the right.
    const mixedRaw = visualText(items[2]!.querySelector('.raw')!)
    expect(mixedRaw.endsWith('exe')).toBe(false)
    const mixed = items[2]!.querySelector('.safe')!
    expect(mixed.getAttribute('data-risk')).toBe('true')
    expect(visualText(mixed)).toMatch(/\.exe$/)

    // A right-to-left isolate inside the base is removed too.
    const isolated = items[3]!.querySelector('.safe')!
    expect(visualText(isolated)).toBe('photo_gpj.scr')

    // Every rendered extension sits at the right edge of its name.
    for (const [index, item] of items.entries()) {
      const node = item.querySelector('.safe')!
      const shown = stripBidiControls(node.textContent!)
      const ext = shown.slice(shown.lastIndexOf('.'))
      expect({ index, tail: visualText(node).slice(-ext.length) }).toEqual({ index, tail: ext })
    }
  }
  finally {
    wrapper.unmount()
  }
})
