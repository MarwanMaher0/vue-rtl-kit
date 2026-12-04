import { afterEach, expect, it } from 'vitest'
import { createApp, h, ref } from 'vue'
import { useAlphabetIndex } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('jumps to the block start and nearest inline edge in a real RTL scroller', () => {
  const host = attachHost(document.createElement('div'))
  const app = createApp({
    setup() {
      const scroller = ref<HTMLElement | null>(null)
      const { sections, letters, scrollTo } = useAlphabetIndex(['أحمد', 'بدر', 'سارة'], {
        sectionElement: letter => scroller.value?.querySelector(`[data-index-letter="${letter}"]`),
      })
      return () => h('div', { dir: 'rtl', lang: 'ar' }, [
        h('nav', letters.value.map(({ letter, enabled }) => h('button', {
          type: 'button', disabled: !enabled, 'data-jump': letter, onClick: () => scrollTo(letter),
        }, letter))),
        h('div', {
          ref: scroller,
          class: 'scroller',
          style: { inlineSize: '200px', blockSize: '80px', overflow: 'auto', scrollbarWidth: 'none' },
        }, sections.value.map(({ letter, items }, index) => h('section', {
          'data-index-letter': letter,
          style: { marginInlineStart: `${index * 180}px`, inlineSize: '120px', blockSize: '120px' },
        }, items[0]))),
      ])
    },
  })
  app.mount(host)
  try {
    const scroller = host.querySelector<HTMLElement>('.scroller')!
    const target = host.querySelector('[data-index-letter="ب"]')!
    const button = host.querySelector<HTMLButtonElement>('[data-jump="ب"]')!
    expect(getComputedStyle(scroller).direction).toBe('rtl')
    expect(host.querySelector<HTMLButtonElement>('[data-jump="ت"]')!.disabled).toBe(true)
    expect(scroller.scrollLeft).toBe(0)
    expect(scroller.scrollTop).toBe(0)

    button.click()

    expect(scroller.scrollLeft).toBeCloseTo(-100, 0)
    expect(scroller.scrollTop).toBeCloseTo(120, 0)
    expect(target.getBoundingClientRect().top).toBeCloseTo(scroller.getBoundingClientRect().top, 0)
    expect(target.getBoundingClientRect().left).toBeCloseTo(scroller.getBoundingClientRect().left, 0)
  }
  finally {
    app.unmount()
  }
})
