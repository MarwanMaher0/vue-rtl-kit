import { cdp } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { MarqueeTrack } from '../../src'
import { attachHost, removeHosts } from './hosts'

interface CdpSession {
  send: (method: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>>
}

function waitFrames(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

describe('MarqueeTrack in real Chromium', () => {
  afterEach(async () => {
    removeHosts()
    document.head.querySelectorAll('style[data-rtl-marquee]').forEach(el => el.remove())
    const session = cdp() as unknown as CdpSession
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }],
    })
  })

  it('moves toward the left edge in dir=rtl, flips on runtime dir change, and fills narrow content', async () => {
    const host = attachHost(document.createElement('section'))
    host.style.inlineSize = '400px'
    host.style.marginBlockStart = '40px'
    const dir = ref<'ltr' | 'rtl'>('rtl')

    const wrapper = mount(defineComponent({
      setup() {
        return () => h(MarqueeTrack, {
          dir: dir.value,
          speed: 120,
          gap: 20,
          label: 'شريط الأخبار',
        }, {
          default: () => h('span', {
            style: { display: 'inline-block', inlineSize: '100px', whiteSpace: 'nowrap' },
          }, 'خبر عاجل'),
        })
      },
    }), { attachTo: host })

    try {
      await nextTick()
      await nextTick()

      const root = wrapper.get('.rtl-marquee').element as HTMLElement
      const track = wrapper.get('.rtl-marquee-track').element as HTMLElement
      const copies = root.querySelectorAll('.rtl-marquee-copy')

      // Narrow content (100px + 20px gap = 120px) inside 400px container: ceil(400 / 120) + 1 = 5 copies
      expect(copies.length).toBeGreaterThanOrEqual(5)
      expect(copies[0]!.getAttribute('aria-hidden')).toBeNull()
      expect(copies[1]!.getAttribute('aria-hidden')).toBe('true')
      expect(getComputedStyle(root).direction).toBe('rtl')
      expect(getComputedStyle(track).animationName).toBe('rtl-marquee-left')
      expect(document.head.querySelectorAll('style[data-rtl-marquee]')).toHaveLength(1)

      const x0 = track.getBoundingClientRect().left
      await waitFrames(250)
      const x1 = track.getBoundingClientRect().left

      // In dir="rtl", the track moves toward the left edge (bounding rect left decreases)
      expect(x1).toBeLessThan(x0 - 2)

      // Flip dir at runtime to ltr: track switches to moving rightward
      dir.value = 'ltr'
      await nextTick()
      await nextTick()
      expect(getComputedStyle(root).direction).toBe('ltr')
      expect(getComputedStyle(track).animationName).toBe('rtl-marquee-right')

      const ltr0 = track.getBoundingClientRect().left
      await waitFrames(250)
      const ltr1 = track.getBoundingClientRect().left
      expect(ltr1).toBeGreaterThan(ltr0 + 2)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('stops moving under prefers-reduced-motion: reduce', async () => {
    const session = cdp() as unknown as CdpSession
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })

    const host = attachHost(document.createElement('section'))
    host.style.inlineSize = '400px'
    host.style.marginBlockStart = '40px'

    const wrapper = mount(MarqueeTrack, {
      props: { dir: 'rtl', speed: 120, label: 'Reduced motion ticker' },
      slots: {
        default: () => h('span', {
          style: { display: 'inline-block', inlineSize: '120px', whiteSpace: 'nowrap' },
        }, 'خبر عاجل'),
      },
      attachTo: host,
    })

    try {
      await nextTick()
      await nextTick()

      const track = wrapper.get('.rtl-marquee-track').element as HTMLElement
      expect(wrapper.findAll('.rtl-marquee-copy')).toHaveLength(1)
      expect(getComputedStyle(track).animationName).toBe('none')

      const x0 = track.getBoundingClientRect().left
      await waitFrames(250)
      const x1 = track.getBoundingClientRect().left
      expect(x1).toBe(x0)
    }
    finally {
      wrapper.unmount()
    }
  })
})
