/**
 * `useSwipe` against synthetic events.
 *
 * jsdom ships no `PointerEvent`, so the pointer-path tests install a minimal
 * stand-in on `globalThis` before the composable attaches, and the touch-path
 * tests delete it again to exercise the fallback. Element pointer capture is
 * stubbed because jsdom implements neither `setPointerCapture` nor
 * `releasePointerCapture`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createRtl } from '../src/core'
import { useSwipe } from '../src/swipe'
import type { SwipeResult, UseSwipeOptions, UseSwipeReturn } from '../src/swipe'

interface PointerInit {
  x: number
  y: number
  t: number
  pointerId?: number
  pointerType?: string
  button?: number
}

class FakePointerEvent extends MouseEvent {
  pointerId: number
  pointerType: string

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init)
    this.pointerId = init.pointerId ?? 1
    this.pointerType = init.pointerType ?? 'touch'
  }
}

const hadPointerEvent = 'PointerEvent' in globalThis
const originalPointerEvent = (globalThis as { PointerEvent?: unknown }).PointerEvent

function usePointerEvents(): void {
  ;(globalThis as { PointerEvent?: unknown }).PointerEvent = FakePointerEvent
}

function dropPointerEvents(): void {
  if (hadPointerEvent) (globalThis as { PointerEvent?: unknown }).PointerEvent = originalPointerEvent
  else delete (globalThis as { PointerEvent?: unknown }).PointerEvent
}

function withTime<T extends Event>(event: T, t: number): T {
  Object.defineProperty(event, 'timeStamp', { value: t })
  return event
}

function firePointer(el: HTMLElement, type: string, init: PointerInit): Event {
  const event = withTime(new FakePointerEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: init.x,
    clientY: init.y,
    button: init.button ?? 0,
    pointerId: init.pointerId ?? 1,
    pointerType: init.pointerType ?? 'touch',
  }), init.t)
  el.dispatchEvent(event)
  return event
}

interface FakeTouch {
  identifier: number
  clientX: number
  clientY: number
}

function touchList(items: FakeTouch[]): TouchList {
  return {
    length: items.length,
    item: (index: number) => items[index] ?? null,
  } as unknown as TouchList
}

function fireTouch(el: HTMLElement, type: string, touches: FakeTouch[], changed: FakeTouch[], t: number): Event {
  const event = withTime(new Event(type, { bubbles: true, cancelable: true }), t) as Event & {
    touches: TouchList
    changedTouches: TouchList
  }
  Object.defineProperty(event, 'touches', { value: touchList(touches) })
  Object.defineProperty(event, 'changedTouches', { value: touchList(changed) })
  el.dispatchEvent(event)
  return event
}

function createTarget(): HTMLElement & { capture: ReturnType<typeof vi.fn>, release: ReturnType<typeof vi.fn> } {
  const el = document.createElement('div') as unknown as HTMLElement & {
    capture: ReturnType<typeof vi.fn>
    release: ReturnType<typeof vi.fn>
  }
  el.capture = vi.fn()
  el.release = vi.fn()
  Object.defineProperty(el, 'setPointerCapture', { value: el.capture })
  Object.defineProperty(el, 'releasePointerCapture', { value: el.release })
  document.body.appendChild(el)
  return el
}

interface Harness {
  el: ReturnType<typeof createTarget>
  swipe: UseSwipeReturn
  onSwipe: ReturnType<typeof vi.fn>
  stop: () => void
}

function harness(options: UseSwipeOptions = {}): Harness {
  const el = createTarget()
  const target = ref<HTMLElement | null>(el)
  const onSwipe = vi.fn<(swipe: SwipeResult) => void>()
  const scope = effectScope()
  const swipe = scope.run(() => useSwipe(target, { ...options, onSwipe }))!
  return { el, swipe, onSwipe, stop: () => scope.stop() }
}

afterEach(() => {
  dropPointerEvents()
  document.body.innerHTML = ''
})

describe('useSwipe with pointer events', () => {
  it('captures the pointer and reports a swipe in both physical and logical terms', () => {
    usePointerEvents()
    const { el, swipe, onSwipe, stop } = harness({ dir: 'rtl' })

    firePointer(el, 'pointerdown', { x: 200, y: 100, t: 0, pointerId: 7 })
    expect(el.capture).toHaveBeenCalledWith(7)
    expect(swipe.swiping.value).toBe(true)
    expect(swipe.deltaX.value).toBe(0)

    firePointer(el, 'pointermove', { x: 140, y: 104, t: 60, pointerId: 7 })
    expect(swipe.deltaX.value).toBe(-60)
    expect(swipe.deltaY.value).toBe(4)
    expect(swipe.swiping.value).toBe(true)

    firePointer(el, 'pointerup', { x: 100, y: 104, t: 120, pointerId: 7 })

    expect(swipe.swiping.value).toBe(false)
    expect(swipe.deltaX.value).toBe(0)
    expect(swipe.deltaY.value).toBe(0)
    expect(swipe.direction.value).toBe('left')
    // RTL: a left swipe is "previous", not "next".
    expect(swipe.logical.value).toBe('prev')
    expect(swipe.lastSwipe.value).toEqual({
      axis: 'x',
      physical: 'left',
      logical: 'prev',
      distance: 100,
      velocity: 100 / 120,
    })
    expect(onSwipe).toHaveBeenCalledTimes(1)
    expect(onSwipe).toHaveBeenCalledWith(swipe.lastSwipe.value)

    stop()
  })

  it('maps the same gesture to "next" in LTR', () => {
    usePointerEvents()
    const { el, swipe, stop } = harness({ dir: 'ltr' })

    firePointer(el, 'pointerdown', { x: 200, y: 100, t: 0 })
    firePointer(el, 'pointerup', { x: 80, y: 102, t: 100 })

    expect(swipe.direction.value).toBe('left')
    expect(swipe.logical.value).toBe('next')
    stop()
  })

  it('ignores a cancelled gesture', () => {
    usePointerEvents()
    const { el, swipe, onSwipe, stop } = harness({ dir: 'ltr' })

    firePointer(el, 'pointerdown', { x: 200, y: 100, t: 0 })
    firePointer(el, 'pointermove', { x: 120, y: 100, t: 50 })
    expect(swipe.swiping.value).toBe(true)

    firePointer(el, 'pointercancel', { x: 120, y: 100, t: 60 })

    expect(swipe.swiping.value).toBe(false)
    expect(swipe.deltaX.value).toBe(0)
    expect(swipe.lastSwipe.value).toBeNull()
    expect(onSwipe).not.toHaveBeenCalled()

    // The next gesture still works.
    firePointer(el, 'pointerdown', { x: 200, y: 100, t: 100 })
    firePointer(el, 'pointerup', { x: 80, y: 100, t: 200 })
    expect(onSwipe).toHaveBeenCalledTimes(1)

    stop()
  })

  it('ignores multi-touch gestures and recovers once every pointer is released', () => {
    usePointerEvents()
    const { el, swipe, onSwipe, stop } = harness({ dir: 'ltr' })

    firePointer(el, 'pointerdown', { x: 200, y: 100, t: 0, pointerId: 1 })
    firePointer(el, 'pointerdown', { x: 260, y: 120, t: 10, pointerId: 2 })
    expect(swipe.swiping.value).toBe(false)

    firePointer(el, 'pointermove', { x: 100, y: 100, t: 40, pointerId: 1 })
    firePointer(el, 'pointerup', { x: 100, y: 100, t: 60, pointerId: 1 })
    firePointer(el, 'pointerup', { x: 180, y: 120, t: 70, pointerId: 2 })
    expect(onSwipe).not.toHaveBeenCalled()
    expect(swipe.lastSwipe.value).toBeNull()

    // A single pointer again is a swipe.
    firePointer(el, 'pointerdown', { x: 200, y: 100, t: 100, pointerId: 3 })
    firePointer(el, 'pointerup', { x: 90, y: 100, t: 180, pointerId: 3 })
    expect(onSwipe).toHaveBeenCalledTimes(1)
    expect(swipe.direction.value).toBe('left')

    stop()
  })

  it('ignores the mouse unless it is enabled', () => {
    usePointerEvents()
    const ignored = harness({ dir: 'ltr' })
    firePointer(ignored.el, 'pointerdown', { x: 200, y: 100, t: 0, pointerType: 'mouse' })
    firePointer(ignored.el, 'pointerup', { x: 80, y: 100, t: 100, pointerType: 'mouse' })
    expect(ignored.onSwipe).not.toHaveBeenCalled()
    expect(ignored.swipe.swiping.value).toBe(false)
    ignored.stop()

    const enabled = harness({ dir: 'ltr', mouse: true })
    firePointer(enabled.el, 'pointerdown', { x: 200, y: 100, t: 0, pointerType: 'mouse' })
    firePointer(enabled.el, 'pointerup', { x: 80, y: 100, t: 100, pointerType: 'mouse' })
    expect(enabled.onSwipe).toHaveBeenCalledTimes(1)
    expect(enabled.swipe.logical.value).toBe('next')
    enabled.stop()

    // A non-primary mouse button never starts a gesture.
    const secondary = harness({ dir: 'ltr', mouse: true })
    firePointer(secondary.el, 'pointerdown', { x: 200, y: 100, t: 0, pointerType: 'mouse', button: 2 })
    firePointer(secondary.el, 'pointerup', { x: 80, y: 100, t: 100, pointerType: 'mouse', button: 2 })
    expect(secondary.onSwipe).not.toHaveBeenCalled()
    secondary.stop()
  })

  it('ignores moves and releases from another pointer', () => {
    usePointerEvents()
    const { el, swipe, onSwipe, stop } = harness({ dir: 'ltr' })

    firePointer(el, 'pointerdown', { x: 200, y: 100, t: 0, pointerId: 1 })
    firePointer(el, 'pointermove', { x: 20, y: 20, t: 20, pointerId: 9 })
    firePointer(el, 'pointerup', { x: 20, y: 20, t: 40, pointerId: 9 })
    expect(swipe.deltaX.value).toBe(0)
    expect(swipe.swiping.value).toBe(true)
    expect(onSwipe).not.toHaveBeenCalled()

    firePointer(el, 'pointerup', { x: 120, y: 100, t: 100, pointerId: 1 })
    expect(onSwipe).toHaveBeenCalledTimes(1)
    stop()
  })

  it('only reports swipes along the configured axis', () => {
    usePointerEvents()
    const { el, swipe, onSwipe, stop } = harness({ dir: 'ltr', axis: 'x' })

    firePointer(el, 'pointerdown', { x: 100, y: 100, t: 0 })
    firePointer(el, 'pointerup', { x: 104, y: 220, t: 100 })
    expect(onSwipe).not.toHaveBeenCalled()
    expect(swipe.lastSwipe.value).toBeNull()

    firePointer(el, 'pointerdown', { x: 100, y: 100, t: 200 })
    firePointer(el, 'pointerup', { x: 220, y: 104, t: 300 })
    expect(onSwipe).toHaveBeenCalledTimes(1)
    expect(swipe.direction.value).toBe('right')
    stop()
  })

  it('decides preventDefault per move, not from the cumulative deltas, on axis x', () => {
    usePointerEvents()
    const { el, stop } = harness({ dir: 'ltr', axis: 'x' })

    firePointer(el, 'pointerdown', { x: 200, y: 100, t: 0 })
    const horizontal = firePointer(el, 'pointermove', { x: 100, y: 100, t: 40 })
    expect(horizontal.defaultPrevented).toBe(true)

    // The gesture has travelled 100 px horizontally, but this move is purely
    // vertical: it belongs to the page, not to the carousel.
    const vertical = firePointer(el, 'pointermove', { x: 100, y: 150, t: 80 })
    expect(vertical.defaultPrevented).toBe(false)

    // A horizontal move is still prevented after the vertical detour.
    const again = firePointer(el, 'pointermove', { x: 60, y: 152, t: 120 })
    expect(again.defaultPrevented).toBe(true)

    stop()
  })

  it('decides preventDefault per move, not from the cumulative deltas, on axis y', () => {
    usePointerEvents()
    const { el, stop } = harness({ dir: 'ltr', axis: 'y' })

    firePointer(el, 'pointerdown', { x: 100, y: 100, t: 0 })
    const vertical = firePointer(el, 'pointermove', { x: 100, y: 200, t: 40 })
    expect(vertical.defaultPrevented).toBe(true)

    // 100 px of vertical progress so far, but this move is purely horizontal.
    const horizontal = firePointer(el, 'pointermove', { x: 140, y: 200, t: 80 })
    expect(horizontal.defaultPrevented).toBe(false)

    const again = firePointer(el, 'pointermove', { x: 142, y: 260, t: 120 })
    expect(again.defaultPrevented).toBe(true)

    stop()
  })

  it('prevents every move on axis both', () => {
    usePointerEvents()
    const { el, stop } = harness({ dir: 'ltr', axis: 'both' })

    firePointer(el, 'pointerdown', { x: 200, y: 100, t: 0 })
    expect(firePointer(el, 'pointermove', { x: 100, y: 100, t: 40 }).defaultPrevented).toBe(true)
    expect(firePointer(el, 'pointermove', { x: 100, y: 150, t: 80 }).defaultPrevented).toBe(true)
    expect(firePointer(el, 'pointermove', { x: 140, y: 152, t: 120 }).defaultPrevented).toBe(true)

    stop()
  })

  it('honours threshold, velocity and maxAngle options', () => {
    usePointerEvents()
    const strict = harness({ dir: 'ltr', threshold: 200 })
    firePointer(strict.el, 'pointerdown', { x: 200, y: 100, t: 0 })
    firePointer(strict.el, 'pointerup', { x: 100, y: 100, t: 100 })
    expect(strict.onSwipe).not.toHaveBeenCalled()
    strict.stop()

    const slow = harness({ dir: 'ltr', velocity: 5 })
    firePointer(slow.el, 'pointerdown', { x: 200, y: 100, t: 0 })
    firePointer(slow.el, 'pointerup', { x: 100, y: 100, t: 1000 })
    expect(slow.onSwipe).not.toHaveBeenCalled()
    slow.stop()

    const diagonal = harness({ dir: 'ltr', maxAngle: 5 })
    firePointer(diagonal.el, 'pointerdown', { x: 200, y: 100, t: 0 })
    firePointer(diagonal.el, 'pointerup', { x: 100, y: 180, t: 100 })
    expect(diagonal.onSwipe).not.toHaveBeenCalled()
    diagonal.stop()
  })
})

describe('useSwipe with touch events', () => {
  const touch = (identifier: number, x: number, y: number): FakeTouch => ({ identifier, clientX: x, clientY: y })

  it('falls back to touch events when Pointer Events are missing', () => {
    dropPointerEvents()
    const { el, swipe, onSwipe, stop } = harness({ dir: 'rtl' })

    fireTouch(el, 'touchstart', [touch(0, 200, 100)], [touch(0, 200, 100)], 0)
    expect(swipe.swiping.value).toBe(true)

    fireTouch(el, 'touchmove', [touch(0, 140, 104)], [touch(0, 140, 104)], 60)
    expect(swipe.deltaX.value).toBe(-60)

    fireTouch(el, 'touchend', [], [touch(0, 100, 104)], 120)

    expect(onSwipe).toHaveBeenCalledTimes(1)
    expect(swipe.direction.value).toBe('left')
    expect(swipe.logical.value).toBe('prev')
    expect(swipe.swiping.value).toBe(false)
    stop()
  })

  it('ignores a second finger and recovers when the surface is clear', () => {
    dropPointerEvents()
    const { el, swipe, onSwipe, stop } = harness({ dir: 'ltr' })

    fireTouch(el, 'touchstart', [touch(0, 200, 100)], [touch(0, 200, 100)], 0)
    fireTouch(el, 'touchstart', [touch(0, 200, 100), touch(1, 260, 120)], [touch(1, 260, 120)], 10)
    expect(swipe.swiping.value).toBe(false)

    fireTouch(el, 'touchmove', [touch(0, 100, 100), touch(1, 200, 120)], [touch(0, 100, 100)], 40)
    fireTouch(el, 'touchend', [touch(1, 200, 120)], [touch(0, 100, 100)], 60)
    fireTouch(el, 'touchend', [], [touch(1, 200, 120)], 70)
    expect(onSwipe).not.toHaveBeenCalled()

    fireTouch(el, 'touchstart', [touch(0, 200, 100)], [touch(0, 200, 100)], 100)
    fireTouch(el, 'touchend', [], [touch(0, 90, 100)], 180)
    expect(onSwipe).toHaveBeenCalledTimes(1)
    expect(swipe.logical.value).toBe('next')
    stop()
  })

  it('ignores a cancelled touch gesture', () => {
    dropPointerEvents()
    const { el, swipe, onSwipe, stop } = harness({ dir: 'ltr' })

    fireTouch(el, 'touchstart', [touch(0, 200, 100)], [touch(0, 200, 100)], 0)
    fireTouch(el, 'touchmove', [touch(0, 120, 100)], [touch(0, 120, 100)], 50)
    fireTouch(el, 'touchcancel', [], [touch(0, 120, 100)], 60)

    expect(swipe.swiping.value).toBe(false)
    expect(onSwipe).not.toHaveBeenCalled()
    stop()
  })

  it('never blocks vertical scrolling when the axis is x', () => {
    dropPointerEvents()
    const { el, stop } = harness({ dir: 'ltr', axis: 'x' })

    fireTouch(el, 'touchstart', [touch(0, 100, 100)], [touch(0, 100, 100)], 0)
    const vertical = fireTouch(el, 'touchmove', [touch(0, 104, 160)], [touch(0, 104, 160)], 40)
    expect(vertical.defaultPrevented).toBe(false)

    const horizontal = fireTouch(el, 'touchmove', [touch(0, 180, 162)], [touch(0, 180, 162)], 80)
    expect(horizontal.defaultPrevented).toBe(true)

    stop()
  })

  it('never blocks horizontal scrolling when the axis is y', () => {
    dropPointerEvents()
    const { el, stop } = harness({ dir: 'ltr', axis: 'y' })

    fireTouch(el, 'touchstart', [touch(0, 100, 100)], [touch(0, 100, 100)], 0)
    const horizontal = fireTouch(el, 'touchmove', [touch(0, 180, 104)], [touch(0, 180, 104)], 40)
    expect(horizontal.defaultPrevented).toBe(false)

    const vertical = fireTouch(el, 'touchmove', [touch(0, 182, 200)], [touch(0, 182, 200)], 80)
    expect(vertical.defaultPrevented).toBe(true)

    stop()
  })

  it('decides preventDefault per move, not from the cumulative deltas, on axis x', () => {
    dropPointerEvents()
    const { el, stop } = harness({ dir: 'ltr', axis: 'x' })

    fireTouch(el, 'touchstart', [touch(0, 200, 100)], [touch(0, 200, 100)], 0)
    const horizontal = fireTouch(el, 'touchmove', [touch(0, 100, 100)], [touch(0, 100, 100)], 40)
    expect(horizontal.defaultPrevented).toBe(true)

    // 100 px of horizontal progress, but this move is purely vertical.
    const vertical = fireTouch(el, 'touchmove', [touch(0, 100, 150)], [touch(0, 100, 150)], 80)
    expect(vertical.defaultPrevented).toBe(false)

    const again = fireTouch(el, 'touchmove', [touch(0, 60, 152)], [touch(0, 60, 152)], 120)
    expect(again.defaultPrevented).toBe(true)

    stop()
  })

  it('decides preventDefault per move, not from the cumulative deltas, on axis y', () => {
    dropPointerEvents()
    const { el, stop } = harness({ dir: 'ltr', axis: 'y' })

    fireTouch(el, 'touchstart', [touch(0, 100, 100)], [touch(0, 100, 100)], 0)
    const vertical = fireTouch(el, 'touchmove', [touch(0, 100, 200)], [touch(0, 100, 200)], 40)
    expect(vertical.defaultPrevented).toBe(true)

    // 100 px of vertical progress, but this move is purely horizontal.
    const horizontal = fireTouch(el, 'touchmove', [touch(0, 140, 200)], [touch(0, 140, 200)], 80)
    expect(horizontal.defaultPrevented).toBe(false)

    const again = fireTouch(el, 'touchmove', [touch(0, 142, 260)], [touch(0, 142, 260)], 120)
    expect(again.defaultPrevented).toBe(true)

    stop()
  })

  it('prevents every move on axis both', () => {
    dropPointerEvents()
    const { el, stop } = harness({ dir: 'ltr', axis: 'both' })

    fireTouch(el, 'touchstart', [touch(0, 200, 100)], [touch(0, 200, 100)], 0)
    expect(fireTouch(el, 'touchmove', [touch(0, 100, 100)], [touch(0, 100, 100)], 40).defaultPrevented).toBe(true)
    expect(fireTouch(el, 'touchmove', [touch(0, 100, 150)], [touch(0, 100, 150)], 80).defaultPrevented).toBe(true)
    expect(fireTouch(el, 'touchmove', [touch(0, 140, 152)], [touch(0, 140, 152)], 120).defaultPrevented).toBe(true)

    stop()
  })

  it('never calls preventDefault when preventScroll is false', () => {
    dropPointerEvents()
    const { el, stop } = harness({ dir: 'ltr', axis: 'x', preventScroll: false })

    fireTouch(el, 'touchstart', [touch(0, 100, 100)], [touch(0, 100, 100)], 0)
    const horizontal = fireTouch(el, 'touchmove', [touch(0, 200, 104)], [touch(0, 200, 104)], 40)
    expect(horizontal.defaultPrevented).toBe(false)

    stop()
  })
})

describe('useSwipe lifecycle', () => {
  it('sets touch-action while mounted and restores it afterwards', () => {
    usePointerEvents()

    const x = harness({ axis: 'x' })
    expect(x.el.style.touchAction).toBe('pan-y')
    x.stop()
    expect(x.el.style.touchAction).toBe('')

    const y = harness({ axis: 'y' })
    expect(y.el.style.touchAction).toBe('pan-x')
    y.stop()

    const both = harness({ axis: 'both' })
    expect(both.el.style.touchAction).toBe('none')
    both.stop()
  })

  it('stops listening once the scope is disposed', () => {
    usePointerEvents()
    const { el, swipe, onSwipe, stop } = harness({ dir: 'ltr' })

    stop()

    firePointer(el, 'pointerdown', { x: 200, y: 100, t: 0 })
    firePointer(el, 'pointerup', { x: 80, y: 100, t: 100 })
    expect(onSwipe).not.toHaveBeenCalled()
    expect(swipe.swiping.value).toBe(false)
  })

  it('follows a reactive target', async () => {
    usePointerEvents()
    const first = createTarget()
    const second = createTarget()
    const target = ref<HTMLElement | null>(first)
    const scope = effectScope()
    const swipe = scope.run(() => useSwipe(target, { dir: 'ltr' }))!

    expect(first.style.touchAction).toBe('pan-y')
    target.value = second
    await nextTick()
    expect(first.style.touchAction).toBe('')
    expect(second.style.touchAction).toBe('pan-y')

    firePointer(second, 'pointerdown', { x: 200, y: 100, t: 0 })
    firePointer(second, 'pointerup', { x: 80, y: 100, t: 100 })
    expect(swipe.logical.value).toBe('next')

    scope.stop()
  })

  it('reads the direction from the direction helpers when none is given', async () => {
    usePointerEvents()
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
    const target = ref<HTMLElement | null>(null)
    let swipe!: UseSwipeReturn

    const wrapper = mount(
      defineComponent({
        setup() {
          swipe = useSwipe(target)
          return () => h('div', { ref: target })
        },
      }),
      { global: { plugins: [rtl] }, attachTo: document.body },
    )

    try {
      await nextTick()
      const el = wrapper.element as HTMLElement
      expect(rtl.dir.value).toBe('rtl')

      firePointer(el, 'pointerdown', { x: 200, y: 100, t: 0 })
      firePointer(el, 'pointerup', { x: 80, y: 100, t: 100 })
      expect(swipe.direction.value).toBe('left')
      expect(swipe.logical.value).toBe('prev')

      // Flip the app direction; the same physical gesture means something else.
      rtl.setLocale('en')
      await nextTick()
      firePointer(el, 'pointerdown', { x: 200, y: 100, t: 200 })
      firePointer(el, 'pointerup', { x: 80, y: 100, t: 300 })
      expect(swipe.direction.value).toBe('left')
      expect(swipe.logical.value).toBe('next')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('lets an explicit dir option win over the direction scope', async () => {
    usePointerEvents()
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
    const target = ref<HTMLElement | null>(null)
    let swipe!: UseSwipeReturn

    const wrapper = mount(
      defineComponent({
        setup() {
          swipe = useSwipe(target, { dir: 'ltr' })
          return () => h('div', { ref: target })
        },
      }),
      { global: { plugins: [rtl] }, attachTo: document.body },
    )

    try {
      await nextTick()
      const el = wrapper.element as HTMLElement
      firePointer(el, 'pointerdown', { x: 200, y: 100, t: 0 })
      firePointer(el, 'pointerup', { x: 80, y: 100, t: 100 })
      expect(swipe.logical.value).toBe('next')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })
})
