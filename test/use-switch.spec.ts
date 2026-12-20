import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { createRtl, RtlProvider, useSwitch } from '../src'
import type { Direction, UseSwitchOptions, UseSwitchReturn } from '../src'

/** jsdom has no PointerEvent constructor; a MouseEvent plus pointer fields drives the same handlers. */
function pointerEvent(
  type: string,
  init: { clientX?: number, pointerId?: number, button?: number } = {},
): PointerEvent {
  const clientX = init.clientX ?? 0
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: Number.isFinite(clientX) ? clientX : 0,
    button: init.button ?? 0,
  })
  Object.defineProperties(event, {
    pointerId: { value: init.pointerId ?? 1 },
    pointerType: { value: 'mouse' },
  })
  if (!Number.isFinite(clientX)) Object.defineProperty(event, 'clientX', { value: clientX })
  return event as PointerEvent
}

function keyEvent(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  return new KeyboardEvent('keydown', { key, cancelable: true, ...init })
}

function setup(options: UseSwitchOptions): { api: UseSwitchReturn, stop: () => void } {
  const scope = effectScope()
  const api = scope.run(() => useSwitch(options))!
  return { api, stop: () => scope.stop() }
}

describe('useSwitch', () => {
  it('reads the model, toggles it and exposes root ARIA and thumb styles', () => {
    const model = ref(false)
    const { api, stop } = setup({ modelValue: model, dir: 'ltr', travel: 24, label: 'Notifications' })
    try {
      expect(api.checked.value).toBe(false)
      expect(api.thumbStyle.value).toEqual({ transform: 'translateX(0px)' })
      expect(api.rootProps.value).toMatchObject({
        role: 'switch',
        'aria-checked': 'false',
        'aria-label': 'Notifications',
        dir: 'ltr',
        tabindex: 0,
      })
      expect(api.rootProps.value.onKeydown).toBe(api.onKeydown)
      expect(api.rootProps.value.onPointerdown).toBe(api.onPointerdown)
      expect(api.rootProps.value.onClick).toBe(api.onClick)
      expect(api.rootProps.value.style).toEqual({ touchAction: 'pan-y' })

      expect(api.toggle()).toBe(true)
      expect(model.value).toBe(true)
      expect(api.checked.value).toBe(true)
      expect(api.thumbStyle.value).toEqual({ transform: 'translateX(24px)' })
      expect(api.rootProps.value['aria-checked']).toBe('true')

      model.value = false
      expect(api.checked.value).toBe(false)
      expect(api.thumbStyle.value.transform).toBe('translateX(0px)')
    }
    finally {
      stop()
    }
  })

  it('defaults direction from the direction scope and mirrors the thumb in RTL', async () => {
    const model = ref(true)
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar', syncDocument: false })
    let api!: UseSwitchReturn
    const wrapper = mount(defineComponent({
      setup() {
        api = useSwitch({ modelValue: model, travel: 20 })
        return () => h('button', api.rootProps.value)
      },
    }), { global: { plugins: [rtl] } })
    try {
      expect(api.rootProps.value.dir).toBe('rtl')
      expect(api.rootProps.value['aria-checked']).toBe('true')
      expect(api.thumbStyle.value.transform).toBe('translateX(-20px)')
      await wrapper.get('button').trigger('keydown', { key: ' ' })
      expect(model.value).toBe(false)
      rtl.setLocale('en')
      await nextTick()
      expect(api.rootProps.value.dir).toBe('ltr')
      expect(api.thumbStyle.value.transform).toBe('translateX(0px)')
      model.value = true
      expect(api.thumbStyle.value.transform).toBe('translateX(20px)')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('prefers the nearest RtlProvider and an explicit dir over both', () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'en', syncDocument: false })
    const seen: Record<string, Direction> = {}
    const Probe = defineComponent({
      props: { name: { type: String, required: true }, dir: { type: String, default: undefined } },
      setup(props) {
        const api = useSwitch({ modelValue: ref(true), dir: () => props.dir as Direction | undefined, travel: 10 })
        return () => {
          seen[props.name] = api.rootProps.value.dir
          expect(api.thumbStyle.value.transform).toBe(api.rootProps.value.dir === 'rtl' ? 'translateX(-10px)' : 'translateX(10px)')
          return h('i')
        }
      },
    })
    const wrapper = mount(defineComponent({
      render: () => [
        h(Probe, { name: 'app' }),
        h(RtlProvider, { dir: 'rtl' }, () => [h(Probe, { name: 'scope' }), h(Probe, { name: 'explicit', dir: 'ltr' })]),
      ],
    }), { global: { plugins: [rtl] } })
    try {
      expect(seen).toEqual({ app: 'ltr', scope: 'rtl', explicit: 'ltr' })
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('handles keyboard toggles and inline-end arrows', () => {
    const model = ref(false)
    const { api, stop } = setup({ modelValue: model, dir: 'ltr' })
    try {
      const space = keyEvent(' ')
      api.onKeydown(space)
      expect(space.defaultPrevented).toBe(true)
      expect(model.value).toBe(true)
      const enter = keyEvent('Enter')
      api.onKeydown(enter)
      expect(model.value).toBe(false)
      expect(api.onKeydown).toBeTypeOf('function')
      api.onKeydown(keyEvent('ArrowRight'))
      expect(model.value).toBe(true)
      api.onKeydown(keyEvent('ArrowLeft'))
      expect(model.value).toBe(false)
      const unnoticed = keyEvent('ArrowUp')
      api.onKeydown(unnoticed)
      expect(unnoticed.defaultPrevented).toBe(false)

      const cancelled = keyEvent(' ', {})
      cancelled.preventDefault()
      api.onKeydown(cancelled)
      expect(model.value).toBe(false)
      api.onKeydown(keyEvent(' ', { ctrlKey: true }))
      expect(model.value).toBe(false)
      api.onKeydown(keyEvent(' ', { isComposing: true }))
      expect(model.value).toBe(false)
    }
    finally {
      stop()
    }

    const rtlModel = ref(false)
    const rtl = setup({ modelValue: rtlModel, dir: 'rtl' })
    try {
      rtl.api.onKeydown(keyEvent('ArrowRight'))
      expect(rtlModel.value).toBe(false)
      rtl.api.onKeydown(keyEvent('ArrowLeft'))
      expect(rtlModel.value).toBe(true)
    }
    finally {
      rtl.stop()
    }
  })

  it('ignores interaction while disabled or read-only', () => {
    const model = ref(false)
    const disabled = ref(false)
    const { api, stop } = setup({ modelValue: model, disabled, label: 'Airplane mode' })
    try {
      expect(api.rootProps.value).toMatchObject({
        'aria-checked': 'false',
        dir: 'ltr',
        tabindex: 0,
      })
      expect(api.rootProps.value['aria-disabled']).toBeUndefined()
      expect(api.rootProps.value.disabled).toBeUndefined()

      disabled.value = true
      expect(api.rootProps.value['aria-disabled']).toBe('true')
      expect(api.rootProps.value.tabindex).toBe(-1)
      expect(api.rootProps.value.disabled).toBe(true)
      expect(api.toggle()).toBe(false)
      api.onKeydown(keyEvent(' '))
      api.onPointerdown(pointerEvent('pointerdown', { clientX: 10 }))
      window.dispatchEvent(pointerEvent('pointerup', { clientX: 10 }))
      expect(model.value).toBe(false)

      disabled.value = false
      api.onPointerdown(pointerEvent('pointerdown', { clientX: 10, button: 2 }))
      window.dispatchEvent(pointerEvent('pointerup', { clientX: 10 }))
      expect(model.value).toBe(false)
    }
    finally {
      stop()
    }

    const readonly = setup({ modelValue: ref(true), readOnly: true })
    try {
      expect(readonly.api.rootProps.value['aria-readonly']).toBe('true')
      // Read-only stays focusable so it can be read; only disabled leaves the tab order.
      expect(readonly.api.rootProps.value.tabindex).toBe(0)
      expect(readonly.api.toggle()).toBe(true)
      readonly.api.onClick(new MouseEvent('click', { detail: 1 }))
      expect(readonly.api.checked.value).toBe(true)
      readonly.api.onKeydown(keyEvent(' '))
      expect(readonly.api.checked.value).toBe(true)
    }
    finally {
      readonly.stop()
    }
  })

  it('toggles for a click that no handled press caused, and skips only the echo of a press', () => {
    const model = ref(false)
    const { api, stop } = setup({ modelValue: model })
    try {
      // A <label for> click reaches the root as a click with detail 1 and no press before it.
      api.onClick(new MouseEvent('click', { detail: 1 }))
      expect(model.value).toBe(true)

      // A tap toggles on pointerup; the click right after it must not toggle back.
      api.onPointerdown(pointerEvent('pointerdown', { clientX: 10 }))
      window.dispatchEvent(pointerEvent('pointerup', { clientX: 10 }))
      expect(model.value).toBe(false)
      api.onClick(new MouseEvent('click', { detail: 1 }))
      expect(model.value).toBe(false)

      // The echo is skipped once: the next click is a real one again.
      api.onClick(new MouseEvent('click', { detail: 1 }))
      expect(model.value).toBe(true)

      // A drag that sends no click (touch) does not leave the next press or click swallowed.
      api.onPointerdown(pointerEvent('pointerdown', { clientX: 10 }))
      window.dispatchEvent(pointerEvent('pointerup', { clientX: 40 }))
      expect(model.value).toBe(true)
      api.onPointerdown(pointerEvent('pointerdown', { clientX: 10 }))
      window.dispatchEvent(pointerEvent('pointerup', { clientX: 10 }))
      expect(model.value).toBe(false)
    }
    finally {
      stop()
    }
  })

  it('toggles on a tap and follows the thumb while dragging toward either end', () => {
    const model = ref(false)
    const { api, stop } = setup({ modelValue: model, dir: 'ltr', travel: 20 })
    try {
      // A tap without movement toggles.
      api.onPointerdown(pointerEvent('pointerdown', { clientX: 100, pointerId: 7 }))
      window.dispatchEvent(pointerEvent('pointerup', { clientX: 100, pointerId: 7 }))
      expect(model.value).toBe(true)

      // Dragging toward the start previews and turns it off past half the travel.
      api.onPointerdown(pointerEvent('pointerdown', { clientX: 100, pointerId: 8 }))
      window.dispatchEvent(pointerEvent('pointermove', { clientX: 92, pointerId: 8 }))
      expect(api.thumbStyle.value.transform).toBe('translateX(12px)')
      // A pointer with another id is ignored.
      window.dispatchEvent(pointerEvent('pointermove', { clientX: 0, pointerId: 99 }))
      expect(api.thumbStyle.value.transform).toBe('translateX(12px)')
      window.dispatchEvent(pointerEvent('pointerup', { clientX: 80, pointerId: 8 }))
      expect(model.value).toBe(false)
      expect(api.thumbStyle.value.transform).toBe('translateX(0px)')

      // A short drag snaps back without changing the model.
      api.onPointerdown(pointerEvent('pointerdown', { clientX: 100, pointerId: 9 }))
      window.dispatchEvent(pointerEvent('pointermove', { clientX: 104, pointerId: 9 }))
      window.dispatchEvent(pointerEvent('pointerup', { clientX: 104, pointerId: 9 }))
      expect(model.value).toBe(false)
      expect(api.thumbStyle.value.transform).toBe('translateX(0px)')
    }
    finally {
      stop()
    }
  })

  it('mirrors a drag in RTL and drags from the checked thumb', () => {
    const model = ref(false)
    const { api, stop } = setup({ modelValue: model, dir: 'rtl', travel: 20 })
    try {
      api.onPointerdown(pointerEvent('pointerdown', { clientX: 200, pointerId: 1 }))
      window.dispatchEvent(pointerEvent('pointermove', { clientX: 190, pointerId: 1 }))
      expect(api.thumbStyle.value.transform).toBe('translateX(-10px)')
      window.dispatchEvent(pointerEvent('pointerup', { clientX: 100, pointerId: 1 }))
      expect(model.value).toBe(true)
      expect(api.thumbStyle.value.transform).toBe('translateX(-20px)')

      api.onPointerdown(pointerEvent('pointerdown', { clientX: 100, pointerId: 2 }))
      window.dispatchEvent(pointerEvent('pointermove', { clientX: 108, pointerId: 2 }))
      expect(api.thumbStyle.value.transform).toBe('translateX(-12px)')
      window.dispatchEvent(pointerEvent('pointerup', { clientX: 200, pointerId: 2 }))
      expect(model.value).toBe(false)
    }
    finally {
      stop()
    }
  })

  it('cancels a drag on pointercancel and on scope disposal without changing the model', () => {
    const model = ref(false)
    const { api, stop } = setup({ modelValue: model, dir: 'ltr', travel: 20 })
    api.onPointerdown(pointerEvent('pointerdown', { clientX: 100, pointerId: 3 }))
    window.dispatchEvent(pointerEvent('pointermove', { clientX: 120, pointerId: 3 }))
    window.dispatchEvent(pointerEvent('pointercancel', { clientX: 120, pointerId: 3 }))
    expect(model.value).toBe(false)
    expect(api.thumbStyle.value.transform).toBe('translateX(0px)')

    api.onPointerdown(pointerEvent('pointerdown', { clientX: 100, pointerId: 4 }))
    window.dispatchEvent(pointerEvent('pointermove', { clientX: 120, pointerId: 4 }))
    stop()
    expect(api.thumbStyle.value.transform).toBe('translateX(0px)')
    window.dispatchEvent(pointerEvent('pointerup', { clientX: 200, pointerId: 4 }))
    expect(model.value).toBe(false)
  })

  it('works detached, captures the pointer and survives an engine without capture', () => {
    const model = ref(false)
    const wrapper = mount(defineComponent({
      setup() {
        const api = useSwitch({ modelValue: model, dir: 'ltr', travel: 20 })
        return () => h('button', { ...api.rootProps.value, id: 'sw' })
      },
    }), { attachTo: document.body })
    try {
      const el = wrapper.get<HTMLButtonElement>('#sw').element
      const capture = vi.fn()
      const release = vi.fn()
      Object.assign(el, {
        setPointerCapture: capture,
        hasPointerCapture: () => true,
        releasePointerCapture: release,
      })
      el.dispatchEvent(pointerEvent('pointerdown', { clientX: 100, pointerId: 5 }))
      expect(capture).toHaveBeenCalledWith(5)
      const up = pointerEvent('pointerup', { clientX: 100, pointerId: 5 })
      el.dispatchEvent(up)
      expect(model.value).toBe(true)
      expect(release).toHaveBeenCalledWith(5)

      capture.mockImplementation(() => {
        throw new DOMException('No active pointer', 'NotFoundError')
      })
      el.dispatchEvent(pointerEvent('pointerdown', { clientX: 100, pointerId: 6 }))
      el.dispatchEvent(pointerEvent('pointermove', { clientX: 120, pointerId: 6 }))
      el.dispatchEvent(pointerEvent('pointerup', { clientX: 120, pointerId: 6 }))
      expect(model.value).toBe(true)
      expect(model.value).toBe(true)

      // A non-finite coordinate is treated as no movement.
      const before = model.value
      el.dispatchEvent(pointerEvent('pointerdown', { clientX: Number.NaN, pointerId: 7 }))
      el.dispatchEvent(pointerEvent('pointerup', { clientX: Number.NaN, pointerId: 7 }))
      expect(model.value).toBe(!before)
    }
    finally {
      wrapper.unmount()
    }
  })
})
