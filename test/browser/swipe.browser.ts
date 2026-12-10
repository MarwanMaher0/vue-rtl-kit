/**
 * Real Chromium, real `PointerEvent`s. jsdom has no Pointer Events at all, so
 * this is where pointer capture, `touch-action`, and computed direction are
 * exercised against an actual layout.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { createRtl, edgeSwipe, useSwipe } from '../../src'
import type { SwipeResult, UseSwipeOptions, UseSwipeReturn } from '../../src'
import { attachHost, removeHosts } from './hosts'

interface Point {
  x: number
  y: number
}

function firePointer(el: Element, type: string, at: Point, pointerType = 'touch', pointerId = 1): PointerEvent {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: at.x,
    clientY: at.y,
    pointerId,
    pointerType,
    isPrimary: true,
    button: 0,
    buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
  })
  el.dispatchEvent(event)
  return event
}

/** A straight drag of `steps` moves between two points. */
function drag(el: Element, from: Point, to: Point, options: { steps?: number, pointerType?: string, pointerId?: number } = {}): PointerEvent[] {
  const steps = options.steps ?? 4
  const events = [firePointer(el, 'pointerdown', from, options.pointerType, options.pointerId)]
  for (let index = 1; index <= steps; index++) {
    events.push(firePointer(el, 'pointermove', {
      x: from.x + ((to.x - from.x) * index) / steps,
      y: from.y + ((to.y - from.y) * index) / steps,
    }, options.pointerType, options.pointerId))
  }
  return [...events, firePointer(el, 'pointerup', to, options.pointerType, options.pointerId)]
}

interface Mounted {
  el: HTMLElement
  swipe: UseSwipeReturn
  seen: SwipeResult[]
  wrapper: VueWrapper
}

function mountSwipe(dir: 'ltr' | 'rtl', options: UseSwipeOptions = {}, plugins: unknown[] = []): Mounted {
  const seen: SwipeResult[] = []
  let swipe!: UseSwipeReturn
  const target = ref<HTMLElement | null>(null)
  const host = attachHost(document.createElement('div'))
  host.setAttribute('dir', dir)
  host.setAttribute('lang', dir === 'rtl' ? 'ar' : 'en')

  const wrapper = mount(
    defineComponent({
      setup() {
        swipe = useSwipe(target, { ...options, onSwipe: result => seen.push(result) })
        return () => h('div', {
          ref: target,
          class: 'swipe-surface',
          style: { width: '320px', height: '160px', background: 'transparent' },
        })
      },
    }),
    { attachTo: host, global: { plugins: plugins as never[] } },
  )

  return { el: wrapper.element as HTMLElement, swipe, seen, wrapper }
}

afterEach(() => {
  removeHosts()
  document.documentElement.removeAttribute('dir')
  document.documentElement.removeAttribute('lang')
})

describe('useSwipe in real Chromium', () => {
  it('reports a left swipe as previous and a right swipe as next inside an RTL element', async () => {
    const { el, swipe, seen, wrapper } = mountSwipe('rtl', { dir: 'rtl' })
    try {
      await nextTick()
      expect(window.getComputedStyle(el).direction).toBe('rtl')

      drag(el, { x: 260, y: 80 }, { x: 60, y: 84 })
      expect(swipe.direction.value).toBe('left')
      expect(swipe.logical.value).toBe('prev')
      expect(swipe.lastSwipe.value).toMatchObject({ axis: 'x', physical: 'left', logical: 'prev' })
      expect(swipe.lastSwipe.value!.distance).toBeCloseTo(200, 5)
      expect(swipe.swiping.value).toBe(false)

      drag(el, { x: 60, y: 80 }, { x: 260, y: 84 })
      expect(swipe.direction.value).toBe('right')
      expect(swipe.logical.value).toBe('next')

      expect(seen.map(result => result.logical)).toEqual(['prev', 'next'])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('reports a left swipe as next and a right swipe as previous inside an LTR element', async () => {
    const { el, swipe, seen, wrapper } = mountSwipe('ltr', { dir: 'ltr' })
    try {
      await nextTick()
      expect(window.getComputedStyle(el).direction).toBe('ltr')

      drag(el, { x: 260, y: 80 }, { x: 60, y: 84 })
      expect(swipe.logical.value).toBe('next')

      drag(el, { x: 60, y: 80 }, { x: 260, y: 84 })
      expect(swipe.logical.value).toBe('prev')

      expect(seen.map(result => result.logical)).toEqual(['next', 'prev'])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('keeps vertical gestures physical', async () => {
    const { el, swipe, wrapper } = mountSwipe('rtl', { dir: 'rtl', axis: 'both' })
    try {
      await nextTick()

      drag(el, { x: 160, y: 140 }, { x: 164, y: 20 })
      expect(swipe.direction.value).toBe('up')
      expect(swipe.logical.value).toBe('up')

      drag(el, { x: 160, y: 20 }, { x: 164, y: 140 })
      expect(swipe.direction.value).toBe('down')
      expect(swipe.logical.value).toBe('down')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('tracks the live direction of the app store when no dir is given', async () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
    const { el, swipe, wrapper } = mountSwipe('rtl', {}, [rtl])
    try {
      await nextTick()
      expect(document.documentElement.getAttribute('dir')).toBe('rtl')

      drag(el, { x: 260, y: 80 }, { x: 60, y: 84 })
      expect(swipe.logical.value).toBe('prev')

      rtl.setLocale('en')
      await nextTick()
      drag(el, { x: 260, y: 80 }, { x: 60, y: 84 })
      expect(swipe.direction.value).toBe('left')
      expect(swipe.logical.value).toBe('next')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('sets touch-action while mounted and restores the previous inline value', async () => {
    const host = attachHost(document.createElement('div'))
    const target = ref<HTMLElement | null>(null)
    let swipe!: UseSwipeReturn

    const wrapper = mount(
      defineComponent({
        setup() {
          swipe = useSwipe(target, { axis: 'x' })
          return () => h('div', { ref: target, style: { width: '320px', height: '160px', touchAction: 'pan-x' } })
        },
      }),
      { attachTo: host },
    )

    await nextTick()
    const el = wrapper.element as HTMLElement
    expect(el.style.touchAction).toBe('pan-y')
    expect(window.getComputedStyle(el).touchAction).toBe('pan-y')

    drag(el, { x: 260, y: 80 }, { x: 60, y: 84 })
    expect(swipe.logical.value).toBe('next')

    wrapper.unmount()

    // The element reference outlives the component, and the inline value it
    // had before the composable attached is back.
    expect(el.style.touchAction).toBe('pan-x')
  })

  it('prevents horizontal moves but leaves vertical scrolling alone', async () => {
    const { el, wrapper } = mountSwipe('ltr', { dir: 'ltr', axis: 'x' })
    try {
      await nextTick()

      const down = firePointer(el, 'pointerdown', { x: 160, y: 80 })
      expect(down.defaultPrevented).toBe(false)

      const vertical = firePointer(el, 'pointermove', { x: 164, y: 140 })
      expect(vertical.defaultPrevented).toBe(false)

      const horizontal = firePointer(el, 'pointermove', { x: 260, y: 142 })
      expect(horizontal.defaultPrevented).toBe(true)

      // The decision is per move: after 100 px of horizontal progress a
      // purely vertical move is still left to the browser.
      const verticalAfter = firePointer(el, 'pointermove', { x: 262, y: 170 })
      expect(verticalAfter.defaultPrevented).toBe(false)

      firePointer(el, 'pointerup', { x: 262, y: 170 })
    }
    finally {
      wrapper.unmount()
    }
  })

  it('measures the inline-end edge against the real viewport', () => {
    const viewport = document.documentElement.clientWidth
    expect(viewport).toBeGreaterThan(0)

    // A pull that starts in the middle of the screen is not an edge swipe...
    const middle = viewport / 2
    const pull = [{ x: middle, y: 80, t: 0 }, { x: middle - 150, y: 84, t: 150 }]
    expect(edgeSwipe(pull, { dir: 'ltr', edge: 'end' })).toBeNull()
    expect(edgeSwipe(pull, { dir: 'rtl', edge: 'start' })).toBeNull()

    // ...only one that really starts at the inline-end edge is.
    const fromEdge = [{ x: viewport - 8, y: 80, t: 0 }, { x: viewport - 158, y: 84, t: 150 }]
    expect(edgeSwipe(fromEdge, { dir: 'ltr', edge: 'end' }))
      .toMatchObject({ axis: 'x', edge: 'end', physical: 'left', logical: 'end' })
    expect(edgeSwipe(fromEdge, { dir: 'rtl', edge: 'start' }))
      .toMatchObject({ axis: 'x', edge: 'start', physical: 'left', logical: 'start' })
  })

  it('ignores mouse pointers unless they are enabled', async () => {
    const ignored = mountSwipe('ltr', { dir: 'ltr' })
    try {
      await nextTick()
      drag(ignored.el, { x: 260, y: 80 }, { x: 60, y: 84 }, { pointerType: 'mouse' })
      expect(ignored.seen).toEqual([])
      expect(ignored.swipe.swiping.value).toBe(false)
    }
    finally {
      ignored.wrapper.unmount()
    }

    const enabled = mountSwipe('ltr', { dir: 'ltr', mouse: true })
    try {
      await nextTick()
      drag(enabled.el, { x: 260, y: 80 }, { x: 60, y: 84 }, { pointerType: 'mouse' })
      expect(enabled.seen).toHaveLength(1)
      expect(enabled.swipe.logical.value).toBe('next')
    }
    finally {
      enabled.wrapper.unmount()
    }
  })

  it('drops a cancelled gesture and a second pointer', async () => {
    const { el, swipe, seen, wrapper } = mountSwipe('rtl', { dir: 'rtl' })
    try {
      await nextTick()

      firePointer(el, 'pointerdown', { x: 260, y: 80 })
      firePointer(el, 'pointermove', { x: 160, y: 82 })
      expect(swipe.swiping.value).toBe(true)
      firePointer(el, 'pointercancel', { x: 160, y: 82 })
      expect(swipe.swiping.value).toBe(false)
      expect(seen).toEqual([])

      // Two fingers: nothing is reported until the surface is clear again.
      firePointer(el, 'pointerdown', { x: 260, y: 80 }, 'touch', 1)
      firePointer(el, 'pointerdown', { x: 300, y: 120 }, 'touch', 2)
      expect(swipe.swiping.value).toBe(false)
      firePointer(el, 'pointermove', { x: 60, y: 84 }, 'touch', 1)
      firePointer(el, 'pointerup', { x: 60, y: 84 }, 'touch', 1)
      firePointer(el, 'pointerup', { x: 300, y: 120 }, 'touch', 2)
      expect(seen).toEqual([])

      drag(el, { x: 260, y: 80 }, { x: 60, y: 84 }, { pointerId: 3 })
      expect(seen).toHaveLength(1)
      expect(swipe.logical.value).toBe('prev')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('stops listening after unmount', async () => {
    const { el, seen, wrapper } = mountSwipe('rtl', { dir: 'rtl' })
    await nextTick()
    wrapper.unmount()

    drag(el, { x: 260, y: 80 }, { x: 60, y: 84 })
    expect(seen).toEqual([])
  })
})
