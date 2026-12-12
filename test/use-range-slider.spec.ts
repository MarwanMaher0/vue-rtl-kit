import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import type { RangeSliderValue, UseRangeSliderOptions, UseRangeSliderReturn } from '../src'
import { createDirectionState, directionScopeKey, useRangeSlider } from '../src'

const cleanups: (() => void)[] = []
afterEach(() => { for (const cleanup of cleanups.splice(0)) cleanup() })

function mountSlider<T extends RangeSliderValue>(options: UseRangeSliderOptions<T>, withScope = false) {
  const scope = createDirectionState({ dir: 'rtl', locale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
  let slider!: UseRangeSliderReturn
  const wrapper = mount(defineComponent({
    setup() {
      slider = useRangeSlider(options)
      return () => h('div', { ...slider.trackProps.value, ref: slider.trackRef },
        slider.thumbs.value.map((thumb, index) => h('span', { ...thumb, style: slider.thumbStyle(index) })))
    },
  }), {
    global: withScope ? { provide: { [directionScopeKey]: scope } } : undefined,
  })
  cleanups.push(() => { if (wrapper.exists()) wrapper.unmount() })
  const track = wrapper.element
  vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({
    x: 100, y: 50, left: 100, right: 300, top: 50, bottom: 150, width: 200, height: 100, toJSON: () => ({}),
  })
  const thumb = (index: number) => wrapper.findAll('[role="slider"]')[index]!.element
  return { slider, wrapper, track, thumb, scope }
}

function key(el: Element, key: string, modifiers: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers })
  el.dispatchEvent(event)
  return event
}

function pointer(target: EventTarget, type: string, x: number, y = 100, id = 1): MouseEvent {
  // jsdom need not implement PointerEvent or pointer capture to support a drag.
  const event = Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true }), { pointerId: id })
  target.dispatchEvent(event)
  return event
}

describe('useRangeSlider', () => {
  it('keeps keys, localized ARIA and logical styles in sync with a writable model', async () => {
    const model = ref(-0.2)
    const locale = ref('ar-MA')
    const { slider, track, thumb } = mountSlider({ modelValue: model, min: -0.5, max: 0.5, step: 0.1, locale })
    expect(track.getAttribute('dir')).toBe('rtl')
    expect(thumb(0).getAttribute('aria-valuenow')).toBe('-0.2')
    expect(thumb(0).getAttribute('aria-valuetext')).toContain('٠٫٢')
    expect(slider.fillStyle.value).toEqual({ insetInlineStart: '0%', inlineSize: '30%' })
    expect(slider.thumbStyle(0)).toEqual({ insetInlineStart: '30%' })
    expect(key(thumb(0), 'ArrowLeft').defaultPrevented).toBe(true)
    expect(model.value).toBe(-0.1)
    expect(key(thumb(0), 'ArrowLeft', { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(key(thumb(0), 'Tab').defaultPrevented).toBe(false)
    expect(model.value).toBe(-0.1)
    locale.value = 'en'
    await nextTick()
    expect(track.getAttribute('dir')).toBe('ltr')
    expect(thumb(0).getAttribute('aria-valuetext')).toBe('-0.1')
    key(thumb(0), 'ArrowRight')
    expect(model.value).toBe(0)
  })

  it('prefers an option over the direction scope, then uses the scope before the locale', async () => {
    const dir = ref<'ltr' | undefined>('ltr')
    const { slider, scope } = mountSlider({ modelValue: ref(5), min: 0, max: 10, dir, locale: 'en' }, true)
    expect(slider.trackProps.value.dir).toBe('ltr')
    dir.value = undefined
    expect(slider.trackProps.value.dir).toBe('rtl')
    scope.setLocale('en')
    await nextTick()
    expect(slider.trackProps.value.dir).toBe('ltr')
  })

  it('honors an explicit script in the locale fallback', () => {
    const locale = ref('ar-Latn')
    const { slider } = mountSlider({ modelValue: ref(2), min: 0, max: 10, locale })
    expect(slider.trackProps.value.dir).toBe('ltr')
    locale.value = 'az-Arab'
    expect(slider.trackProps.value.dir).toBe('rtl')
  })

  it.each(['ar-MA', 'ar-EG'])('renders Arabic-Indic aria-valuetext for %s', (locale) => {
    const { thumb } = mountSlider({ modelValue: ref(12.5), min: 0, max: 100, step: 0.1, locale })
    expect(thumb(0).getAttribute('aria-valuenow')).toBe('12.5')
    expect(thumb(0).getAttribute('aria-valuetext')).toBe('١٢٫٥')
  })

  it('respects the locale’s explicit numbering system in aria-valuetext', () => {
    const { thumb } = mountSlider({ modelValue: ref(12.5), min: 0, max: 100, step: 0.1, locale: 'ar-MA-u-nu-latn' })
    expect(thumb(0).getAttribute('aria-valuetext')).toBe('12,5')
  })

  it('normalizes a reversed model for display without writing it back', () => {
    const model = ref<[number, number]>([8, 2])
    const onUpdate = vi.fn()
    const { thumb, slider } = mountSlider({ modelValue: model, onUpdate, min: 0, max: 10, dir: 'rtl' })
    expect(thumb(0).getAttribute('aria-valuenow')).toBe('2')
    expect(thumb(1).getAttribute('aria-valuenow')).toBe('8')
    expect(slider.fillStyle.value).toEqual({ insetInlineStart: '20%', inlineSize: '60%' })
    expect(model.value).toEqual([8, 2])
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it('enforces a fractional minGap rounding both limits inward on the original step grid', () => {
    const model = ref<[number, number]>([0.2, 0.8])
    const onUpdate = vi.fn((next: [number, number]) => { model.value = next })
    const { slider, thumb, track } = mountSlider({ modelValue: () => model.value, onUpdate, min: 0, max: 1, minGap: 0.25, step: 0.1 })
    const ariaBounds = () => slider.thumbs.value.map(t => [t['aria-valuemin'], t['aria-valuemax']])
    expect(model.value).toEqual([0.2, 0.8])
    expect(ariaBounds()).toEqual([[0, 0.5], [0.5, 1]])
    expect(slider.fillStyle.value).toEqual({ insetInlineStart: '20%', inlineSize: '60%' })
    key(thumb(0), 'End')
    expect(onUpdate).toHaveBeenLastCalledWith([0.5, 0.8])
    expect(ariaBounds()).toEqual([[0, 0.5], [0.8, 1]])
    key(thumb(1), 'Home')
    expect(onUpdate).toHaveBeenCalledTimes(1)
    pointer(track, 'pointerdown', 290)
    pointer(window, 'pointerup', 290)
    expect(onUpdate).toHaveBeenLastCalledWith([0.5, 1])
    key(thumb(1), 'Home')
    expect(onUpdate).toHaveBeenLastCalledWith([0.5, 0.8])
  })

  it('moves either coincident thumb on an RTL track press according to the side of the press', () => {
    const model = ref<[number, number]>([5, 5])
    const { track } = mountSlider({ modelValue: model, min: 0, max: 10, dir: 'rtl' })
    pointer(track, 'pointerdown', 140)
    pointer(window, 'pointerup', 140)
    expect(model.value).toEqual([5, 8])
    model.value = [5, 5]
    pointer(track, 'pointerdown', 260)
    pointer(window, 'pointerup', 260)
    expect(model.value).toEqual([2, 5])
  })

  it('maps vertical pointers from bottom, continues outside the track and ignores other pointers', () => {
    const model = ref(3)
    const { slider, track, thumb } = mountSlider({ modelValue: model, min: 0, max: 10, orientation: 'vertical', dir: 'rtl' })
    expect(slider.fillStyle.value).toEqual({ insetBlockEnd: '0%', blockSize: '30%' })
    expect(slider.thumbStyle(0)).toEqual({ insetBlockEnd: '30%' })
    expect(thumb(0).getAttribute('aria-orientation')).toBe('vertical')
    pointer(thumb(0), 'pointerdown', 200, 120)
    expect(model.value).toBe(3)
    pointer(window, 'pointermove', 400, 80)
    expect(model.value).toBe(7)
    expect(slider.thumbStyle(0)).toEqual({ insetBlockEnd: '70%' })
    pointer(window, 'pointermove', 400, 10, 2)
    expect(model.value).toBe(7)
    pointer(window, 'pointermove', 400, 10)
    expect(model.value).toBe(10)
    pointer(window, 'pointercancel', 400, 10)
    pointer(window, 'pointermove', 400, 170)
    expect(model.value).toBe(10)
    pointer(track, 'pointerdown', 200, 130)
    expect(model.value).toBe(2)
  })

  it('blocks disabled interactions and terminates an ongoing drag when disabled', async () => {
    const disabled = ref(true)
    const model = ref(5)
    const { thumb, track } = mountSlider({ modelValue: model, min: 0, max: 10, disabled: () => disabled.value || model.value === 10 })
    expect(thumb(0).getAttribute('aria-disabled')).toBe('true')
    expect(thumb(0).getAttribute('tabindex')).toBe('-1')
    expect(key(thumb(0), 'End').defaultPrevented).toBe(false)
    expect(pointer(track, 'pointerdown', 100).defaultPrevented).toBe(false)
    expect(model.value).toBe(5)
    disabled.value = false
    await nextTick()
    pointer(thumb(0), 'pointerdown', 200)
    pointer(window, 'pointermove', 240)
    expect(model.value).toBe(7)
    pointer(window, 'pointermove', 260)
    expect(model.value).toBe(8)
    disabled.value = true
    pointer(window, 'pointermove', 100)
    expect(model.value).toBe(8)
    disabled.value = false
    pointer(window, 'pointermove', 300)
    expect(model.value).toBe(8)
    pointer(thumb(0), 'pointerdown', 260)
    pointer(window, 'pointermove', 200)
    expect(model.value).toBe(5)
  })

  it('removes the same window listeners it installed when unmounted mid-drag', () => {
    const model = ref(5)
    const { wrapper, thumb } = mountSlider({ modelValue: model, min: 0, max: 10 })
    const added = vi.spyOn(window, 'addEventListener')
    const removed = vi.spyOn(window, 'removeEventListener')
    try {
      pointer(thumb(0), 'pointerdown', 200)
      pointer(window, 'pointermove', 240)
      expect(model.value).toBe(7)
      wrapper.unmount()
      for (const type of ['pointermove', 'pointerup', 'pointercancel']) {
        const subscription = added.mock.calls.find(([event]) => event === type)
        expect(subscription).toBeDefined()
        expect(removed).toHaveBeenCalledWith(...subscription!)
      }
      pointer(window, 'pointermove', 300)
      expect(model.value).toBe(7)
    }
    finally {
      added.mockRestore()
      removed.mockRestore()
    }
  })

  it('keeps a fixed slider at its only value', () => {
    const model = ref(5)
    const { track, thumb } = mountSlider({ modelValue: model, min: 5, max: 5 })
    pointer(track, 'pointerdown', 300)
    key(thumb(0), 'ArrowRight')
    expect(model.value).toBe(5)
  })
})
