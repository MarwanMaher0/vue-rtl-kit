import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { createRtl } from '../src/core'
import { useSplitter } from '../src/composables/useSplitter'
import type { UseSplitOptions, UseSplitterReturn } from '../src/composables/useSplitter'
import type { Direction } from '../src/types'

/** jsdom has no PointerEvent constructor; a MouseEvent plus pointer fields drives the same handlers. */
function pointerEvent(
  type: string,
  init: { clientX?: number, clientY?: number, pointerId?: number, pointerType?: string, button?: number } = {},
): PointerEvent {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: init.clientX ?? 0,
    clientY: init.clientY ?? 0,
    button: init.button ?? 0,
  })
  Object.defineProperties(event, {
    pointerId: { value: init.pointerId ?? 1 },
    pointerType: { value: init.pointerType ?? 'mouse' },
  })
  return event as PointerEvent
}

function setup(options: UseSplitOptions): { api: UseSplitterReturn, stop: () => void } {
  const scope = effectScope()
  const api = scope.run(() => useSplitter(options))!
  return { api, stop: () => scope.stop() }
}

function mountSeparator(options: UseSplitOptions): { api: UseSplitterReturn, element: HTMLElement, unmount: () => void } {
  let api!: UseSplitterReturn
  const wrapper = mount(defineComponent({
    setup() {
      api = useSplitter(options)
      return () => h('div', { ...api.separatorProps.value, 'class': 'sep' })
    },
  }), { attachTo: document.body })
  return { api, element: wrapper.get<HTMLElement>('.sep').element, unmount: () => wrapper.unmount() }
}

describe('useSplitter', () => {
  it('exposes separator props with role, tabindex, ARIA values and drag styles', () => {
    const size = ref(240)
    const { api, stop } = setup({ size, min: 120, max: 480, label: 'Sidebar' })
    try {
      const props = api.separatorProps.value
      expect(props.role).toBe('separator')
      expect(props.tabindex).toBe(0)
      expect(props['aria-valuenow']).toBe(240)
      expect(props['aria-valuemin']).toBe(120)
      expect(props['aria-valuemax']).toBe(480)
      expect(props['aria-orientation']).toBe('horizontal')
      expect(props['aria-label']).toBe('Sidebar')
      expect(props.style).toEqual({ touchAction: 'none', userSelect: 'none', cursor: 'col-resize' })
      expect(api.dragging.value).toBe(false)
      size.value = 300
      expect(api.separatorProps.value['aria-valuenow']).toBe(300)
    }
    finally {
      stop()
    }
  })

  it('drags with the physical pointer in LTR and commits on pointerup', () => {
    const size = ref(200)
    const onCommit = vi.fn()
    const { api, stop } = setup({ size, min: 0, max: 1000, onCommit })
    try {
      const props = api.separatorProps.value
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 200 }))
      expect(api.dragging.value).toBe(true)
      props.onPointermove(pointerEvent('pointermove', { clientX: 230 }))
      expect(size.value).toBe(230)
      props.onPointermove(pointerEvent('pointermove', { clientX: 180 }))
      expect(size.value).toBe(180)
      expect(onCommit).not.toHaveBeenCalled()
      props.onPointerup(pointerEvent('pointerup', { clientX: 190 }))
      expect(size.value).toBe(190)
      expect(api.dragging.value).toBe(false)
      expect(onCommit.mock.calls).toEqual([[190]])
      // Moves after the drag ends do nothing.
      props.onPointermove(pointerEvent('pointermove', { clientX: 400 }))
      expect(size.value).toBe(190)
    }
    finally {
      stop()
    }
  })

  it('mirrors the drag in RTL: dragging left grows the start pane', () => {
    const size = ref(200)
    const dir = ref<Direction>('rtl')
    const { api, stop } = setup({ size, dir })
    try {
      const props = api.separatorProps.value
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 500 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 470 }))
      expect(size.value).toBe(230)
      props.onPointermove(pointerEvent('pointermove', { clientX: 520 }))
      expect(size.value).toBe(180)
      props.onPointerup(pointerEvent('pointerup', { clientX: 520 }))
    }
    finally {
      stop()
    }
  })

  it('uses clientY for vertical splits and ignores dir', () => {
    const size = ref(200)
    const { api, stop } = setup({ size, orientation: 'vertical', dir: 'rtl' })
    try {
      const props = api.separatorProps.value
      expect(props.style.cursor).toBe('row-resize')
      expect(props['aria-orientation']).toBe('vertical')
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 10, clientY: 200 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 90, clientY: 240 }))
      expect(size.value).toBe(240)
      props.onPointerup(pointerEvent('pointerup', { clientX: 90, clientY: 240 }))
    }
    finally {
      stop()
    }
  })

  it('clamps drags to min and max', () => {
    const size = ref(200)
    const { api, stop } = setup({ size, min: 150, max: 250 })
    try {
      const props = api.separatorProps.value
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 200 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 900 }))
      expect(size.value).toBe(250)
      props.onPointermove(pointerEvent('pointermove', { clientX: -900 }))
      expect(size.value).toBe(150)
      props.onPointerup(pointerEvent('pointerup', { clientX: -900 }))
    }
    finally {
      stop()
    }
  })

  it('snaps pointer drags to the given points but not keyboard moves', () => {
    const size = ref(200)
    const { api, stop } = setup({ size, snap: [300], snapThreshold: 10 })
    try {
      const props = api.separatorProps.value
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 200 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 295 }))
      expect(size.value).toBe(300)
      props.onPointermove(pointerEvent('pointermove', { clientX: 285 }))
      expect(size.value).toBe(285)
      props.onPointerup(pointerEvent('pointerup', { clientX: 285 }))
      props.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }))
      expect(size.value).toBe(301)
    }
    finally {
      stop()
    }
  })

  it('re-anchors when the direction changes mid-drag instead of jumping', async () => {
    const size = ref(200)
    const dir = ref<Direction>('ltr')
    const { api, stop } = setup({ size, dir })
    try {
      const props = api.separatorProps.value
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 200 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 230 }))
      expect(size.value).toBe(230)
      dir.value = 'rtl'
      await nextTick()
      // No jump on the flip itself; further movement follows the new direction.
      expect(size.value).toBe(230)
      props.onPointermove(pointerEvent('pointermove', { clientX: 240 }))
      expect(size.value).toBe(220)
      props.onPointermove(pointerEvent('pointermove', { clientX: 210 }))
      expect(size.value).toBe(250)
      props.onPointerup(pointerEvent('pointerup', { clientX: 210 }))
    }
    finally {
      stop()
    }
  })

  it('re-anchors when the orientation changes mid-drag', async () => {
    const size = ref(200)
    const orientation = ref<'horizontal' | 'vertical'>('horizontal')
    const { api, stop } = setup({ size, orientation })
    try {
      const props = api.separatorProps.value
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 200, clientY: 200 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 230, clientY: 200 }))
      expect(size.value).toBe(230)
      orientation.value = 'vertical'
      await nextTick()
      props.onPointermove(pointerEvent('pointermove', { clientX: 230, clientY: 250 }))
      expect(size.value).toBe(250)
      props.onPointerup(pointerEvent('pointerup', { clientX: 230, clientY: 250 }))
    }
    finally {
      stop()
    }
  })

  it('handles touch pointers like mouse pointers', () => {
    const size = ref(200)
    const onCommit = vi.fn()
    const { api, stop } = setup({ size, onCommit })
    try {
      const props = api.separatorProps.value
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 200, pointerId: 7, pointerType: 'touch' }))
      expect(api.dragging.value).toBe(true)
      props.onPointermove(pointerEvent('pointermove', { clientX: 260, pointerId: 7, pointerType: 'touch' }))
      expect(size.value).toBe(260)
      // A second finger is ignored while the first one owns the drag.
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 400, pointerId: 8, pointerType: 'touch' }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 500, pointerId: 8, pointerType: 'touch' }))
      expect(size.value).toBe(260)
      props.onPointerup(pointerEvent('pointerup', { clientX: 260, pointerId: 7, pointerType: 'touch' }))
      expect(onCommit.mock.calls).toEqual([[260]])
    }
    finally {
      stop()
    }
  })

  it('ignores non-primary buttons and ends cleanly on cancel or lost capture', () => {
    const size = ref(200)
    const onCommit = vi.fn()
    const { api, stop } = setup({ size, onCommit })
    try {
      const props = api.separatorProps.value
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 200, button: 2 }))
      expect(api.dragging.value).toBe(false)
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 200 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 240 }))
      props.onPointercancel(pointerEvent('pointercancel', { clientX: 240 }))
      expect(api.dragging.value).toBe(false)
      expect(onCommit).not.toHaveBeenCalled()
      expect(size.value).toBe(240)
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 240 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 250 }))
      props.onLostpointercapture(pointerEvent('lostpointercapture', { clientX: 250 }))
      expect(api.dragging.value).toBe(false)
      expect(onCommit.mock.calls).toEqual([[250]])
    }
    finally {
      stop()
    }
  })

  it('resolves keyboard moves through splitKeyboard and prevents only handled keys', () => {
    const size = ref(200)
    const onCommit = vi.fn()
    const { api, stop } = setup({ size, min: 100, max: 400, collapsedSize: 0, onCommit })
    try {
      const press = (key: string, init: KeyboardEventInit = {}): boolean => {
        const event = new KeyboardEvent('keydown', { key, cancelable: true, ...init })
        api.separatorProps.value.onKeydown(event)
        return event.defaultPrevented
      }
      expect(press('ArrowRight')).toBe(true)
      expect(size.value).toBe(216)
      expect(press('ArrowLeft')).toBe(true)
      expect(size.value).toBe(200)
      expect(press('PageDown')).toBe(true)
      expect(size.value).toBe(264)
      expect(press('Home')).toBe(true)
      expect(size.value).toBe(100)
      expect(press('End')).toBe(true)
      expect(size.value).toBe(400)
      expect(press('Enter')).toBe(true)
      expect(size.value).toBe(0)
      expect(press('Enter')).toBe(true)
      expect(size.value).toBe(100)
      expect(press('Escape')).toBe(false)
      expect(press('ArrowUp')).toBe(false)
      expect(press('ArrowRight', { ctrlKey: true })).toBe(false)
      expect(press('ArrowRight', { altKey: true })).toBe(false)
      expect(press('ArrowRight', { metaKey: true })).toBe(false)
      expect(press('ArrowRight', { isComposing: true })).toBe(false)
      const canceled = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true })
      canceled.preventDefault()
      api.separatorProps.value.onKeydown(canceled)
      expect(size.value).toBe(100)
      expect(onCommit.mock.calls).toEqual([[216], [200], [264], [100], [400], [0], [100]])
    }
    finally {
      stop()
    }
  })

  it('resets to the initial size on double-click, clamped to the current bounds', () => {
    const size = ref(200)
    const max = ref(1000)
    const onCommit = vi.fn()
    const { api, stop } = setup({ size, max, onCommit })
    try {
      size.value = 500
      const event = new MouseEvent('dblclick', { cancelable: true })
      api.separatorProps.value.onDblclick(event)
      expect(event.defaultPrevented).toBe(true)
      expect(size.value).toBe(200)
      expect(onCommit.mock.calls).toEqual([[200]])
      max.value = 150
      size.value = 140
      api.separatorProps.value.onDblclick(new MouseEvent('dblclick', { cancelable: true }))
      expect(size.value).toBe(150)
      // Resetting to the same value does not commit again.
      api.separatorProps.value.onDblclick(new MouseEvent('dblclick', { cancelable: true }))
      expect(onCommit.mock.calls).toEqual([[200], [150]])
    }
    finally {
      stop()
    }
  })

  it('clamps an out-of-bounds size in ARIA and on the first drag', () => {
    const size = ref(900)
    const { api, stop } = setup({ size, min: 100, max: 400 })
    try {
      expect(api.separatorProps.value['aria-valuenow']).toBe(400)
      const props = api.separatorProps.value
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 900 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 910 }))
      expect(size.value).toBe(400)
      props.onPointermove(pointerEvent('pointermove', { clientX: 700 }))
      expect(size.value).toBe(200)
      props.onPointerup(pointerEvent('pointerup', { clientX: 700 }))
    }
    finally {
      stop()
    }
  })

  it('defaults dir to the direction context', () => {
    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' })
    const size = ref(200)
    let api!: UseSplitterReturn
    const wrapper = mount(defineComponent({
      setup() {
        api = useSplitter({ size })
        return () => h('div', { ...api.separatorProps.value })
      },
    }), { global: { plugins: [rtl] }, attachTo: document.body })
    try {
      const props = api.separatorProps.value
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 500 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 470 }))
      expect(size.value).toBe(230)
      props.onPointerup(pointerEvent('pointerup', { clientX: 470 }))
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('removes every listener on unmount and ends an active drag', () => {
    const size = ref(200)
    const onCommit = vi.fn()
    const { element, unmount } = mountSeparator({ size, onCommit })
    element.dispatchEvent(pointerEvent('pointerdown', { clientX: 200 }))
    element.dispatchEvent(pointerEvent('pointermove', { clientX: 230 }))
    expect(size.value).toBe(230)
    unmount()
    // The detached element and the window no longer drive the model.
    element.dispatchEvent(pointerEvent('pointermove', { clientX: 400 }))
    element.dispatchEvent(pointerEvent('pointerup', { clientX: 400 }))
    window.dispatchEvent(pointerEvent('pointermove', { clientX: 500 }))
    window.dispatchEvent(pointerEvent('pointerup', { clientX: 500 }))
    expect(size.value).toBe(230)
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('ends an active drag when the effect scope is disposed', () => {
    const size = ref(200)
    const { api, stop } = setup({ size })
    const props = api.separatorProps.value
    props.onPointerdown(pointerEvent('pointerdown', { clientX: 200 }))
    expect(api.dragging.value).toBe(true)
    stop()
    expect(api.dragging.value).toBe(false)
    props.onPointermove(pointerEvent('pointermove', { clientX: 400 }))
    expect(size.value).toBe(200)
  })

  it('uses setPointerCapture when the element supports it', () => {
    const size = ref(200)
    const { api, stop } = setup({ size })
    try {
      const target = document.createElement('div')
      const setPointerCapture = vi.fn()
      const releasePointerCapture = vi.fn()
      const hasPointerCapture = vi.fn(() => true)
      Object.assign(target, { setPointerCapture, releasePointerCapture, hasPointerCapture })
      const down = pointerEvent('pointerdown', { clientX: 200, pointerId: 9 })
      Object.defineProperty(down, 'currentTarget', { value: target })
      api.separatorProps.value.onPointerdown(down)
      expect(setPointerCapture).toHaveBeenCalledWith(9)
      const up = pointerEvent('pointerup', { clientX: 210, pointerId: 9 })
      api.separatorProps.value.onPointerup(up)
      expect(releasePointerCapture).toHaveBeenCalledWith(9)
    }
    finally {
      stop()
    }
  })
})
