// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { RtlProvider, SwipeRow } from '../src'
import type { SwipeRowDefaultSlotProps, SwipeRowState } from '../src'

function pointerEvent(type: string, init: { clientX: number, timeStamp?: number }): PointerEvent {
  const event = new MouseEvent(type, {
    clientX: init.clientX,
    button: 0,
    bubbles: true,
    cancelable: true,
  }) as PointerEvent
  Object.defineProperty(event, 'pointerId', { value: 1 })
  if (init.timeStamp !== undefined) {
    Object.defineProperty(event, 'timeStamp', { value: init.timeStamp })
  }
  return event
}

describe('SwipeRow', () => {
  it('renders default, start, and end slots with logical insets', () => {
    const wrapper = mount(SwipeRow, {
      props: { dir: 'rtl', maxReveal: 96 },
      slots: {
        default: (props?: SwipeRowDefaultSlotProps) => h('span', { class: 'body' }, `row:${props?.state}`),
        start: () => h('button', { type: 'button', class: 'archive' }, 'أرشفة'),
        end: () => h('button', { type: 'button', class: 'delete' }, 'حذف'),
      },
    })

    const root = wrapper.get('.rtl-swipe-row')
    const startPanel = wrapper.get('.rtl-swipe-row-start')
    const endPanel = wrapper.get('.rtl-swipe-row-end')
    expect(root.attributes('dir')).toBe('rtl')
    expect(root.attributes('data-state')).toBe('closed')
    expect(startPanel.attributes('style')).toContain('inset-inline-start: 0')
    expect(startPanel.attributes('style')).toContain('inline-size: 96px')
    expect(startPanel.attributes('aria-hidden')).toBe('true')
    expect(endPanel.attributes('style')).toContain('inset-inline-end: 0')
    expect(endPanel.attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('.body').text()).toBe('row:closed')
    wrapper.unmount()
  })

  it('updates v-model on swipe and keyboard, and reveals slot actions', async () => {
    const model = ref<SwipeRowState>('closed')
    const wrapper = mount(defineComponent({
      render: () => h(SwipeRow, {
        'modelValue': model.value,
        'dir': 'rtl',
        'maxReveal': 100,
        'onUpdate:modelValue': (value: SwipeRowState) => { model.value = value },
      }, {
        default: ({ state }: { state: SwipeRowState }) => h('span', { class: 'body' }, state),
        start: ({ close }: { close: () => void }) => h('button', { type: 'button', class: 'start-btn', onClick: close }, 'Pin'),
        end: () => h('button', { type: 'button', class: 'end-btn' }, 'Delete'),
      }),
    }))

    const content = wrapper.get('.rtl-swipe-row-content')
    content.element.dispatchEvent(pointerEvent('pointerdown', { clientX: 200, timeStamp: 0 }))
    document.dispatchEvent(pointerEvent('pointermove', { clientX: 110, timeStamp: 150 }))
    document.dispatchEvent(pointerEvent('pointerup', { clientX: 110, timeStamp: 300 }))
    await nextTick()

    expect(model.value).toBe('start')
    expect(wrapper.get('.rtl-swipe-row').attributes('data-state')).toBe('start')
    expect(wrapper.get('.rtl-swipe-row-start').attributes('aria-hidden')).toBeUndefined()
    expect(wrapper.get('.rtl-swipe-row-end').attributes('aria-hidden')).toBe('true')
    expect(content.attributes('style')).toContain('translateX(-100px)')

    await wrapper.get('.start-btn').trigger('click')
    expect(model.value).toBe('closed')

    await content.trigger('keydown', { key: 'ArrowRight' })
    expect(model.value).toBe('end')
    expect(content.attributes('style')).toContain('translateX(100px)')

    await content.trigger('keydown', { key: 'Escape' })
    expect(model.value).toBe('closed')
    wrapper.unmount()
  })

  it('inherits dir from RtlProvider and works uncontrolled', async () => {
    const wrapper = mount(defineComponent({
      render: () => h(RtlProvider, { dir: 'rtl' }, () => h(SwipeRow, { maxReveal: 80 }, {
        default: () => h('span', 'Row'),
        start: () => h('button', 'Archive'),
      })),
    }))
    const content = wrapper.get('.rtl-swipe-row-content')
    await content.trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.get('.rtl-swipe-row').attributes('data-state')).toBe('start')
    expect(content.attributes('style')).toContain('translateX(-80px)')
    expect(wrapper.find('.rtl-swipe-row-end').exists()).toBe(false)
    wrapper.unmount()
  })
})
