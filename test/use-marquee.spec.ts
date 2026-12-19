// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { createRtl, RtlProvider, useMarquee } from '../src'
import type { Direction } from '../src'

interface MockObserverRecord {
  callback: ResizeObserverCallback
  observed: Element[]
  disconnected: boolean
}

function installMockResizeObserver(): { instances: MockObserverRecord[], restore: () => void } {
  const original = globalThis.ResizeObserver
  const instances: MockObserverRecord[] = []

  class MockResizeObserver implements ResizeObserver {
    record: MockObserverRecord
    constructor(callback: ResizeObserverCallback) {
      this.record = { callback, observed: [], disconnected: false }
      instances.push(this.record)
    }

    observe(target: Element): void {
      this.record.observed.push(target)
    }

    unobserve(target: Element): void {
      this.record.observed = this.record.observed.filter(el => el !== target)
    }

    disconnect(): void {
      this.record.disconnected = true
      this.record.observed = []
    }
  }

  globalThis.ResizeObserver = MockResizeObserver
  return {
    instances,
    restore: () => { globalThis.ResizeObserver = original },
  }
}

function installMockMatchMedia(initialMatches = false): {
  setMatches: (value: boolean) => void
  listeners: Set<(event: MediaQueryListEvent) => void>
  restore: () => void
} {
  const original = window.matchMedia
  let matches = initialMatches
  const listeners = new Set<(event: MediaQueryListEvent) => void>()

  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    get matches() { return matches },
    media: query,
    onchange: null,
    addEventListener: (_event: string, cb: (event: MediaQueryListEvent) => void) => { listeners.add(cb) },
    removeEventListener: (_event: string, cb: (event: MediaQueryListEvent) => void) => { listeners.delete(cb) },
    addListener: (cb: (event: MediaQueryListEvent) => void) => { listeners.add(cb) },
    removeListener: (cb: (event: MediaQueryListEvent) => void) => { listeners.delete(cb) },
    dispatchEvent: () => true,
  }))

  return {
    listeners,
    setMatches(value: boolean) {
      matches = value
      for (const listener of listeners) {
        listener({ matches: value } as MediaQueryListEvent)
      }
    },
    restore: () => { window.matchMedia = original },
  }
}

function makeSizedElement(width: number): { el: HTMLDivElement, setWidth: (next: number) => void } {
  const el = document.createElement('div')
  let current = width
  el.getBoundingClientRect = () => ({
    width: current,
    height: 40,
    top: 0,
    left: 0,
    right: current,
    bottom: 40,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  })
  return {
    el,
    setWidth(next: number) { current = next },
  }
}

describe('useMarquee', () => {
  const cleanups: Array<() => void> = []

  afterEach(() => {
    while (cleanups.length) cleanups.pop()!()
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    })
  })

  it('defaults direction from the nearest direction context and reacts to dir changes', async () => {
    const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
    let state!: ReturnType<typeof useMarquee>

    const Child = defineComponent({
      setup() {
        state = useMarquee()
        return () => h('div')
      },
    })

    const wrapper = mount(defineComponent({
      setup() {
        return () => h(RtlProvider, { dir: 'rtl' }, () => h(Child))
      },
    }), {
      global: { plugins: [rtl] },
    })

    try {
      expect(state.dir.value).toBe('rtl')
      expect(state.direction.value).toBe('left')
      expect(state.style.value.animationName).toBe('rtl-marquee-left')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }

    // Also accepts a ref or getter dir that changes at runtime
    const scope = effectScope()
    const dirRef = ref<Direction>('ltr')
    const marquee = scope.run(() => useMarquee({ dir: dirRef }))!
    expect(marquee.dir.value).toBe('ltr')
    expect(marquee.direction.value).toBe('right')
    expect(marquee.style.value.animationName).toBe('rtl-marquee-right')

    dirRef.value = 'rtl'
    await nextTick()
    expect(marquee.dir.value).toBe('rtl')
    expect(marquee.direction.value).toBe('left')
    expect(marquee.style.value.animationName).toBe('rtl-marquee-left')
    scope.stop()
  })

  it('measures content and container, re-measures on ResizeObserver, and disconnects on unmount', () => {
    const ro = installMockResizeObserver()
    cleanups.push(ro.restore)

    const scope = effectScope()
    const marquee = scope.run(() => useMarquee({ dir: () => 'rtl', speed: 60, gap: 20 }))!

    const content = makeSizedElement(80)
    const container = makeSizedElement(500)
    marquee.measure(content.el, container.el)

    // Content narrower than container: distance = 100, copies = ceil(500 / 100) + 1 = 6
    expect(marquee.copies.value).toBe(6)
    expect(marquee.distance.value).toBe(100)
    expect(marquee.style.value['--rtl-marquee-shift']).toBe('-100px')
    expect(marquee.style.value.marginInlineStart).toBe('-100px')
    expect(ro.instances).toHaveLength(1)
    expect(ro.instances[0]!.observed).toEqual([content.el, container.el])

    // Trigger ResizeObserver after container widens
    container.setWidth(800)
    ro.instances[0]!.callback([], {} as ResizeObserver)
    expect(marquee.copies.value).toBe(9)

    // Disposing the scope disconnects the ResizeObserver
    scope.stop()
    expect(ro.instances[0]!.disconnected).toBe(true)
  })

  it('supports manual pause, resume, toggle, hover, focus, and hidden-tab pausing', () => {
    const scope = effectScope()
    const marquee = scope.run(() => useMarquee({ pauseOnHover: true, pauseOnFocus: true }))!

    expect(marquee.paused.value).toBe(false)
    expect(marquee.style.value.animationPlayState).toBe('running')

    marquee.pause()
    expect(marquee.paused.value).toBe(true)
    expect(marquee.style.value.animationPlayState).toBe('paused')

    marquee.resume()
    expect(marquee.paused.value).toBe(false)

    marquee.toggle()
    expect(marquee.paused.value).toBe(true)
    marquee.toggle()
    expect(marquee.paused.value).toBe(false)

    // Hover
    marquee.rootProps.onPointerenter()
    expect(marquee.paused.value).toBe(true)
    marquee.rootProps.onPointerleave()
    expect(marquee.paused.value).toBe(false)

    // Focus
    marquee.rootProps.onFocusin()
    expect(marquee.paused.value).toBe(true)
    marquee.rootProps.onFocusout()
    expect(marquee.paused.value).toBe(false)

    // Hidden tab pauses and visible resumes
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(marquee.paused.value).toBe(true)
    expect(marquee.style.value.animationPlayState).toBe('paused')

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(marquee.paused.value).toBe(false)

    scope.stop()
  })

  it('does not run observers or animation under reducedMotion (ref or matchMedia)', () => {
    const ro = installMockResizeObserver()
    cleanups.push(ro.restore)
    const mm = installMockMatchMedia(true)
    cleanups.push(mm.restore)

    const scope = effectScope()
    const marquee = scope.run(() => useMarquee({ dir: () => 'rtl' }))!
    const content = makeSizedElement(150)
    const container = makeSizedElement(400)
    marquee.measure(content.el, container.el)

    expect(marquee.reducedMotion.value).toBe(true)
    expect(marquee.copies.value).toBe(1)
    expect(marquee.paused.value).toBe(true)
    expect(marquee.style.value).toEqual({ animation: 'none' })
    expect(ro.instances).toHaveLength(0)

    // When OS preference turns reduced motion off, measurement and observer start
    mm.setMatches(false)
    expect(marquee.reducedMotion.value).toBe(false)
    expect(marquee.copies.value).toBe(4) // ceil(400 / 174) + 1 = 4
    expect(ro.instances).toHaveLength(1)

    // Explicit reducedMotion ref overrides matchMedia
    const explicitReduced = ref(true)
    const scope2 = effectScope()
    const marquee2 = scope2.run(() => useMarquee({ reducedMotion: explicitReduced }))!
    marquee2.measure(content.el, container.el)
    expect(marquee2.copies.value).toBe(1)
    expect(marquee2.style.value).toEqual({ animation: 'none' })
    expect(ro.instances).toHaveLength(1) // no new observer created

    scope.stop()
    scope2.stop()
    expect(mm.listeners.size).toBe(0)
  })
})
