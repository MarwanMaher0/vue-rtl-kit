// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createRtl, MarqueeTrack } from '../src'
import type { Direction } from '../src'

function mockElementRect(element: Element, width: number): void {
  element.getBoundingClientRect = () => ({
    width,
    height: 36,
    top: 0,
    left: 0,
    right: width,
    bottom: 36,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  })
}

describe('MarqueeTrack', () => {
  afterEach(() => {
    document.head.querySelectorAll('style[data-rtl-marquee]').forEach(el => el.remove())
  })

  it('injects keyframes once per document across multiple instances and uses logical properties only', async () => {
    const w1 = mount(MarqueeTrack, {
      props: { dir: 'rtl', label: 'Ticker one', speed: 80 },
      slots: { default: () => [h('span', 'عاجل')] },
    })
    const w2 = mount(MarqueeTrack, {
      props: { dir: 'ltr', label: 'Ticker two' },
      slots: { default: () => [h('span', 'Breaking')] },
    })

    try {
      const styles = document.head.querySelectorAll('style[data-rtl-marquee]')
      expect(styles).toHaveLength(1)
      expect(styles[0]!.textContent).toContain('@keyframes rtl-marquee-left')
      expect(styles[0]!.textContent).toContain('@keyframes rtl-marquee-right')

      const root = w1.get('.rtl-marquee')
      expect(root.attributes('role')).toBe('marquee')
      expect(root.attributes('aria-live')).toBe('off')
      expect(root.attributes('aria-label')).toBe('Ticker one')
      expect(root.attributes('dir')).toBe('rtl')
      expect(root.attributes('data-direction')).toBe('left')

      // Logical properties only in inline styles
      const rootStyle = root.attributes('style') ?? ''
      const trackStyle = w1.get('.rtl-marquee-track').attributes('style') ?? ''
      for (const css of [rootStyle, trackStyle]) {
        expect(css).not.toMatch(/(?:^|;\s*)(?:margin-left|margin-right|padding-left|padding-right|left|right|width)\s*:/)
      }
      expect(rootStyle).toContain('inline-size')
      expect(trackStyle).toContain('inline-size')
    }
    finally {
      w1.unmount()
      w2.unmount()
    }
  })

  it('makes aria-hidden copies unreachable by keyboard: inert attribute plus a tabindex fallback', async () => {
    let observerCallback: ResizeObserverCallback | undefined
    const originalRO = globalThis.ResizeObserver
    globalThis.ResizeObserver = class {
      constructor(cb: ResizeObserverCallback) { observerCallback = cb }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    const wrapper = mount(MarqueeTrack, {
      props: { dir: 'rtl' },
      slots: { default: () => [h('a', { href: '/news' }, 'خبر'), h('button', 'زر'), h('input'), h('span', { tabindex: 0 }, 'x')] },
      attachTo: document.body,
    })
    try {
      mockElementRect(wrapper.get('.rtl-marquee').element, 500)
      mockElementRect(wrapper.get('.rtl-marquee-copy').element, 80)
      observerCallback?.([], {} as ResizeObserver)
      await nextTick()
      const copies = wrapper.findAll('.rtl-marquee-copy')
      expect(copies.length).toBeGreaterThan(1)
      expect(copies[0]!.attributes('inert')).toBeUndefined()
      for (const el of copies[0]!.element.querySelectorAll('a,button,input,[tabindex]')) {
        expect(el.getAttribute('tabindex')).not.toBe('-1')
      }
      for (const copy of copies.slice(1)) {
        expect(copy.attributes('inert')).toBeDefined()
        // jsdom has no inert support, so the fallback must take every focusable out of the tab order.
        for (const el of copy.element.querySelectorAll('a,button,input,[tabindex]')) {
          expect(el.getAttribute('tabindex')).toBe('-1')
        }
      }
    }
    finally {
      wrapper.unmount()
      globalThis.ResizeObserver = originalRO
    }
  })

  it('repeats default slot copies when content is narrower than container and marks copies 1+ aria-hidden', async () => {
    let observerCallback: ResizeObserverCallback | undefined
    const originalRO = globalThis.ResizeObserver
    globalThis.ResizeObserver = class {
      constructor(cb: ResizeObserverCallback) { observerCallback = cb }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }

    const wrapper = mount(MarqueeTrack, {
      props: { dir: 'rtl', gap: 20 },
      slots: {
        default: ({ copy }) => h('span', { class: 'item' }, `خبر ${copy}`),
      },
    })

    try {
      const rootEl = wrapper.get('.rtl-marquee').element
      const firstCopy = wrapper.get('.rtl-marquee-copy').element
      mockElementRect(rootEl, 500)
      mockElementRect(firstCopy, 80)
      observerCallback?.([], {} as ResizeObserver)
      await nextTick()

      // distance = 100, ceil(500 / 100) + 1 = 6 copies
      const copies = wrapper.findAll('.rtl-marquee-copy')
      expect(copies).toHaveLength(6)
      expect(copies[0]!.attributes('aria-hidden')).toBeUndefined()
      for (let i = 1; i < copies.length; i++) {
        expect(copies[i]!.attributes('aria-hidden')).toBe('true')
      }
    }
    finally {
      wrapper.unmount()
      globalThis.ResizeObserver = originalRO
    }
  })

  it('updates direction at runtime and pauses on hover when pauseOnHover is enabled', async () => {
    const dir = ref<Direction>('ltr')
    const wrapper = mount(defineComponent({
      setup() {
        return () => h(MarqueeTrack, { dir: dir.value, pauseOnHover: true }, {
          default: () => h('span', 'Ticker'),
        })
      },
    }))

    try {
      const root = wrapper.get('.rtl-marquee')
      expect(root.attributes('dir')).toBe('ltr')
      expect(root.attributes('data-direction')).toBe('right')
      expect(wrapper.get('.rtl-marquee-track').attributes('style')).toContain('rtl-marquee-right')

      dir.value = 'rtl'
      await nextTick()
      expect(root.attributes('dir')).toBe('rtl')
      expect(root.attributes('data-direction')).toBe('left')
      expect(wrapper.get('.rtl-marquee-track').attributes('style')).toContain('rtl-marquee-left')

      await root.trigger('pointerenter')
      expect(root.attributes('data-paused')).toBe('true')
      await root.trigger('pointerleave')
      expect(root.attributes('data-paused')).toBe('false')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('inherits direction from createRtl store and stops under reduced motion', () => {
    const originalMM = window.matchMedia
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })

    const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
    const wrapper = mount(MarqueeTrack, {
      global: { plugins: [rtl] },
      slots: { default: () => h('span', 'أخبار') },
    })

    try {
      expect(wrapper.get('.rtl-marquee').attributes('dir')).toBe('rtl')
      expect(wrapper.findAll('.rtl-marquee-copy')).toHaveLength(1)
      expect(wrapper.get('.rtl-marquee-track').attributes('style')).toContain('animation: none')
      expect(document.head.querySelectorAll('style[data-rtl-marquee]')).toHaveLength(0)
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
      window.matchMedia = originalMM
    }
  })
})
