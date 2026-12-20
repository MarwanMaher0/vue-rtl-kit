import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { ColumnResizer } from '../src/components/ColumnResizer'
import { createRtl } from '../src/core'

function pointerEvent(type: string, clientX: number, clientY = 0): PointerEvent {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY, button: 0 })
  Object.defineProperties(event, {
    pointerId: { value: 1 },
    pointerType: { value: 'mouse' },
  })
  return event as PointerEvent
}

describe('ColumnResizer', () => {
  it('renders a vertical separator with ARIA values and a handle style', () => {
    const wrapper = mount(ColumnResizer, { props: { modelValue: 240, min: 100, max: 500, label: 'Name' } })
    const handle = wrapper.get('.rtl-col-resizer')
    expect(handle.attributes('role')).toBe('separator')
    expect(handle.attributes('tabindex')).toBe('0')
    expect(handle.attributes('aria-orientation')).toBe('vertical')
    expect(handle.attributes('aria-valuenow')).toBe('240')
    expect(handle.attributes('aria-valuemin')).toBe('100')
    expect(handle.attributes('aria-valuemax')).toBe('500')
    expect(handle.attributes('aria-label')).toBe('Name')
    expect(handle.attributes('data-column')).toBe('0')
    expect((handle.element as HTMLElement).style.cursor).toBe('col-resize')
    expect((handle.element as HTMLElement).style.touchAction).toBe('none')
    expect((handle.element as HTMLElement).style.position).toBe('absolute')
    expect((handle.element as HTMLElement).style.insetInlineEnd).toBe('-5px')
    expect((handle.element as HTMLElement).style.inlineSize).toBe('10px')
    expect(handle.attributes('data-dragging')).toBeUndefined()
    wrapper.unmount()
  })

  it('lets an aria-label attribute win over the label prop and the default', () => {
    const named = mount(ColumnResizer, { props: { modelValue: 240, label: 'Name' }, attrs: { 'aria-label': 'Resize the price column' } })
    expect(named.get('.rtl-col-resizer').attributes('aria-label')).toBe('Resize the price column')
    named.unmount()
    const plain = mount(ColumnResizer, { props: { modelValue: 240 }, attrs: { 'aria-label': 'Price' } })
    expect(plain.get('.rtl-col-resizer').attributes('aria-label')).toBe('Price')
    plain.unmount()
  })

  it('clamps an out-of-bounds model in the markup without emitting', () => {
    const onUpdate = vi.fn()
    const wrapper = mount(ColumnResizer, { props: { modelValue: 900, min: 100, max: 400, 'onUpdate:modelValue': onUpdate } })
    expect(wrapper.get('.rtl-col-resizer').attributes('aria-valuenow')).toBe('400')
    expect(onUpdate).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('omits aria-valuemax when max is not finite and names the handle by default', () => {
    const wrapper = mount(ColumnResizer, { props: { modelValue: 240, max: Number.POSITIVE_INFINITY } })
    const handle = wrapper.get('.rtl-col-resizer')
    expect(handle.attributes('aria-valuemax')).toBeUndefined()
    expect(handle.attributes('aria-valuemin')).toBe('48')
    expect(handle.attributes('aria-label')).toBe('Resize column')
    wrapper.unmount()
  })

  it('emits update:modelValue for keyboard moves and drags (v-model)', async () => {
    const onUpdate = vi.fn()
    const wrapper = mount(ColumnResizer, { props: { modelValue: 240, min: 100, max: 500, 'onUpdate:modelValue': onUpdate } })
    const handle = wrapper.get('.rtl-col-resizer')
    await handle.trigger('keydown', { key: 'ArrowRight' })
    expect(onUpdate).toHaveBeenCalledWith(248)
    // Controlled: the rendered value follows the prop, not the emitted value.
    expect(handle.attributes('aria-valuenow')).toBe('240')
    await wrapper.setProps({ modelValue: 248 })
    expect(handle.attributes('aria-valuenow')).toBe('248')

    handle.element.dispatchEvent(pointerEvent('pointerdown', 248))
    handle.element.dispatchEvent(pointerEvent('pointermove', 288))
    handle.element.dispatchEvent(pointerEvent('pointerup', 288))
    await nextTick()
    expect(onUpdate).toHaveBeenLastCalledWith(288)
    wrapper.unmount()
  })

  it('mirrors keyboard and drag direction in RTL', async () => {
    const onUpdate = vi.fn()
    const wrapper = mount(ColumnResizer, { props: { modelValue: 240, dir: 'rtl', 'onUpdate:modelValue': onUpdate } })
    const handle = wrapper.get('.rtl-col-resizer')
    await handle.trigger('keydown', { key: 'ArrowLeft' })
    expect(onUpdate).toHaveBeenCalledWith(248)
    handle.element.dispatchEvent(pointerEvent('pointerdown', 400))
    handle.element.dispatchEvent(pointerEvent('pointermove', 370))
    handle.element.dispatchEvent(pointerEvent('pointerup', 370))
    expect(onUpdate).toHaveBeenLastCalledWith(270)
    wrapper.unmount()
  })

  it('follows the direction context when dir is not given', async () => {
    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' })
    const onUpdate = vi.fn()
    const wrapper = mount(ColumnResizer, { props: { modelValue: 240, 'onUpdate:modelValue': onUpdate }, global: { plugins: [rtl] } })
    try {
      await wrapper.get('.rtl-col-resizer').trigger('keydown', { key: 'ArrowRight' })
      expect(onUpdate).toHaveBeenCalledWith(232)
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('manages its own width from 120 when the model is omitted', async () => {
    const onUpdate = vi.fn()
    const wrapper = mount(ColumnResizer, { props: { 'onUpdate:modelValue': onUpdate } })
    const handle = wrapper.get('.rtl-col-resizer')
    expect(handle.attributes('aria-valuenow')).toBe('120')
    await handle.trigger('keydown', { key: 'ArrowRight' })
    expect(onUpdate).toHaveBeenLastCalledWith(128)
    handle.element.dispatchEvent(pointerEvent('pointerdown', 128))
    handle.element.dispatchEvent(pointerEvent('pointermove', 100))
    handle.element.dispatchEvent(pointerEvent('pointerup', 100))
    await nextTick()
    expect(handle.attributes('aria-valuenow')).toBe('100')
    wrapper.unmount()
  })

  it('marks the handle while dragging and resets it on double-click', async () => {
    const width = ref(240)
    const wrapper = mount(defineComponent({
      setup() {
        return () => h(ColumnResizer, {
          modelValue: width.value,
          min: 100,
          max: 500,
          'onUpdate:modelValue': (next: number) => { width.value = next },
        })
      },
    }))
    const handle = wrapper.get('.rtl-col-resizer')
    handle.element.dispatchEvent(pointerEvent('pointerdown', 240))
    handle.element.dispatchEvent(pointerEvent('pointermove', 300))
    await nextTick()
    expect(handle.attributes('data-dragging')).toBe('')
    expect(width.value).toBe(300)
    handle.element.dispatchEvent(pointerEvent('pointerup', 300))
    await nextTick()
    expect(handle.attributes('data-dragging')).toBeUndefined()
    await handle.trigger('keydown', { key: 'End' })
    expect(width.value).toBe(500)
    await handle.trigger('dblclick')
    expect(width.value).toBe(240)
    wrapper.unmount()
  })

  it('merges fallthrough attrs onto the handle', () => {
    const wrapper = mount(ColumnResizer, {
      props: { modelValue: 240 },
      attrs: { class: 'wide', style: 'inline-size: 12px', id: 'name-resizer', 'data-testid': 'resizer' },
    })
    const handle = wrapper.get('.rtl-col-resizer')
    expect(handle.classes()).toContain('wide')
    expect(handle.attributes('id')).toBe('name-resizer')
    expect(handle.attributes('data-testid')).toBe('resizer')
    expect((handle.element as HTMLElement).style.inlineSize).toBe('12px')
    expect((handle.element as HTMLElement).style.position).toBe('absolute')
    wrapper.unmount()
  })
})
