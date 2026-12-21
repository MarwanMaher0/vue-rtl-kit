import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { createRtl } from '../src/core'
import { useImageCompare } from '../src/composables/useImageCompare'

function pointerEvent(type: string, init: Partial<PointerEvent> = {}): PointerEvent {
  return {
    type,
    button: 0,
    pointerId: 1,
    clientX: 0,
    currentTarget: null,
    ...init,
  } as PointerEvent
}

describe('useImageCompare', () => {
  it('computes logical handleStyle, clipStyles and slider handleProps', () => {
    const position = ref(30)
    const dir = ref<'ltr' | 'rtl'>('ltr')
    const { handleStyle, clipStyles, handleProps } = useImageCompare({
      position,
      dir,
      step: 10,
      label: 'Compare',
      locale: 'en',
    })

    expect(handleStyle.value).toMatchObject({
      position: 'absolute',
      insetBlock: '0',
      insetInlineStart: '30%',
      touchAction: 'none',
    })
    expect(handleStyle.value).not.toHaveProperty('left')
    expect(handleStyle.value).not.toHaveProperty('right')
    expect(clipStyles.value).toEqual({
      before: { clipPath: 'inset(0 70% 0 0)' },
      after: { clipPath: 'inset(0 0 0 30%)' },
    })
    expect(handleProps.value.role).toBe('slider')
    expect(handleProps.value['aria-valuenow']).toBe(30)
    expect(handleProps.value['aria-valuetext']).toBe('30%')
    expect(handleProps.value['aria-label']).toBe('Compare')
    expect(handleProps.value.tabindex).toBe(0)

    dir.value = 'rtl'
    expect(clipStyles.value).toEqual({
      before: { clipPath: 'inset(0 0 0 70%)' },
      after: { clipPath: 'inset(0 30% 0 0)' },
    })
  })

  it('defaults dir and locale from createRtl context', async () => {
    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' })
    const position = ref(50)
    let result!: ReturnType<typeof useImageCompare>
    const wrapper = mount(defineComponent({
      setup() {
        result = useImageCompare({ position })
        return () => h('div')
      },
    }), { global: { plugins: [rtl] } })

    try {
      expect(result.clipStyles.value.before).toEqual({ clipPath: 'inset(0 0 0 50%)' })
      expect(result.handleProps.value['aria-valuetext']).toContain('٥٠')
      rtl.setLocale('en')
      await nextTick()
      expect(result.clipStyles.value.before).toEqual({ clipPath: 'inset(0 50% 0 0)' })
      expect(result.handleProps.value['aria-valuetext']).toBe('50%')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('updates position from pointer drag using container rect and releases capture', () => {
    const position = ref(50)
    const containerEl = {
      getBoundingClientRect: () => ({ left: 100, width: 400 } as DOMRect),
    } as HTMLElement
    const container = ref<HTMLElement | null>(containerEl)
    const setPointerCapture = vi.fn()
    const releasePointerCapture = vi.fn()
    const hasPointerCapture = vi.fn(() => true)
    const target = { setPointerCapture, releasePointerCapture, hasPointerCapture } as unknown as Element

    const { handleProps } = useImageCompare({ position, dir: 'rtl', container })

    // Non-primary button is ignored
    handleProps.value.onPointerdown(pointerEvent('pointerdown', { button: 2, clientX: 200, currentTarget: target }))
    expect(position.value).toBe(50)

    handleProps.value.onPointerdown(pointerEvent('pointerdown', { clientX: 300, currentTarget: target }))
    expect(setPointerCapture).toHaveBeenCalledWith(1)
    expect(position.value).toBe(50)

    // Drag left in RTL raises position
    handleProps.value.onPointermove(pointerEvent('pointermove', { clientX: 200 }))
    expect(position.value).toBe(75)

    // Another pointer id is ignored
    handleProps.value.onPointermove(pointerEvent('pointermove', { pointerId: 2, clientX: 100 }))
    expect(position.value).toBe(75)

    handleProps.value.onPointerup(pointerEvent('pointerup', { clientX: 150 }))
    expect(position.value).toBe(87.5)
    expect(releasePointerCapture).toHaveBeenCalledWith(1)

    // Moves after release are ignored
    handleProps.value.onPointermove(pointerEvent('pointermove', { clientX: 500 }))
    expect(position.value).toBe(87.5)
  })

  it('handles pointercancel and keyboard navigation', () => {
    const position = ref(50)
    const { handleProps } = useImageCompare({ position, dir: 'rtl', step: 10 })

    const preventDefault = vi.fn()
    handleProps.value.onKeydown({ key: 'ArrowLeft', defaultPrevented: false, isComposing: false, ctrlKey: false, altKey: false, metaKey: false, preventDefault } as unknown as KeyboardEvent)
    expect(position.value).toBe(60)
    expect(preventDefault).toHaveBeenCalledTimes(1)

    // Modified key is ignored
    handleProps.value.onKeydown({ key: 'ArrowRight', defaultPrevented: false, isComposing: false, ctrlKey: true, altKey: false, metaKey: false, preventDefault } as unknown as KeyboardEvent)
    expect(position.value).toBe(60)

    // Pointer cancel ends active drag
    const target = {
      setPointerCapture: vi.fn(),
      releasePointerCapture: vi.fn(),
      hasPointerCapture: vi.fn(() => true),
      parentElement: { getBoundingClientRect: () => ({ left: 0, width: 200 } as DOMRect) },
    } as unknown as Element
    handleProps.value.onPointerdown(pointerEvent('pointerdown', { clientX: 100, currentTarget: target }))
    handleProps.value.onPointercancel(pointerEvent('pointercancel'))
    expect((target as unknown as { releasePointerCapture: ReturnType<typeof vi.fn> }).releasePointerCapture).toHaveBeenCalledWith(1)
  })

  it('ends a drag when the owning scope is disposed', () => {
    const position = ref(50)
    const releasePointerCapture = vi.fn()
    const target = {
      setPointerCapture: vi.fn(),
      releasePointerCapture,
      hasPointerCapture: vi.fn(() => true),
    } as unknown as Element
    const container = ref({ getBoundingClientRect: () => ({ left: 0, width: 200 } as DOMRect) } as HTMLElement)
    const scope = effectScope()
    const handlers = scope.run(() => useImageCompare({ position, container }))!.handleProps.value

    handlers.onPointerdown(pointerEvent('pointerdown', { clientX: 100, currentTarget: target }))
    handlers.onPointermove(pointerEvent('pointermove', { clientX: 150 }))
    expect(position.value).toBe(75)
    expect(releasePointerCapture).not.toHaveBeenCalled()

    scope.stop()
    expect(releasePointerCapture).toHaveBeenCalledTimes(1)
    expect(releasePointerCapture).toHaveBeenCalledWith(1)

    // Later moves and the late pointerup change nothing.
    handlers.onPointermove(pointerEvent('pointermove', { clientX: 20 }))
    handlers.onPointerup(pointerEvent('pointerup', { clientX: 20 }))
    expect(position.value).toBe(75)
    expect(releasePointerCapture).toHaveBeenCalledTimes(1)
  })
})
