// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { DrawerPanel, RtlProvider } from '../src'
import type { Direction, DrawerPanelSlotProps, DrawerSide } from '../src'

afterEach(() => {
  document.body.innerHTML = ''
  document.body.style.overflow = ''
  document.body.style.paddingLeft = ''
  document.body.style.paddingRight = ''
  vi.restoreAllMocks()
})

describe('DrawerPanel', () => {
  it('renders nothing while closed and mounts backdrop + panel when open', async () => {
    const open = ref(false)
    const wrapper = mount(defineComponent({
      setup: () => () => h(DrawerPanel, {
        modelValue: open.value,
        'onUpdate:modelValue': (v: boolean) => { open.value = v },
        side: 'start',
        dir: 'rtl',
        label: 'القائمة',
      }, {
        default: ({ close, side, physical, dir }: DrawerPanelSlotProps) => h('div', [
          h('span', { class: 'meta' }, `${side}:${physical}:${dir}`),
          h('button', { class: 'close-btn', onClick: close }, 'إغلاق'),
        ]),
      }),
    }))

    expect(wrapper.find('.rtl-drawer-panel').exists()).toBe(false)
    expect(wrapper.find('.rtl-drawer-backdrop').exists()).toBe(false)

    open.value = true
    await nextTick()

    const panel = wrapper.get('.rtl-drawer-panel')
    const backdrop = wrapper.get('.rtl-drawer-backdrop')
    expect(panel.attributes('role')).toBe('dialog')
    expect(panel.attributes('aria-modal')).toBe('true')
    expect(panel.attributes('aria-label')).toBe('القائمة')
    expect(panel.attributes('dir')).toBe('rtl')
    expect(panel.attributes('data-side')).toBe('start')
    expect(panel.attributes('data-physical-side')).toBe('right')
    expect(backdrop.attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('.meta').text()).toBe('start:right:rtl')

    // Slot close() emits update:modelValue(false)
    await wrapper.get('.close-btn').trigger('click')
    expect(open.value).toBe(false)
    expect(wrapper.find('.rtl-drawer-panel').exists()).toBe(false)
    wrapper.unmount()
  })

  it('uses logical properties only and updates when side or dir changes', async () => {
    const side = ref<DrawerSide>('start')
    const dir = ref<Direction>('rtl')
    const wrapper = mount(defineComponent({
      setup: () => () => h(RtlProvider, { dir: dir.value }, () =>
        h(DrawerPanel, { modelValue: true, side: side.value, class: 'custom-drawer' }, () => 'Body'),
      ),
    }))

    const panel = wrapper.get('.rtl-drawer-panel')
    expect(panel.classes()).toContain('custom-drawer')
    expect(panel.attributes('style')).toContain('inset-block: 0')
    expect(panel.attributes('style')).toContain('inset-inline: 0 auto')
    expect(panel.attributes('style')).not.toMatch(/(?:^|;\s*)(?:top|right|bottom|left):/)

    side.value = 'end'
    await nextTick()
    expect(panel.attributes('data-physical-side')).toBe('left')
    expect(panel.attributes('style')).toContain('inset-inline: auto 0')

    side.value = 'bottom'
    await nextTick()
    expect(panel.attributes('data-physical-side')).toBe('bottom')
    expect(panel.attributes('style')).toContain('inset-block: auto 0')
    expect(panel.attributes('style')).toContain('inset-inline: 0')

    side.value = 'start'
    dir.value = 'ltr'
    await nextTick()
    expect(panel.attributes('dir')).toBe('ltr')
    expect(panel.attributes('data-physical-side')).toBe('left')

    wrapper.unmount()
  })

  it('omits the backdrop and aria-modal when modal is false', () => {
    const wrapper = mount(DrawerPanel, {
      props: { modelValue: true, modal: false, side: 'end', dir: 'rtl' },
      slots: { default: () => 'Sheet' },
    })
    expect(wrapper.find('.rtl-drawer-backdrop').exists()).toBe(false)
    const panel = wrapper.get('.rtl-drawer-panel')
    expect(panel.attributes('aria-modal')).toBeUndefined()
    expect(panel.attributes('data-physical-side')).toBe('left')
    wrapper.unmount()
  })

  it('closes on backdrop click and Escape key', async () => {
    const wrapper = mount(DrawerPanel, {
      props: { modelValue: true, modal: true, side: 'start', dir: 'rtl' },
      slots: { default: () => 'Body' },
    })

    await wrapper.get('.rtl-drawer-backdrop').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])

    await wrapper.get('.rtl-drawer-panel').trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('update:modelValue')).toEqual([[false], [false]])
    wrapper.unmount()
  })

  it('skips entrance animation when prefers-reduced-motion matches', () => {
    const animate = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'animate', { value: animate, configurable: true })
    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn(() => ({ matches: true })),
      configurable: true,
    })

    const reduced = mount(DrawerPanel, { props: { modelValue: true, side: 'start', dir: 'rtl' } })
    expect(animate).not.toHaveBeenCalled()
    reduced.unmount()

    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn(() => ({ matches: false })),
      configurable: true,
    })
    const animated = mount(DrawerPanel, { props: { modelValue: true, side: 'start', dir: 'rtl' } })
    expect(animate).toHaveBeenCalledWith({ transform: ['translateX(100%)', 'none'] }, 200)
    animated.unmount()

    delete (HTMLElement.prototype as { animate?: unknown }).animate
  })
})
