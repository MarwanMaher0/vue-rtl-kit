import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createRtl, RtlProvider, ToggleSwitch } from '../src'
import type { Direction } from '../src'

describe('ToggleSwitch', () => {
  it('renders a role switch with a thumb at the directional offset', async () => {
    const wrapper = mount(ToggleSwitch, {
      props: { modelValue: false, label: 'Notifications', travel: 24 },
    })
    try {
      const root = wrapper.get('[role="switch"]')
      expect(root.element.tagName).toBe('BUTTON')
      expect(root.classes()).toContain('rtl-switch')
      expect(root.attributes()).toMatchObject({
        type: 'button',
        role: 'switch',
        'aria-checked': 'false',
        'aria-label': 'Notifications',
        dir: 'ltr',
        tabindex: '0',
      })
      const thumb = wrapper.get('.rtl-switch-thumb')
      expect(thumb.attributes('aria-hidden')).toBe('true')
      expect(thumb.attributes('data-checked')).toBe('false')
      expect((thumb.element as HTMLElement).style.transform).toBe('translateX(0px)')
      expect((root.element as HTMLElement).style.inlineSize).toBe('44px')

      await wrapper.setProps({ modelValue: true, dir: 'rtl' })
      expect(root.attributes('aria-checked')).toBe('true')
      expect(root.attributes('dir')).toBe('rtl')
      expect(thumb.attributes('data-checked')).toBe('true')
      expect((thumb.element as HTMLElement).style.transform).toBe('translateX(-24px)')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('emits update:modelValue on click, keyboard and pointer drag (v-model)', async () => {
    const onUpdate = vi.fn()
    const wrapper = mount(ToggleSwitch, {
      props: { 'modelValue': false, 'travel': 20, 'onUpdate:modelValue': onUpdate },
    })
    try {
      await wrapper.get('[role="switch"]').trigger('click')
      expect(onUpdate).toHaveBeenCalledWith(true)
      // Controlled: the prop drives the rendered state until the parent feeds it back.
      expect(wrapper.attributes('aria-checked')).toBe('false')

      await wrapper.setProps({ modelValue: true })
      await wrapper.get('[role="switch"]').trigger('keydown', { key: 'Enter' })
      expect(onUpdate).toHaveBeenLastCalledWith(false)
      await wrapper.get('[role="switch"]').trigger('keydown', { key: 'ArrowLeft' })
      expect(onUpdate).toHaveBeenLastCalledWith(false)
      expect(onUpdate).toHaveBeenCalledTimes(3)

      // A forwarded click (a <label for> click has detail 1) toggles; only the echo of a handled
      // pointer press is skipped (see the next test).
      wrapper.get('[role="switch"]').element.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }))
      expect(onUpdate).toHaveBeenCalledTimes(4)
      expect(onUpdate).toHaveBeenLastCalledWith(false)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('toggles once for a <label for> click and once for a pointer tap with its click', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const on = ref(false)
    const wrapper = mount(defineComponent({
      setup: () => () => h('div', [
        h('label', { for: 'sw', class: 'lbl' }, 'Dark mode'),
        h(ToggleSwitch, { 'id': 'sw', 'modelValue': on.value, 'onUpdate:modelValue': (value: boolean) => { on.value = value } }),
      ]),
    }), { attachTo: host })
    const root = wrapper.get('[role="switch"]')
    const press = (type: string): void => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 10, button: 0 })
      Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: 'mouse' } })
      root.element.dispatchEvent(event)
    }
    try {
      // The label click is forwarded to the control: it must toggle, once.
      await wrapper.get('.lbl').trigger('click')
      expect(root.attributes('aria-checked')).toBe('true')

      // A tap is pointerdown + pointerup + the click the browser sends after them: still one toggle.
      press('pointerdown')
      press('pointerup')
      root.element.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true, cancelable: true }))
      await nextTick()
      expect(root.attributes('aria-checked')).toBe('false')

      // Once the echo window has passed, a click without a press (a screen reader,
      // element.click()) is not swallowed.
      await new Promise(resolve => setTimeout(resolve, 520))
      root.element.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true, cancelable: true }))
      await nextTick()
      expect(root.attributes('aria-checked')).toBe('true')
    }
    finally {
      wrapper.unmount()
      host.remove()
    }
  })

  it('lets a touch drag move the thumb: touch-action pan-y on the root', async () => {
    // jsdom's style object drops touch-action, so read the style the renderer writes.
    const html = await renderToString(createSSRApp({ render: () => h(ToggleSwitch, { modelValue: false }) }))
    expect(/<button[^>]*style="touch-action:pan-y;/.test(html)).toBe(true)
  })

  it('manages its own state when modelValue is omitted', async () => {
    const wrapper = mount(ToggleSwitch, { props: { dir: 'rtl', travel: 16 } })
    try {
      const root = wrapper.get('[role="switch"]')
      expect(root.attributes('aria-checked')).toBe('false')
      expect(wrapper.get('.rtl-switch-thumb').attributes('style')).toContain('translateX(0px)')
      await root.trigger('click')
      expect(root.attributes('aria-checked')).toBe('true')
      expect((wrapper.get('.rtl-switch-thumb').element as HTMLElement).style.transform).toBe('translateX(-16px)')
      expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
      await root.trigger('keydown', { key: ' ' })
      expect(root.attributes('aria-checked')).toBe('false')
      expect(wrapper.emitted('update:modelValue')).toEqual([[true], [false]])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('follows an RtlProvider and its live direction changes', async () => {
    const dir = ref<Direction>('ltr')
    const wrapper = mount(defineComponent({
      setup: () => () => h(RtlProvider, { dir: dir.value }, () => h(ToggleSwitch, {
        modelValue: true,
        travel: 20,
        'onUpdate:modelValue': () => {},
      })),
    }))
    try {
      const root = wrapper.get('[role="switch"]')
      const thumb = () => wrapper.get<HTMLElement>('.rtl-switch-thumb').element.style.transform
      expect(root.attributes('dir')).toBe('ltr')
      expect(thumb()).toBe('translateX(20px)')
      dir.value = 'rtl'
      await nextTick()
      expect(root.attributes('dir')).toBe('rtl')
      expect(thumb()).toBe('translateX(-20px)')
      root.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
      expect(wrapper.findComponent(ToggleSwitch).emitted('update:modelValue')).toEqual([[false]])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('disables interaction and forwards attrs and classes to the root', async () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar', syncDocument: false })
    const onUpdate = vi.fn()
    const wrapper = mount(ToggleSwitch, {
      props: { 'modelValue': false, 'disabled': true, 'label': 'الوضع الليلي', 'onUpdate:modelValue': onUpdate },
      attrs: { class: 'mine', id: 'night', style: 'margin-block-start: 4px' },
      global: { plugins: [rtl] },
    })
    try {
      const root = wrapper.get('[role="switch"]')
      expect(root.classes()).toEqual(expect.arrayContaining(['rtl-switch', 'mine']))
      expect(root.attributes()).toMatchObject({
        id: 'night',
        dir: 'rtl',
        'aria-label': 'الوضع الليلي',
        'aria-disabled': 'true',
        tabindex: '-1',
      })
      expect(root.attributes('disabled')).toBeDefined()
      expect((root.element as HTMLElement).style.cursor).toBe('not-allowed')
      await root.trigger('click')
      await root.trigger('keydown', { key: ' ' })
      expect(onUpdate).not.toHaveBeenCalled()
      expect(root.attributes('aria-checked')).toBe('false')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })
})
