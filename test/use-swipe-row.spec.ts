// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { createRtl, RtlProvider, useSwipeRow } from '../src'
import type { Direction, SwipeRowState, UseSwipeRowReturn } from '../src'

function mountSwipeRow(options: Parameters<typeof useSwipeRow>[0] = {}, provideDir?: Direction) {
  let api!: UseSwipeRowReturn
  const Inner = defineComponent({
    setup() {
      api = useSwipeRow(options)
      return () => h('div', {
        class: 'row',
        tabindex: 0,
        style: api.rowStyle.value,
        onPointerdown: api.onPointerdown,
        onKeydown: api.onKeydown,
      }, [
        h('span', { class: 'text' }, 'Item'),
        h('button', { type: 'button', class: 'inner-btn' }, 'Action'),
      ])
    },
  })
  const wrapper = provideDir
    ? mount(defineComponent({
        render: () => h(RtlProvider, { dir: provideDir }, () => h(Inner)),
      }))
    : mount(Inner)
  return { wrapper, api }
}

function pointerEvent(type: string, init: { clientX: number, button?: number, pointerId?: number, timeStamp?: number }): PointerEvent {
  const event = new MouseEvent(type, {
    clientX: init.clientX,
    button: init.button ?? 0,
    bubbles: true,
    cancelable: true,
  }) as PointerEvent
  Object.defineProperty(event, 'pointerId', { value: init.pointerId ?? 1 })
  if (init.timeStamp !== undefined) {
    Object.defineProperty(event, 'timeStamp', { value: init.timeStamp })
  }
  return event
}

describe('useSwipeRow', () => {
  it('defaults dir from RtlProvider / createRtl context and updates style when dir changes', async () => {
    const fromProvider = mountSwipeRow({ maxReveal: 100 }, 'rtl')
    fromProvider.api.open('start')
    await nextTick()
    expect(fromProvider.api.state.value).toBe('start')
    expect(fromProvider.api.rowStyle.value.transform).toBe('translateX(-100px)')
    fromProvider.api.close()
    expect(fromProvider.api.state.value).toBe('closed')
    expect(fromProvider.api.rowStyle.value.transform).toBe('translateX(0px)')
    fromProvider.wrapper.unmount()

    const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
    let api!: UseSwipeRowReturn
    const wrapper = mount(defineComponent({
      setup() {
        api = useSwipeRow({ maxReveal: 80 })
        return () => h('div', { style: api.rowStyle.value })
      },
    }), { global: { plugins: [rtl] } })
    api.open('start')
    await nextTick()
    expect(api.rowStyle.value.transform).toBe('translateX(-80px)')
    rtl.setLocale('en')
    await nextTick()
    expect(api.rowStyle.value.transform).toBe('translateX(80px)')
    wrapper.unmount()
    rtl.dispose()
  })

  it('reveals start when swiping left in rtl and right in ltr', async () => {
    const dir = ref<Direction>('rtl')
    const { wrapper, api } = mountSwipeRow({ dir, maxReveal: 120 })
    const row = wrapper.get('.row').element

    // RTL: swipe left past threshold -> opens start.
    row.dispatchEvent(pointerEvent('pointerdown', { clientX: 200, timeStamp: 0 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 120, timeStamp: 100 }))
    await nextTick()
    expect(api.rowStyle.value.transform).toBe('translateX(-80px)')
    expect(api.rowStyle.value.transition).toBe('none')
    document.dispatchEvent(pointerEvent('pointerup', { clientX: 120, timeStamp: 250 }))
    await nextTick()
    expect(api.state.value).toBe('start')
    expect(api.rowStyle.value.transform).toBe('translateX(-120px)')
    // Settling animates the transform (spec change: it used to jump with no transition).
    expect(api.rowStyle.value.transition).toBe('transform 200ms ease')

    // Drag back right from open start state -> closes.
    row.dispatchEvent(pointerEvent('pointerdown', { clientX: 100, timeStamp: 300 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 200, timeStamp: 450 }))
    document.dispatchEvent(pointerEvent('pointerup', { clientX: 200, timeStamp: 600 }))
    await nextTick()
    expect(api.state.value).toBe('closed')

    // LTR: swipe right past threshold -> opens start.
    dir.value = 'ltr'
    await nextTick()
    row.dispatchEvent(pointerEvent('pointerdown', { clientX: 50, timeStamp: 700 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 150, timeStamp: 850 }))
    document.dispatchEvent(pointerEvent('pointerup', { clientX: 150, timeStamp: 1000 }))
    await nextTick()
    expect(api.state.value).toBe('start')
    expect(api.rowStyle.value.transform).toBe('translateX(120px)')

    wrapper.unmount()
  })

  it('supports flick velocity, pointercancel, and ignores secondary buttons or interactive children', async () => {
    const { wrapper, api } = mountSwipeRow({ dir: 'rtl', maxReveal: 120 })
    const row = wrapper.get('.row').element

    // Fast flick left in rtl opens start even below distance threshold.
    row.dispatchEvent(pointerEvent('pointerdown', { clientX: 200, timeStamp: 0 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 180, timeStamp: 10 }))
    document.dispatchEvent(pointerEvent('pointerup', { clientX: 170, timeStamp: 15 }))
    await nextTick()
    expect(api.state.value).toBe('start')

    // pointercancel leaves state untouched.
    row.dispatchEvent(pointerEvent('pointerdown', { clientX: 100, timeStamp: 100 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 220, timeStamp: 150 }))
    document.dispatchEvent(pointerEvent('pointercancel', { clientX: 220, timeStamp: 160 }))
    await nextTick()
    expect(api.state.value).toBe('start')

    api.close()
    await nextTick()

    // Secondary button does not start a drag.
    row.dispatchEvent(pointerEvent('pointerdown', { clientX: 200, button: 2 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 80 }))
    document.dispatchEvent(pointerEvent('pointerup', { clientX: 80 }))
    expect(api.state.value).toBe('closed')

    // A press on an inner button can start a swipe (spec change: it used to be ignored).
    const inner = wrapper.get('.inner-btn').element
    inner.dispatchEvent(pointerEvent('pointerdown', { clientX: 200, timeStamp: 1000 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 100, timeStamp: 1100 }))
    document.dispatchEvent(pointerEvent('pointerup', { clientX: 100, timeStamp: 1250 }))
    await nextTick()
    expect(api.state.value).toBe('start')
    api.close()
    await nextTick()

    // Form fields keep their own drags.
    const input = document.createElement('input')
    row.appendChild(input)
    input.dispatchEvent(pointerEvent('pointerdown', { clientX: 200 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 80 }))
    document.dispatchEvent(pointerEvent('pointerup', { clientX: 80 }))
    expect(api.state.value).toBe('closed')

    wrapper.unmount()
  })

  it('only takes over after 4px of travel, so a tap still clicks the child', async () => {
    const { wrapper, api } = mountSwipeRow({ dir: 'rtl', maxReveal: 120 })
    const row = wrapper.get('.row').element
    const btn = wrapper.get('.inner-btn').element as HTMLElement
    let clicks = 0
    btn.addEventListener('click', () => { clicks++ })

    btn.dispatchEvent(pointerEvent('pointerdown', { clientX: 200, timeStamp: 0 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 198, timeStamp: 50 }))
    expect(api.rowStyle.value.transition).not.toBe('none')
    document.dispatchEvent(pointerEvent('pointerup', { clientX: 198, timeStamp: 100 }))
    btn.click()
    await nextTick()
    expect(clicks).toBe(1)
    expect(api.state.value).toBe('closed')

    // After a real swipe the trailing click is swallowed.
    btn.dispatchEvent(pointerEvent('pointerdown', { clientX: 200, timeStamp: 200 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 100, timeStamp: 300 }))
    document.dispatchEvent(pointerEvent('pointerup', { clientX: 100, timeStamp: 400 }))
    row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    btn.click()
    expect(clicks).toBe(1)
    await new Promise(resolve => setTimeout(resolve, 10))
    btn.click()
    expect(clicks).toBe(2)
    wrapper.unmount()
  })

  it('continues a drag from the open offset', async () => {
    const { wrapper, api } = mountSwipeRow({ dir: 'rtl', maxReveal: 100 })
    const row = wrapper.get('.row').element
    api.open('start')
    await nextTick()
    row.dispatchEvent(pointerEvent('pointerdown', { clientX: 100, timeStamp: 0 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 120, timeStamp: 100 }))
    await nextTick()
    expect(api.rowStyle.value.transform).toBe('translateX(-80px)')
    document.dispatchEvent(pointerEvent('pointercancel', { clientX: 120, timeStamp: 110 }))
    wrapper.unmount()
  })

  it('turns the settle transition off under prefers-reduced-motion', async () => {
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({ matches: query.includes('prefers-reduced-motion'), media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
    try {
      const { wrapper, api } = mountSwipeRow({ dir: 'ltr' })
      wrapper.get('.row').element.dispatchEvent(pointerEvent('pointerdown', { clientX: 10 }))
      document.dispatchEvent(pointerEvent('pointerup', { clientX: 10 }))
      await nextTick()
      expect(api.rowStyle.value.transition).toBe('none')
      wrapper.unmount()
    }
    finally {
      window.matchMedia = original
    }
  })

  it('handles mirrored keyboard controls and respects disabled', async () => {
    const disabled = ref(false)
    const { wrapper, api } = mountSwipeRow({ dir: 'rtl', maxReveal: 100, disabled })
    const row = wrapper.get('.row')

    await row.trigger('keydown', { key: 'ArrowRight' })
    expect(api.state.value).toBe('end')
    await row.trigger('keydown', { key: 'Escape' })
    expect(api.state.value).toBe('closed')
    await row.trigger('keydown', { key: 'ArrowLeft' })
    expect(api.state.value).toBe('start')

    disabled.value = true
    await nextTick()
    await row.trigger('keydown', { key: 'Escape' })
    expect(api.state.value).toBe('start')
    api.close()
    expect(api.state.value).toBe('closed')
    api.open('start')
    expect(api.state.value).toBe('closed')

    wrapper.unmount()
  })

  it('supports controlled modelValue and cleans up active drags on scope dispose', async () => {
    const model = ref<SwipeRowState>('closed')
    const scope = effectScope()
    let api!: UseSwipeRowReturn
    scope.run(() => {
      api = useSwipeRow({ dir: 'ltr', maxReveal: 90, modelValue: model })
    })
    const target = document.createElement('div')
    document.body.appendChild(target)
    try {
      const event = pointerEvent('pointerdown', { clientX: 0 })
      Object.defineProperty(event, 'currentTarget', { value: target })
      api.onPointerdown(event)
      document.dispatchEvent(pointerEvent('pointermove', { clientX: 70 }))
      expect(api.rowStyle.value.transform).toBe('translateX(70px)')
      scope.stop()
      document.dispatchEvent(pointerEvent('pointerup', { clientX: 70 }))
      expect(model.value).toBe('closed')
    }
    finally {
      target.remove()
    }
  })
})
