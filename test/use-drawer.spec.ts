// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createRtl, RtlProvider, useDrawer } from '../src'
import type { Direction, DrawerSide } from '../src'

function pointer(type: string, props: Partial<PointerEventInit> = {}): PointerEvent {
  return new MouseEvent(type, { bubbles: true, cancelable: true, ...props }) as unknown as PointerEvent
}

afterEach(() => {
  document.body.innerHTML = ''
  document.body.style.overflow = ''
  document.body.style.paddingLeft = ''
  document.body.style.paddingRight = ''
  document.documentElement.dir = ''
  vi.restoreAllMocks()
})

describe('useDrawer', () => {
  it('inherits direction from RtlProvider and createRtl, and updates reactively', async () => {
    const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
    const open = ref(true)
    let api!: ReturnType<typeof useDrawer>

    const Inner = defineComponent({
      setup() {
        api = useDrawer({ open, side: 'start' })
        return () => h('div', api.panelProps.value, 'content')
      },
    })

    const wrapper = mount(Inner, { global: { plugins: [rtl] } })
    expect(api.dir.value).toBe('rtl')
    expect(api.placement.value.physical).toBe('right')
    expect(api.panelProps.value.dir).toBe('rtl')
    expect(api.panelProps.value['data-physical-side']).toBe('right')
    expect(api.panelProps.value.style).toMatchObject({
      position: 'fixed',
      insetBlock: '0',
      insetInline: '0 auto',
    })

    rtl.setLocale('en')
    await nextTick()
    expect(api.dir.value).toBe('ltr')
    expect(api.placement.value.physical).toBe('left')
    expect(api.panelProps.value['data-physical-side']).toBe('left')

    wrapper.unmount()
    rtl.dispose()
  })

  it('prefers explicit dir option over RtlProvider context', () => {
    const open = ref(true)
    let api!: ReturnType<typeof useDrawer>
    const Inner = defineComponent({
      setup() {
        api = useDrawer({ open, side: 'end', dir: 'ltr' })
        return () => h('div', api.panelProps.value)
      },
    })
    const wrapper = mount(defineComponent({
      render: () => h(RtlProvider, { dir: 'rtl' }, () => h(Inner)),
    }))
    expect(api.dir.value).toBe('ltr')
    expect(api.placement.value.physical).toBe('right')
    wrapper.unmount()
  })

  it('closes on Escape by default and respects closeOnEscape=false', async () => {
    const open = ref(true)
    const closeOnEscape = ref(true)
    let api!: ReturnType<typeof useDrawer>

    const Comp = defineComponent({
      setup() {
        api = useDrawer({ open, closeOnEscape })
        return () => h('div', api.panelProps.value)
      },
    })
    const wrapper = mount(Comp)

    const preventDefault = vi.fn()
    api.onKeydown({ key: 'Escape', preventDefault })
    expect(preventDefault).toHaveBeenCalledTimes(1)
    expect(open.value).toBe(false)

    open.value = true
    closeOnEscape.value = false
    await nextTick()
    const prevent2 = vi.fn()
    api.onKeydown({ key: 'Escape', preventDefault: prevent2 })
    expect(prevent2).not.toHaveBeenCalled()
    expect(open.value).toBe(true)

    // Document-level Escape also works when closeOnEscape is re-enabled.
    closeOnEscape.value = true
    await nextTick()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    expect(open.value).toBe(false)

    wrapper.unmount()
  })

  it('traps Tab and Shift+Tab inside a modal panel and restores focus on close', async () => {
    const trigger = document.createElement('button')
    trigger.textContent = 'Open'
    document.body.appendChild(trigger)
    trigger.focus()
    expect(document.activeElement).toBe(trigger)

    const open = ref(false)
    let api!: ReturnType<typeof useDrawer>

    const Comp = defineComponent({
      setup() {
        api = useDrawer({ open, modal: true })
        return () => open.value
          ? h('div', api.panelProps.value, [
              h('button', { id: 'first' }, 'First'),
              h('button', { id: 'second' }, 'Second'),
            ])
          : null
      },
    })
    const wrapper = mount(Comp, { attachTo: document.body })

    open.value = true
    await nextTick()
    await nextTick()
    const first = document.getElementById('first')!
    const second = document.getElementById('second')!
    expect(document.activeElement).toBe(first)

    // Tab moves first -> second -> first
    api.onKeydown({ key: 'Tab', shiftKey: false, preventDefault: vi.fn() })
    expect(document.activeElement).toBe(second)
    api.onKeydown({ key: 'Tab', shiftKey: false, preventDefault: vi.fn() })
    expect(document.activeElement).toBe(first)

    // Shift+Tab wraps first -> second
    api.onKeydown({ key: 'Tab', shiftKey: true, preventDefault: vi.fn() })
    expect(document.activeElement).toBe(second)

    // Closing restores focus to trigger
    open.value = false
    await nextTick()
    expect(document.activeElement).toBe(trigger)

    wrapper.unmount()
  })

  it('focuses the panel itself when a modal drawer has no focusable children', async () => {
    const open = ref(true)
    let api!: ReturnType<typeof useDrawer>
    const Comp = defineComponent({
      setup() {
        api = useDrawer({ open, modal: true })
        return () => h('div', { id: 'empty-panel', ...api.panelProps.value }, 'Plain text')
      },
    })
    const wrapper = mount(Comp, { attachTo: document.body })
    await nextTick()
    const panel = document.getElementById('empty-panel')!
    expect(document.activeElement).toBe(panel)

    const preventDefault = vi.fn()
    api.onKeydown({ key: 'Tab', shiftKey: false, preventDefault })
    expect(preventDefault).toHaveBeenCalled()
    expect(document.activeElement).toBe(panel)

    wrapper.unmount()
  })

  it('locks scroll with RTL/LTR scrollbar gutter padding and restores on close or unmount', async () => {
    const origInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    const origClientWidth = Object.getOwnPropertyDescriptor(document.documentElement, 'clientWidth')
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true })
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 1264, configurable: true })
    document.documentElement.dir = 'rtl'

    const open = ref(true)
    const Comp = defineComponent({
      setup() {
        const { panelProps } = useDrawer({ open, modal: true, dir: 'rtl' })
        return () => h('div', panelProps.value)
      },
    })
    const wrapper = mount(Comp)
    try {
      expect(document.body.style.overflow).toBe('hidden')
      expect(document.body.style.paddingLeft).toBe('16px')
      expect(document.body.style.paddingRight).toBe('')

      open.value = false
      await nextTick()
      expect(document.body.style.overflow).toBe('')
      expect(document.body.style.paddingLeft).toBe('')

      // Opening in LTR pads the right side, and unmounting while open still unlocks.
      document.documentElement.dir = 'ltr'
      open.value = true
      await nextTick()
      expect(document.body.style.overflow).toBe('hidden')
      expect(document.body.style.paddingRight).toBe('16px')

      wrapper.unmount()
      expect(document.body.style.overflow).toBe('')
      expect(document.body.style.paddingRight).toBe('')
    }
    finally {
      if (origInnerWidth) Object.defineProperty(window, 'innerWidth', origInnerWidth)
      if (origClientWidth) Object.defineProperty(document.documentElement, 'clientWidth', origClientWidth)
      else delete (document.documentElement as unknown as Record<string, unknown>).clientWidth
    }
  })

  it('closes on backdrop click when modal, and ignores backdrop click when non-modal', async () => {
    const open = ref(true)
    const modal = ref(true)
    let api!: ReturnType<typeof useDrawer>
    const Comp = defineComponent({
      setup() {
        api = useDrawer({ open, modal })
        return () => h('div', [
          h('div', { id: 'bd', ...api.backdropProps.value }),
          h('div', api.panelProps.value),
        ])
      },
    })
    const wrapper = mount(Comp)
    expect(api.backdropProps.value['aria-hidden']).toBe('true')
    expect(api.backdropProps.value.style).toMatchObject({ position: 'fixed', insetBlock: '0', insetInline: '0' })

    api.backdropProps.value.onClick(new MouseEvent('click'))
    expect(open.value).toBe(false)

    open.value = true
    modal.value = false
    await nextTick()
    expect(api.panelProps.value['aria-modal']).toBeUndefined()
    api.backdropProps.value.onClick(new MouseEvent('click'))
    expect(open.value).toBe(true)

    wrapper.unmount()
  })

  it('handles mirrored pointer swipes in RTL and LTR and exposes swipeHandlers', async () => {
    const open = ref(true)
    const dir = ref<Direction>('rtl')
    const side = ref<DrawerSide>('start')
    let api!: ReturnType<typeof useDrawer>

    const Comp = defineComponent({
      setup() {
        api = useDrawer({ open, dir, side })
        return () => h('div', api.panelProps.value)
      },
    })
    const wrapper = mount(Comp)
    const panel = wrapper.element as HTMLElement
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({
      width: 300,
      height: 600,
      top: 0,
      left: 0,
      right: 300,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })

    // RTL start sits on the right: dragging left (negative dx) stays open and clamps transform to 0px.
    api.swipeHandlers.onPointerdown(pointer('pointerdown', { pointerId: 1, clientX: 250, clientY: 100 }))
    expect(api.dragging.value).toBe(true)
    api.swipeHandlers.onPointermove(pointer('pointermove', { pointerId: 1, clientX: 100, clientY: 100 }))
    expect(api.panelProps.value.style.transform).toBe('translateX(0px)')
    expect(api.panelProps.value.style.transition).toBe('none')
    api.swipeHandlers.onPointerup(pointer('pointerup', { pointerId: 1, clientX: 100, clientY: 100 }))
    expect(api.dragging.value).toBe(false)
    expect(open.value).toBe(true)

    // Dragging right past 40% of 300px (120px) closes the RTL start drawer.
    api.onPointerdown(pointer('pointerdown', { pointerId: 2, clientX: 100, clientY: 100 }))
    api.onPointermove(pointer('pointermove', { pointerId: 2, clientX: 250, clientY: 100 }))
    expect(api.panelProps.value.style.transform).toBe('translateX(150px)')
    api.onPointerup(pointer('pointerup', { pointerId: 2, clientX: 250, clientY: 100 }))
    expect(open.value).toBe(false)

    // Pointer cancel resets drag state without closing.
    open.value = true
    dir.value = 'ltr'
    await nextTick()
    api.onPointerdown(pointer('pointerdown', { pointerId: 3, clientX: 200, clientY: 100 }))
    api.onPointermove(pointer('pointermove', { pointerId: 3, clientX: 50, clientY: 100 }))
    expect(api.panelProps.value.style.transform).toBe('translateX(-150px)')
    api.onPointercancel(pointer('pointercancel', { pointerId: 3 }))
    expect(api.dragging.value).toBe(false)
    expect(open.value).toBe(true)

    // A press on an interactive child button does not start a drag.
    const btn = document.createElement('button')
    panel.appendChild(btn)
    const downOnBtn = pointer('pointerdown', { pointerId: 4, clientX: 200, clientY: 100 })
    Object.defineProperty(downOnBtn, 'target', { value: btn })
    api.onPointerdown(downOnBtn)
    expect(api.dragging.value).toBe(false)

    wrapper.unmount()
  })
})

describe('useDrawer with several drawers', () => {
  function drawer(options: Partial<Parameters<typeof useDrawer>[0]> = {}) {
    const open = ref(false)
    const Comp = defineComponent({
      setup() {
        const api = useDrawer({ open, ...options })
        return () => h('div', api.panelProps.value, [h('button', 'inner')])
      },
    })
    return { open, wrapper: mount(Comp, { attachTo: document.body }) }
  }

  it.each([
    ['first opened, first closed', [0, 1]],
    ['first opened, last closed', [1, 0]],
  ])('restores body overflow and padding after two modal drawers close (%s)', async (_, order) => {
    document.body.style.overflow = 'scroll'
    document.body.style.paddingRight = '3px'
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true })
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 1264, configurable: true })
    try {
      const drawers = [drawer(), drawer()]
      for (const { open } of drawers) {
        open.value = true
        await nextTick()
      }
      expect(document.body.style.overflow).toBe('hidden')
      expect(document.body.style.paddingRight).toBe('16px')
      for (const index of order) {
        drawers[index]!.open.value = false
        await nextTick()
        // Still locked while another modal drawer is open.
        expect(document.body.style.overflow).toBe(index === order[order.length - 1] ? 'scroll' : 'hidden')
      }
      expect(document.body.style.paddingRight).toBe('3px')
      drawers.forEach(({ wrapper }) => wrapper.unmount())
    }
    finally {
      delete (document.documentElement as unknown as Record<string, unknown>).clientWidth
    }
  })

  it('restores the body when the first drawer is unmounted while the second stays open', async () => {
    const first = drawer()
    const second = drawer()
    first.open.value = true
    second.open.value = true
    await nextTick()
    first.wrapper.unmount()
    expect(document.body.style.overflow).toBe('hidden')
    second.wrapper.unmount()
    expect(document.body.style.overflow).toBe('')
  })

  it('pads the side the root direction puts the scrollbar on, not the drawer direction', async () => {
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true })
    Object.defineProperty(document.documentElement, 'clientWidth', { value: 1264, configurable: true })
    try {
      // An LTR page with an RTL drawer: the scrollbar is on the right.
      const { open, wrapper } = drawer({ dir: 'rtl' })
      open.value = true
      await nextTick()
      expect(document.body.style.paddingRight).toBe('16px')
      expect(document.body.style.paddingLeft).toBe('')
      wrapper.unmount()
    }
    finally {
      delete (document.documentElement as unknown as Record<string, unknown>).clientWidth
    }
  })

  it('closes only the top-most open drawer on one Escape', async () => {
    const first = drawer()
    const second = drawer()
    first.open.value = true
    await nextTick()
    second.open.value = true
    await nextTick()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await nextTick()
    expect(second.open.value).toBe(false)
    expect(first.open.value).toBe(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await nextTick()
    expect(first.open.value).toBe(false)
    first.wrapper.unmount()
    second.wrapper.unmount()
  })

  it('keeps the lower drawer open when the top-most one ignores Escape', async () => {
    const first = drawer()
    const second = drawer({ closeOnEscape: false })
    first.open.value = true
    await nextTick()
    second.open.value = true
    await nextTick()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await nextTick()
    expect(first.open.value).toBe(true)
    expect(second.open.value).toBe(true)
    first.wrapper.unmount()
    second.wrapper.unmount()
  })

  it('returns focus to the opener when the component unmounts while open', async () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    const { open, wrapper } = drawer()
    open.value = true
    await nextTick()
    await nextTick()
    expect(document.activeElement).not.toBe(opener)
    wrapper.unmount()
    expect(document.activeElement).toBe(opener)
  })
})
