import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { SplitPane } from '../src/components/SplitPane'
import { createRtl } from '../src/core'

function pointerEvent(type: string, clientX: number, clientY = 0): PointerEvent {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY, button: 0 })
  Object.defineProperties(event, {
    pointerId: { value: 1 },
    pointerType: { value: 'mouse' },
  })
  return event as PointerEvent
}

describe('SplitPane', () => {
  it('renders a logical grid with the start pane at the inline start', () => {
    const wrapper = mount(SplitPane, {
      props: { size: 240, min: 100, max: 500, label: 'Sidebar' },
      slots: { start: '<nav>Start</nav>', end: '<main>End</main>' },
    })
    const root = wrapper.get('.rtl-split')
    expect(root.attributes('dir')).toBe('ltr')
    expect(root.attributes('data-orientation')).toBe('horizontal')
    expect((root.element as HTMLElement).style.display).toBe('grid')
    expect((root.element as HTMLElement).style.gridTemplateColumns).toBe('240px 8px 1fr')
    expect((root.element as HTMLElement).style.gridTemplateRows).toBe('')
    expect(wrapper.get('.rtl-split-start').html()).toContain('<nav>Start</nav>')
    expect(wrapper.get('.rtl-split-end').html()).toContain('<main>End</main>')
    // The start pane is the first grid item, so dir alone places it on the
    // right in RTL — no physical styles are involved.
    expect(root.findAll('div').map(pane => pane.classes()[0])).toEqual([
      'rtl-split-start',
      'rtl-split-separator',
      'rtl-split-end',
    ])
    const separator = wrapper.get('.rtl-split-separator')
    expect(separator.attributes('role')).toBe('separator')
    expect(separator.attributes('tabindex')).toBe('0')
    expect(separator.attributes('aria-valuenow')).toBe('240')
    expect(separator.attributes('aria-valuemin')).toBe('100')
    expect(separator.attributes('aria-valuemax')).toBe('500')
    expect(separator.attributes('aria-orientation')).toBe('horizontal')
    expect(separator.attributes('aria-label')).toBe('Sidebar')
    expect((separator.element as HTMLElement).style.touchAction).toBe('none')
    wrapper.unmount()
  })

  it('places the start pane on the right in RTL through dir alone', () => {
    const wrapper = mount(SplitPane, { props: { size: 240, dir: 'rtl' } })
    expect(wrapper.get('.rtl-split').attributes('dir')).toBe('rtl')
    expect((wrapper.get('.rtl-split').element as HTMLElement).style.gridTemplateColumns).toBe('240px 8px 1fr')
    wrapper.unmount()
  })

  it('follows the direction context when dir is not given', () => {
    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' })
    const wrapper = mount(SplitPane, { props: { size: 240 }, global: { plugins: [rtl] } })
    try {
      expect(wrapper.get('.rtl-split').attributes('dir')).toBe('rtl')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('stacks panes with grid rows for a vertical split', () => {
    const wrapper = mount(SplitPane, { props: { size: 120, orientation: 'vertical' } })
    const root = wrapper.get('.rtl-split').element as HTMLElement
    expect(root.style.gridTemplateRows).toBe('120px 8px 1fr')
    expect(root.style.gridTemplateColumns).toBe('')
    const separator = wrapper.get('.rtl-split-separator')
    expect(separator.attributes('aria-orientation')).toBe('vertical')
    expect((separator.element as HTMLElement).style.cursor).toBe('row-resize')
    wrapper.unmount()
  })

  it('emits update:size for keyboard moves and drags (v-model:size)', async () => {
    const onUpdate = vi.fn()
    const wrapper = mount(SplitPane, {
      props: { 'size': 240, 'min': 100, 'max': 500, 'onUpdate:size': onUpdate },
    })
    const separator = wrapper.get('.rtl-split-separator')
    await separator.trigger('keydown', { key: 'ArrowRight' })
    expect(onUpdate).toHaveBeenCalledWith(256)
    // Controlled: the rendered track follows the prop, not the emitted value.
    expect((wrapper.get('.rtl-split').element as HTMLElement).style.gridTemplateColumns).toBe('240px 8px 1fr')
    await wrapper.setProps({ size: 256 })
    expect((wrapper.get('.rtl-split').element as HTMLElement).style.gridTemplateColumns).toBe('256px 8px 1fr')

    separator.element.dispatchEvent(pointerEvent('pointerdown', 256))
    separator.element.dispatchEvent(pointerEvent('pointermove', 286))
    separator.element.dispatchEvent(pointerEvent('pointerup', 286))
    await nextTick()
    expect(onUpdate).toHaveBeenLastCalledWith(286)
    expect(wrapper.get('.rtl-split').attributes('data-dragging')).toBeUndefined()
    wrapper.unmount()
  })

  it('mirrors keyboard and drag direction in RTL', async () => {
    const onUpdate = vi.fn()
    const wrapper = mount(SplitPane, {
      props: { 'size': 240, 'dir': 'rtl', 'onUpdate:size': onUpdate },
    })
    const separator = wrapper.get('.rtl-split-separator')
    await separator.trigger('keydown', { key: 'ArrowLeft' })
    expect(onUpdate).toHaveBeenCalledWith(256)
    separator.element.dispatchEvent(pointerEvent('pointerdown', 400))
    separator.element.dispatchEvent(pointerEvent('pointermove', 370))
    separator.element.dispatchEvent(pointerEvent('pointerup', 370))
    expect(onUpdate).toHaveBeenLastCalledWith(270)
    wrapper.unmount()
  })

  it('manages its own size from 200 when size is omitted', async () => {
    const wrapper = mount(SplitPane)
    expect((wrapper.get('.rtl-split').element as HTMLElement).style.gridTemplateColumns).toBe('200px 8px 1fr')
    await wrapper.get('.rtl-split-separator').trigger('keydown', { key: 'ArrowRight' })
    expect((wrapper.get('.rtl-split').element as HTMLElement).style.gridTemplateColumns).toBe('216px 8px 1fr')
    wrapper.unmount()
  })

  it('clamps an out-of-bounds size on mount without emitting', async () => {
    const onUpdate = vi.fn()
    const wrapper = mount(SplitPane, {
      props: { 'size': 900, 'min': 100, 'max': 400, 'onUpdate:size': onUpdate },
    })
    expect((wrapper.get('.rtl-split').element as HTMLElement).style.gridTemplateColumns).toBe('400px 8px 1fr')
    expect(wrapper.get('.rtl-split-separator').attributes('aria-valuenow')).toBe('400')
    expect(onUpdate).not.toHaveBeenCalled()
    await wrapper.get('.rtl-split-separator').trigger('keydown', { key: 'ArrowLeft' })
    expect(onUpdate).toHaveBeenCalledWith(384)
    wrapper.unmount()
  })

  it('resets on double-click and marks the container while dragging', async () => {
    const size = ref(240)
    const wrapper = mount(defineComponent({
      setup() {
        return () => h(SplitPane, {
          size: size.value,
          min: 100,
          max: 500,
          'onUpdate:size': (next: number) => { size.value = next },
        })
      },
    }))
    const separator = wrapper.get('.rtl-split-separator')
    separator.element.dispatchEvent(pointerEvent('pointerdown', 240))
    separator.element.dispatchEvent(pointerEvent('pointermove', 300))
    await nextTick()
    expect(wrapper.get('.rtl-split').attributes('data-dragging')).toBe('')
    expect(size.value).toBe(300)
    separator.element.dispatchEvent(pointerEvent('pointerup', 300))
    await nextTick()
    expect(wrapper.get('.rtl-split').attributes('data-dragging')).toBeUndefined()
    await separator.trigger('dblclick')
    expect(size.value).toBe(240)
    expect((wrapper.get('.rtl-split').element as HTMLElement).style.gridTemplateColumns).toBe('240px 8px 1fr')
    wrapper.unmount()
  })

  it('merges fallthrough attrs onto the container', () => {
    const wrapper = mount(SplitPane, {
      props: { size: 240 },
      attrs: { class: 'editor', style: 'block-size: 320px', id: 'layout' },
    })
    const root = wrapper.get('.rtl-split')
    expect(root.classes()).toContain('editor')
    expect(root.attributes('id')).toBe('layout')
    expect((root.element as HTMLElement).style.blockSize).toBe('320px')
    wrapper.unmount()
  })
})
