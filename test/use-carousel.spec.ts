import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { carouselBounds, carouselNext, useCarousel } from '../src'
import type { UseCarouselOptions, UseCarouselReturn } from '../src'

function setup(options: UseCarouselOptions): { carousel: UseCarouselReturn, root: HTMLElement, unmount: () => void } {
  let carousel!: UseCarouselReturn
  const wrapper = mount(defineComponent({
    setup() {
      carousel = useCarousel(options)
      return () => h('div', { ...carousel.rootProps, tabindex: -1 })
    },
  }), { attachTo: document.body })
  return { carousel, root: wrapper.element as HTMLElement, unmount: () => wrapper.unmount() }
}

function setVisibility(state: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('useCarousel', () => {
  it('steps toward the inline end, clamps, and mirrors the offset when dir flips', async () => {
    const index = ref(0)
    const dir = ref<'ltr' | 'rtl'>('ltr')
    const { carousel, unmount } = setup({
      index,
      count: () => 5,
      perView: () => 2,
      dir,
      slideSize: () => 100,
      gap: () => 10,
      label: () => 'Featured',
    })
    try {
      expect(carouselBounds({ count: 5, perView: 2 })).toEqual({ maxIndex: 3, pageCount: 3 })
      expect(carousel.dir.value).toBe('ltr')
      expect([carousel.canPrev.value, carousel.canNext.value]).toEqual([false, true])
      expect(carousel.offset.value).toBe(0)
      expect(carousel.aria.value.region).toEqual({
        role: 'group',
        'aria-roledescription': 'carousel',
        'aria-label': 'Featured',
      })

      carousel.next()
      expect(index.value).toBe(1)
      expect(carousel.offset.value).toBe(110)
      carousel.prev()
      expect(index.value).toBe(0)
      carousel.prev()
      expect(index.value).toBe(0)
      expect(carousel.canPrev.value).toBe(false)

      carousel.goTo(99)
      expect(index.value).toBe(3)
      expect(carousel.canNext.value).toBe(false)
      expect(carousel.offset.value).toBe(330)
      carousel.goTo(-4)
      expect(index.value).toBe(0)
      carousel.goTo(NaN)
      expect(index.value).toBe(0)
      carousel.goTo(2.9)
      expect(index.value).toBe(2)

      carousel.goTo(carouselNext({ index: index.value, count: 5, perView: 2, step: 'last' }).index)
      expect(index.value).toBe(3)
      carousel.goTo(carouselNext({ index: index.value, count: 5, perView: 2, step: 'first' }).index)
      expect(index.value).toBe(0)
      carousel.goTo(carouselNext({ index: index.value, count: 5, perView: 2, step: 2 }).index)
      expect(index.value).toBe(2)

      dir.value = 'rtl'
      await nextTick()
      expect(carousel.dir.value).toBe('rtl')
      expect(carousel.offset.value).toBe(-220)

      const { slide } = carousel.aria.value
      expect(slide(2)['aria-hidden']).toBeUndefined()
      expect(slide(3)['aria-hidden']).toBeUndefined()
      expect(slide(1)['aria-hidden']).toBe(true)
    }
    finally {
      unmount()
    }
  })

  it('wraps around when loop is true and reports both directions as available', () => {
    const index = ref(3)
    const { carousel, unmount } = setup({ index, count: () => 5, perView: () => 2, loop: () => true })
    try {
      expect([carousel.canPrev.value, carousel.canNext.value]).toEqual([true, true])
      carousel.next()
      expect(index.value).toBe(0)
      carousel.prev()
      expect(index.value).toBe(3)
    }
    finally {
      unmount()
    }
  })

  it('maps keys through rootProps, swapping the arrows in RTL', async () => {
    const index = ref(1)
    const dir = ref<'ltr' | 'rtl'>('ltr')
    const { carousel, root, unmount } = setup({ index, count: () => 5, dir })
    try {
      const press = (key: string, init: KeyboardEventInit = {}): boolean => {
        const event = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true, ...init })
        root.dispatchEvent(event)
        return event.defaultPrevented
      }

      for (const option of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey', 'isComposing'] as const) {
        expect(press('ArrowRight', { [option]: true })).toBe(false)
      }
      expect(press('a')).toBe(false)
      expect(index.value).toBe(1)

      expect(press('ArrowRight')).toBe(true)
      expect(index.value).toBe(2)
      expect(press('ArrowLeft')).toBe(true)
      expect(index.value).toBe(1)
      expect(press('End')).toBe(true)
      expect(index.value).toBe(4)
      expect(press('Home')).toBe(true)
      expect(index.value).toBe(0)

      dir.value = 'rtl'
      await nextTick()
      expect(press('ArrowLeft')).toBe(true)
      expect(index.value).toBe(1)
      expect(press('ArrowRight')).toBe(true)
      expect(index.value).toBe(0)

      const canceled = new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true })
      canceled.preventDefault()
      root.dispatchEvent(canceled)
      expect(index.value).toBe(0)
      expect(carousel.index.value).toBe(0)
    }
    finally {
      unmount()
    }
  })

  it('pulls the model back into range when the slide count shrinks or perView grows', async () => {
    const index = ref(4)
    const count = ref(6)
    const perView = ref(1)
    const { carousel, unmount } = setup({ index, count, perView })
    try {
      expect(carousel.index.value).toBe(4)
      count.value = 3
      await nextTick()
      expect(index.value).toBe(2)
      expect(carousel.index.value).toBe(2)

      perView.value = 4
      await nextTick()
      expect(index.value).toBe(0)

      count.value = 0
      await nextTick()
      expect(index.value).toBe(0)
      expect(carouselBounds({ count: 0, perView: 1 })).toEqual({ maxIndex: 0, pageCount: 0 })
      expect([carousel.canPrev.value, carousel.canNext.value]).toEqual([false, false])
      expect(carousel.offset.value).toBe(0)
    }
    finally {
      unmount()
    }
  })

  it('supports a controlled model through onIndexChange', () => {
    const index = ref(0)
    const changed = vi.fn()
    const { carousel, unmount } = setup({ index, count: () => 4, onIndexChange: changed })
    try {
      carousel.next()
      expect(changed).toHaveBeenCalledWith(1)
      expect(index.value).toBe(0)
      expect(carousel.index.value).toBe(0)
    }
    finally {
      unmount()
    }
  })
})

describe('useCarousel autoplay', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    setVisibility('visible')
    vi.useRealTimers()
  })

  it('advances on an interval and pauses on hover, focus and a hidden tab', async () => {
    const index = ref(0)
    const { carousel, root, unmount } = setup({
      index,
      count: () => 4,
      loop: () => true,
      autoplay: () => ({ interval: 1000 }),
    })
    try {
      expect(carousel.isPlaying.value).toBe(true)

      await vi.advanceTimersByTimeAsync(1000)
      expect(index.value).toBe(1)
      await vi.advanceTimersByTimeAsync(2000)
      expect(index.value).toBe(3)

      root.dispatchEvent(new Event('pointerenter'))
      await nextTick()
      expect(carousel.isPlaying.value).toBe(false)
      await vi.advanceTimersByTimeAsync(5000)
      expect(index.value).toBe(3)

      root.dispatchEvent(new Event('pointerleave'))
      await nextTick()
      expect(carousel.isPlaying.value).toBe(true)

      root.dispatchEvent(new FocusEvent('focusin'))
      await nextTick()
      expect(carousel.isPlaying.value).toBe(false)

      // Focus moving to another control inside the carousel keeps it paused.
      root.dispatchEvent(new FocusEvent('focusout', { relatedTarget: root }))
      root.dispatchEvent(new FocusEvent('focusin'))
      await nextTick()
      expect(carousel.isPlaying.value).toBe(false)

      root.dispatchEvent(new FocusEvent('focusout', { relatedTarget: document.body }))
      await nextTick()
      expect(carousel.isPlaying.value).toBe(true)

      setVisibility('hidden')
      await nextTick()
      expect(carousel.isPlaying.value).toBe(false)
      await vi.advanceTimersByTimeAsync(5000)
      expect(index.value).toBe(3)

      setVisibility('visible')
      await nextTick()
      expect(carousel.isPlaying.value).toBe(true)
      await vi.advanceTimersByTimeAsync(1000)
      expect(index.value).toBe(0)
    }
    finally {
      unmount()
    }
  })

  it('never starts under reduced motion or without an autoplay option', async () => {
    const reduced = setup({ index: ref(0), count: () => 4, loop: true, autoplay: true, prefersReducedMotion: true })
    const off = setup({ index: ref(0), count: () => 4, loop: true })
    try {
      expect(reduced.carousel.isPlaying.value).toBe(false)
      expect(off.carousel.isPlaying.value).toBe(false)
      expect(vi.getTimerCount()).toBe(0)
      await vi.advanceTimersByTimeAsync(10_000)
      expect(vi.getTimerCount()).toBe(0)
    }
    finally {
      reduced.unmount()
      off.unmount()
    }
  })

  it('honors pauseOnHover and pauseOnFocus opt-outs', async () => {
    const index = ref(0)
    const { carousel, root, unmount } = setup({
      index,
      count: () => 4,
      loop: () => true,
      autoplay: () => ({ interval: 500, pauseOnHover: false, pauseOnFocus: false }),
    })
    try {
      root.dispatchEvent(new Event('pointerenter'))
      root.dispatchEvent(new FocusEvent('focusin'))
      await nextTick()
      expect(carousel.isPlaying.value).toBe(true)
      await vi.advanceTimersByTimeAsync(500)
      expect(index.value).toBe(1)
    }
    finally {
      unmount()
    }
  })

  it('stops when there is nowhere to move and releases timers and listeners on unmount', async () => {
    const index = ref(0)
    const count = ref(4)
    const remove = vi.spyOn(document, 'removeEventListener')
    const { carousel, unmount } = setup({ index, count, loop: () => true, autoplay: () => ({ interval: 200 }) })
    try {
      expect(carousel.isPlaying.value).toBe(true)
      count.value = 1
      await nextTick()
      expect(carousel.isPlaying.value).toBe(false)
      expect(vi.getTimerCount()).toBe(0)

      count.value = 3
      await nextTick()
      expect(carousel.isPlaying.value).toBe(true)
      expect(vi.getTimerCount()).toBe(1)

      unmount()
      expect(vi.getTimerCount()).toBe(0)
      expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
    }
    finally {
      remove.mockRestore()
      unmount()
    }
  })
})
