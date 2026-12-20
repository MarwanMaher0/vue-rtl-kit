import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { createRtl } from '../src/core'
import { useTableColumns } from '../src/composables/useTableColumns'
import type { UseTableColumnsOptions, UseTableColumnsReturn } from '../src/composables/useTableColumns'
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

function setup(options: UseTableColumnsOptions): { api: UseTableColumnsReturn, stop: () => void } {
  const scope = effectScope()
  const api = scope.run(() => useTableColumns(options))!
  return { api, stop: () => scope.stop() }
}

function mountTable(options: UseTableColumnsOptions): { api: UseTableColumnsReturn, handles: HTMLElement[], unmount: () => void } {
  let api!: UseTableColumnsReturn
  const wrapper = mount(defineComponent({
    setup() {
      api = useTableColumns(options)
      return () => h('table', [
        h('tr', options.widths.value.map((_, index) => h('th', { 'data-col': index, style: api.styles(index) }, [
          h('span', { ...api.handleProps(index), class: 'handle' }),
        ]))),
      ])
    },
  }), { attachTo: document.body })
  return { api, handles: wrapper.findAll('.handle').map(handle => handle.element as HTMLElement), unmount: () => wrapper.unmount() }
}

describe('useTableColumns', () => {
  it('gives every cell its clamped width and no pin styles by default', () => {
    const widths = ref([160, 900, 20])
    const { api, stop } = setup({ widths, min: 100, max: 600 })
    try {
      expect(api.styles(0)).toEqual({ inlineSize: '160px' })
      expect(api.styles(1)).toEqual({ inlineSize: '600px' })
      expect(api.styles(2)).toEqual({ inlineSize: '100px' })
      expect(api.styles(3)).toEqual({})
      expect(widths.value).toEqual([160, 900, 20])
      expect(api.dir.value).toBe('ltr')
      expect(api.dragging.value).toBeNull()
    }
    finally {
      stop()
    }
  })

  it('spreads sticky insets into the styles of pinned columns and follows pins and widths live', () => {
    const widths = ref([160, 120, 240, 80])
    const pinned = ref<{ start: number[], end: number[] }>({ start: [0, 1], end: [3] })
    const { api, stop } = setup({ widths, pinned })
    try {
      expect(api.styles(0)).toEqual({ position: 'sticky', insetInlineStart: '0px', zIndex: 1, inlineSize: '160px' })
      expect(api.styles(1)).toEqual({ position: 'sticky', insetInlineStart: '160px', zIndex: 1, inlineSize: '120px' })
      expect(api.styles(2)).toEqual({ inlineSize: '240px' })
      expect(api.styles(3)).toEqual({ position: 'sticky', insetInlineEnd: '0px', zIndex: 1, inlineSize: '80px' })
      widths.value = [200, 120, 240, 80]
      expect(api.styles(1)).toEqual({ position: 'sticky', insetInlineStart: '200px', zIndex: 1, inlineSize: '120px' })
      pinned.value = { start: [], end: [2, 3] }
      expect(api.styles(0)).toEqual({ inlineSize: '200px' })
      expect(api.styles(2)).toEqual({ position: 'sticky', insetInlineEnd: '80px', zIndex: 1, inlineSize: '240px' })
      expect(api.styles(3)).toEqual({ position: 'sticky', insetInlineEnd: '0px', zIndex: 1, inlineSize: '80px' })
    }
    finally {
      stop()
    }
  })

  it('puts pinned header cells above pinned body cells and gives unpinned cells no z-index', () => {
    const widths = ref([160, 120, 240])
    const { api, stop } = setup({ widths, pinned: { start: [0, 1] } })
    try {
      expect(api.styles(0, 'header')).toEqual({ position: 'sticky', insetInlineStart: '0px', zIndex: 2, inlineSize: '160px' })
      expect(api.styles(1, 'header').zIndex).toBe(2)
      expect(api.styles(1, 'body').zIndex).toBe(1)
      expect(api.styles(1).zIndex).toBe(1)
      expect(api.styles(2, 'header')).toEqual({ inlineSize: '240px' })
    }
    finally {
      stop()
    }
  })

  it('keeps the same logical insets in RTL, where they stick to the other side', () => {
    const widths = ref([160, 120])
    const dir = ref<Direction>('rtl')
    const { api, stop } = setup({ widths, dir, pinned: { start: [0], end: [1] } })
    try {
      expect(api.dir.value).toBe('rtl')
      expect(api.styles(0)).toEqual({ position: 'sticky', insetInlineStart: '0px', zIndex: 1, inlineSize: '160px' })
      expect(api.styles(1)).toEqual({ position: 'sticky', insetInlineEnd: '0px', zIndex: 1, inlineSize: '120px' })
      dir.value = 'ltr'
      expect(api.styles(0)).toEqual({ position: 'sticky', insetInlineStart: '0px', zIndex: 1, inlineSize: '160px' })
    }
    finally {
      stop()
    }
  })

  it('resolves dir from the nearest direction scope unless it is given', () => {
    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' })
    const wrapper = mount(defineComponent({
      setup() {
        const fromScope = useTableColumns({ widths: ref([100]) })
        const explicit = useTableColumns({ widths: ref([100]), dir: 'ltr' })
        const reactiveDir = useTableColumns({ widths: ref([100]), dir: () => (fromScope.dir.value === 'rtl' ? 'ltr' : 'rtl') })
        return () => h('div', [fromScope.dir.value, explicit.dir.value, reactiveDir.dir.value].join(' '))
      },
    }), { global: { plugins: [rtl] } })
    try {
      expect(wrapper.text()).toBe('rtl ltr ltr')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('exposes handle props with role, tabindex, ARIA values and drag styles', () => {
    const widths = ref([240, 900])
    const { api, stop } = setup({ widths, min: 100, max: 500, label: index => ` العمود ${index + 1}` })
    try {
      const props = api.handleProps(0)
      expect(props.role).toBe('separator')
      expect(props.tabindex).toBe(0)
      expect(props['aria-orientation']).toBe('vertical')
      expect(props['aria-valuenow']).toBe(240)
      expect(props['aria-valuemin']).toBe(100)
      expect(props['aria-valuemax']).toBe(500)
      expect(props['aria-label']).toBe(' العمود 1')
      expect(props['data-column']).toBe(0)
      expect(props.style).toEqual({ touchAction: 'none', userSelect: 'none', cursor: 'col-resize' })
      // Out-of-bounds models report the clamped width.
      expect(api.handleProps(1)['aria-valuenow']).toBe(500)
      widths.value = [300, 900]
      expect(api.handleProps(0)['aria-valuenow']).toBe(300)
    }
    finally {
      stop()
    }
  })

  it('defaults the handle label and swaps reversed or infinite bounds in the ARIA values', () => {
    const widths = ref([240])
    const { api, stop } = setup({ widths, min: 500, max: 100 })
    try {
      expect(api.handleProps(0)['aria-label']).toBe('Column 1')
      expect(api.handleProps(0)['aria-valuemin']).toBe(100)
      expect(api.handleProps(0)['aria-valuemax']).toBe(500)
      expect(useTableColumns({ widths, max: Number.NaN }).handleProps(0)['aria-valuemax']).toBe(600)
      expect(useTableColumns({ widths, max: Number.POSITIVE_INFINITY }).handleProps(0)).not.toHaveProperty('aria-valuemax')
    }
    finally {
      stop()
    }
  })

  it('drags with the physical pointer in LTR and commits on pointerup', () => {
    const widths = ref([200, 100])
    const onCommit = vi.fn()
    const { api, stop } = setup({ widths, min: 0, max: 1000, onCommit })
    try {
      const props = api.handleProps(1)
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 200 }))
      expect(api.dragging.value).toBe(1)
      props.onPointermove(pointerEvent('pointermove', { clientX: 230 }))
      expect(widths.value).toEqual([200, 130])
      props.onPointermove(pointerEvent('pointermove', { clientX: 180 }))
      expect(widths.value).toEqual([200, 80])
      expect(onCommit).not.toHaveBeenCalled()
      props.onPointerup(pointerEvent('pointerup', { clientX: 190 }))
      expect(widths.value).toEqual([200, 90])
      expect(api.dragging.value).toBeNull()
      expect(onCommit.mock.calls).toEqual([[90, 1]])
      // Moves after the drag ends, or from another pointer, do nothing.
      props.onPointermove(pointerEvent('pointermove', { clientX: 400 }))
      expect(widths.value).toEqual([200, 90])
      api.handleProps(0).onPointerdown(pointerEvent('pointerdown', { clientX: 0 }))
      api.handleProps(0).onPointermove(pointerEvent('pointermove', { clientX: 50, pointerId: 2 }))
      expect(widths.value).toEqual([200, 90])
    }
    finally {
      stop()
    }
  })

  it('mirrors the drag in RTL: dragging left grows the column', () => {
    const widths = ref([200])
    const dir = ref<Direction>('rtl')
    const { api, stop } = setup({ widths, dir })
    try {
      const props = api.handleProps(0)
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 500 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 470 }))
      expect(widths.value).toEqual([230])
      props.onPointermove(pointerEvent('pointermove', { clientX: 520 }))
      expect(widths.value).toEqual([180])
      props.onPointerup(pointerEvent('pointerup', { clientX: 520 }))
    }
    finally {
      stop()
    }
  })

  it('anchors a drag at the clamped width and re-anchors when the direction flips mid-drag', async () => {
    const widths = ref([900])
    const dir = ref<Direction>('ltr')
    const { api, stop } = setup({ widths, dir })
    try {
      const props = api.handleProps(0)
      props.onPointerdown(pointerEvent('pointerdown', { clientX: 100 }))
      props.onPointermove(pointerEvent('pointermove', { clientX: 110 }))
      expect(widths.value).toEqual([600])
      props.onPointermove(pointerEvent('pointermove', { clientX: 50 }))
      expect(widths.value).toEqual([550])
      // Flipping to RTL keeps the 550 px and measures new movement from here.
      dir.value = 'rtl'
      await nextTick()
      props.onPointermove(pointerEvent('pointermove', { clientX: 20 }))
      expect(widths.value).toEqual([580])
      props.onPointercancel(pointerEvent('pointercancel', { clientX: 20 }))
      expect(api.dragging.value).toBeNull()
      expect(widths.value).toEqual([580])
    }
    finally {
      stop()
    }
  })

  it('ends a drag without committing on pointercancel or scope disposal', () => {
    const widths = ref([200])
    const onCommit = vi.fn()
    const { api, stop } = setup({ widths, onCommit })
    const props = api.handleProps(0)
    props.onPointerdown(pointerEvent('pointerdown', { clientX: 0 }))
    props.onPointermove(pointerEvent('pointermove', { clientX: 30 }))
    props.onLostpointercapture(pointerEvent('lostpointercapture', { clientX: 30 }))
    expect(api.dragging.value).toBeNull()
    expect(onCommit.mock.calls).toEqual([[230, 0]])
    props.onPointerdown(pointerEvent('pointerdown', { clientX: 0 }))
    expect(api.dragging.value).toBe(0)
    stop()
    expect(api.dragging.value).toBeNull()
    expect(onCommit).toHaveBeenCalledTimes(1)
  })

  it('uses pointer capture and releases it when the drag ends', () => {
    const widths = ref([200])
    const { handles, unmount } = mountTable({ widths })
    try {
      const handle = handles[0]!
      const setPointerCapture = vi.fn()
      const releasePointerCapture = vi.fn()
      Object.defineProperties(handle, { setPointerCapture: { value: setPointerCapture }, releasePointerCapture: { value: releasePointerCapture } })
      handle.dispatchEvent(pointerEvent('pointerdown', { clientX: 0, pointerId: 7 }))
      handle.dispatchEvent(pointerEvent('pointermove', { clientX: 40, pointerId: 7 }))
      handle.dispatchEvent(pointerEvent('pointerup', { clientX: 40, pointerId: 7 }))
      expect(setPointerCapture).toHaveBeenCalledWith(7)
      expect(releasePointerCapture).toHaveBeenCalledWith(7)
      expect(widths.value).toEqual([240])
    }
    finally {
      unmount()
    }
  })

  it('moves with arrow and page keys, mirrored in RTL, and prevents only handled keys', () => {
    const widths = ref([200])
    const dir = ref<Direction>('ltr')
    const onCommit = vi.fn()
    const { api, stop } = setup({ widths, dir, onCommit, step: 10, bigStep: 50 })
    try {
      const keydown = (key: string, init: KeyboardEventInit = {}, handled = false): KeyboardEvent => {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
        if (handled) event.preventDefault()
        api.handleProps(0).onKeydown(event)
        return event
      }
      expect(keydown('ArrowRight').defaultPrevented).toBe(true)
      expect(widths.value).toEqual([210])
      expect(keydown('ArrowLeft').defaultPrevented).toBe(true)
      expect(widths.value).toEqual([200])
      expect(keydown('PageDown').defaultPrevented).toBe(true)
      expect(widths.value).toEqual([250])
      expect(keydown('PageUp').defaultPrevented).toBe(true)
      expect(widths.value).toEqual([200])
      dir.value = 'rtl'
      keydown('ArrowRight')
      expect(widths.value).toEqual([190])
      keydown('ArrowLeft')
      expect(widths.value).toEqual([200])
      for (const key of ['Enter', 'ArrowUp', 'ArrowDown', 'Escape', 'a']) {
        expect(keydown(key).defaultPrevented).toBe(false)
      }
      // Modifier combos, IME composition and already-handled keys are left alone.
      expect(keydown('ArrowRight', { ctrlKey: true }).defaultPrevented).toBe(false)
      expect(keydown('ArrowRight', { altKey: true }).defaultPrevented).toBe(false)
      expect(keydown('ArrowRight', { metaKey: true }).defaultPrevented).toBe(false)
      expect(keydown('ArrowRight', { isComposing: true }).defaultPrevented).toBe(false)
      // An event another handler already claimed is left alone: still prevented,
      // by that handler, and the width did not move.
      expect(keydown('ArrowRight', {}, true).defaultPrevented).toBe(true)
      expect(widths.value).toEqual([200])
      expect(onCommit.mock.calls).toEqual([[210, 0], [200, 0], [250, 0], [200, 0], [190, 0], [200, 0]])
    }
    finally {
      stop()
    }
  })

  it('jumps to min and max with Home and End and clamps at the bounds', () => {
    const widths = ref([200])
    const onCommit = vi.fn()
    const { api, stop } = setup({ widths, min: 100, max: 400, onCommit })
    try {
      const props = api.handleProps(0)
      props.onKeydown(new KeyboardEvent('keydown', { key: 'End' }))
      expect(widths.value).toEqual([400])
      props.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
      expect(widths.value).toEqual([400])
      props.onKeydown(new KeyboardEvent('keydown', { key: 'Home' }))
      expect(widths.value).toEqual([100])
      props.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
      expect(widths.value).toEqual([100])
      // A clamped move that does not change the width is not committed again.
      expect(onCommit.mock.calls).toEqual([[400, 0], [100, 0]])
    }
    finally {
      stop()
    }
  })

  it('resets one column on double-click and every column with reset()', () => {
    const widths = ref([200, 300])
    const onCommit = vi.fn()
    const { api, stop } = setup({ widths, onCommit })
    try {
      api.handleProps(0).onPointerdown(pointerEvent('pointerdown', { clientX: 0 }))
      api.handleProps(0).onPointermove(pointerEvent('pointermove', { clientX: 100 }))
      api.handleProps(0).onPointerup(pointerEvent('pointerup', { clientX: 100 }))
      widths.value = [350, 450]
      const dblclick = new MouseEvent('dblclick', { bubbles: true, cancelable: true })
      api.handleProps(0).onDblclick(dblclick)
      expect(dblclick.defaultPrevented).toBe(true)
      expect(widths.value).toEqual([200, 450])
      expect(onCommit).toHaveBeenLastCalledWith(200, 0)
      api.reset()
      expect(widths.value).toEqual([200, 300])
      expect(onCommit).toHaveBeenLastCalledWith(300, 1)
      // Resetting an unchanged table writes nothing and commits nothing.
      onCommit.mockClear()
      api.reset()
      api.reset(0)
      api.reset(9)
      expect(onCommit).not.toHaveBeenCalled()
      expect(widths.value).toEqual([200, 300])
    }
    finally {
      stop()
    }
  })

  it('clamps a reset to the current bounds and grows the table from its initial widths', () => {
    const widths = ref([900])
    const min = ref(100)
    const { api, stop } = setup({ widths, min, max: 500 })
    try {
      widths.value = [120]
      api.reset()
      expect(widths.value).toEqual([500])
      widths.value = [120, 200]
      api.reset()
      expect(widths.value).toEqual([500, 200])
      min.value = 600
      api.reset()
      expect(widths.value).toEqual([600, 200])
    }
    finally {
      stop()
    }
  })

  it('fits the widest columns into a container with fit()', () => {
    const widths = ref([300, 200, 100])
    const { api, stop } = setup({ widths, min: 48 })
    try {
      expect(api.fit(450)).toEqual([175, 175, 100])
      expect(widths.value).toEqual([175, 175, 100])
      expect(api.fit(900)).toEqual([175, 175, 100])
      expect(api.fit(60, { min: 20 })).toEqual([20, 20, 20])
      expect(api.reset()).toBeUndefined()
      expect(widths.value).toEqual([300, 200, 100])
    }
    finally {
      stop()
    }
  })

  it('renders cell styles and handle attributes through a template', () => {
    const widths = ref([160, 120])
    const { handles, unmount } = mountTable({ widths, pinned: { start: [0] }, label: () => 'Name' })
    try {
      const cells = [...document.querySelectorAll('th')]
      expect(cells[0]!.style.inlineSize).toBe('160px')
      expect(cells[0]!.style.position).toBe('sticky')
      expect(cells[0]!.style.insetInlineStart).toBe('0px')
      expect(cells[1]!.style.inlineSize).toBe('120px')
      expect(cells[1]!.style.position).toBe('')
      expect(handles[0]!.getAttribute('role')).toBe('separator')
      expect(handles[0]!.getAttribute('tabindex')).toBe('0')
      expect(handles[0]!.getAttribute('aria-label')).toBe('Name')
      expect(handles[0]!.getAttribute('aria-valuenow')).toBe('160')
      expect(handles[0]!.style.cursor).toBe('col-resize')
    }
    finally {
      unmount()
    }
  })
})
