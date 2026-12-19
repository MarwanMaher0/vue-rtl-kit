import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import type { Direction, ToastRegionExposed } from '../src'
import { createRtl, RtlProvider, ToastRegion } from '../src'

const PHYSICAL = /(?:^|[;\s])(?:top|right|bottom|left|margin-left|margin-right|padding-left|padding-right)\s*:/

describe('ToastRegion', () => {
  let reduce = false
  const animate = vi.fn()

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    reduce = false
    animate.mockClear()
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query === '(prefers-reduced-motion: reduce)' }))
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, writable: true, value: animate })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(HTMLElement.prototype, 'animate')
    document.body.innerHTML = ''
  })

  it('renders an empty, labelled region with logical insets', () => {
    const wrapper = mount(ToastRegion, { props: { position: 'bottom-end' } })
    try {
      const region = wrapper.get('.rtl-toast-region')
      expect(region.element).toBe(wrapper.element)
      expect(region.attributes()).toMatchObject({ role: 'region', 'aria-label': 'Notifications', dir: 'ltr' })
      expect(region.element.children).toHaveLength(0)
      const style = (region.element as HTMLElement).style
      expect(style.position).toBe('fixed')
      expect(style.getPropertyValue('inset-block')).toBe('auto 0')
      expect(style.getPropertyValue('inset-inline')).toBe('auto 0')
      expect(style.justifyItems).toBe('end')
      expect(region.attributes('style')).not.toMatch(PHYSICAL)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('shows toasts pushed through the exposed methods and counts a repeated one', async () => {
    const wrapper = mount(ToastRegion, { attachTo: document.body })
    try {
      const region = wrapper.vm as unknown as ToastRegionExposed
      const id = region.push({ text: 'تم الحفظ', kind: 'success' })
      region.push({ text: 'Upload failed', kind: 'error' })
      await nextTick()

      const items = wrapper.findAll('.rtl-toast')
      expect(items.map(item => item.attributes('data-toast-id'))).toEqual([id, 'toast-2'])
      expect(items[0]!.attributes()).toMatchObject({ role: 'status', 'aria-live': 'polite', tabindex: '0', 'data-kind': 'success' })
      expect(items[1]!.attributes()).toMatchObject({ role: 'alert', 'aria-live': 'assertive', 'data-kind': 'error' })
      // The text sets its own direction, whatever the region's is.
      expect(items[0]!.get('span').attributes('dir')).toBe('auto')
      expect(items[0]!.text()).toBe('تم الحفظ')
      expect(items[0]!.attributes('style')).not.toMatch(PHYSICAL)
      // The default content has no control of its own; a close button belongs to the slot.
      expect(wrapper.find('button').exists()).toBe(false)

      region.push({ text: 'تم الحفظ', kind: 'success' })
      await nextTick()
      expect(wrapper.findAll('.rtl-toast')).toHaveLength(2)
      expect(wrapper.findAll('.rtl-toast')[0]!.text()).toBe('تم الحفظ ×2')
      expect(region.toasts.map(toast => toast.count)).toEqual([2, 1])

      region.dismiss(id)
      await nextTick()
      expect(wrapper.findAll('.rtl-toast').map(item => item.attributes('data-toast-id'))).toEqual(['toast-2'])
      await wrapper.get('.rtl-toast').trigger('keydown', { key: 'Escape' })
      expect(wrapper.findAll('.rtl-toast')).toHaveLength(0)

      region.push('a')
      region.push('b')
      region.clear()
      await nextTick()
      expect(wrapper.findAll('.rtl-toast')).toHaveLength(0)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders text as text, never as markup', async () => {
    const wrapper = mount(ToastRegion)
    try {
      ;(wrapper.vm as unknown as ToastRegionExposed).push('<img src=x onerror=alert(1)> <b>bold</b>')
      await nextTick()
      const text = wrapper.get('.rtl-toast span')
      expect(text.element.children).toHaveLength(0)
      expect(text.text()).toBe('<img src=x onerror=alert(1)> <b>bold</b>')
      expect(wrapper.find('img').exists()).toBe(false)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('hands the toast and a dismiss function to the toast slot and keeps the item wrapper', async () => {
    const wrapper = mount(ToastRegion, {
      props: { label: 'Order updates' },
      slots: {
        toast: ({ toast, dismiss }) => [
          h('strong', `${toast.kind}: ${toast.text} (${toast.count})`),
          h('button', { type: 'button', class: 'mine', onClick: dismiss }, 'Close'),
        ],
      },
    })
    try {
      const region = wrapper.vm as unknown as ToastRegionExposed
      region.push({ text: 'Shipped', data: { order: 7 } })
      region.push({ text: 'Delayed', kind: 'warning' })
      await nextTick()
      expect(wrapper.attributes('aria-label')).toBe('Order updates')
      expect(wrapper.findAll('.rtl-toast').map(item => item.attributes('role'))).toEqual(['status', 'alert'])
      expect(wrapper.findAll('strong').map(node => node.text())).toEqual(['info: Shipped (1)', 'warning: Delayed (1)'])
      expect(wrapper.find('.rtl-toast span').exists()).toBe(false)

      await wrapper.findAll('.mine')[0]!.trigger('click')
      expect(wrapper.findAll('strong').map(node => node.text())).toEqual(['warning: Delayed (1)'])

      // A press on the slot's button is the button's, not the start of a swipe.
      const item = wrapper.get<HTMLElement>('.rtl-toast')
      await item.get('.mine').trigger('pointerdown', { pointerId: 1, button: 0, clientX: 0 })
      await item.get('.mine').trigger('pointerup', { pointerId: 1, clientX: 300 })
      expect(region.toasts).toHaveLength(1)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('follows limit, position, dir and label props at runtime', async () => {
    const wrapper = mount(ToastRegion, { props: { limit: 2, position: 'top-start', dir: 'ltr' } })
    try {
      const region = wrapper.vm as unknown as ToastRegionExposed
      const shown = (): string[] => wrapper.findAll('.rtl-toast').map(node => node.text())
      for (const text of ['a', 'b', 'c']) region.push({ text, sticky: true, duration: 1 })
      await nextTick()
      // Sticky toasts are never evicted, so the region grows past its limit.
      expect(shown()).toEqual(['a', 'b', 'c'])
      region.clear()
      for (const text of ['a', 'b', 'c']) region.push(text)
      await nextTick()
      expect(shown()).toEqual(['b', 'c'])

      await wrapper.setProps({ limit: 1, position: 'bottom-center', dir: 'rtl', label: 'تنبيهات' })
      expect(shown()).toEqual(['c'])
      expect(wrapper.attributes()).toMatchObject({ dir: 'rtl', 'aria-label': 'تنبيهات' })
      const style = (wrapper.element as HTMLElement).style
      expect(style.getPropertyValue('inset-block')).toBe('auto 0')
      // Both inline edges are pinned, so the column is centered in either direction.
      expect(style.getPropertyValue('inset-inline')).toBe('0')
      expect(style.justifyItems).toBe('center')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('slides in from the inline edge, from the other side after a direction change', async () => {
    const wrapper = mount(ToastRegion, { props: { position: 'bottom-end', dir: 'ltr', limit: 5 } })
    const from = (): string => animate.mock.lastCall![0].transform[0]
    try {
      const region = wrapper.vm as unknown as ToastRegionExposed
      region.push('a')
      await nextTick()
      expect(animate).toHaveBeenCalledTimes(1)
      expect(animate).toHaveBeenLastCalledWith({ opacity: [0, 1], transform: ['translate(100%,0%)', 'none'] }, 200)
      expect(animate.mock.contexts[0]).toBe(wrapper.get('.rtl-toast').element)

      // The toast on screen moves with the region and is not animated again.
      await wrapper.setProps({ dir: 'rtl' })
      expect(wrapper.attributes('dir')).toBe('rtl')
      expect(animate).toHaveBeenCalledTimes(1)
      region.push('b')
      await nextTick()
      expect(animate).toHaveBeenLastCalledWith({ opacity: [0, 1], transform: ['translate(-100%,0%)', 'none'] }, 200)

      // A start position is on the right in RTL.
      await wrapper.setProps({ position: 'top-start' })
      region.push('c')
      await nextTick()
      expect(from()).toBe('translate(100%,0%)')

      // Centered toasts drop in from their block edge.
      await wrapper.setProps({ position: 'top-center' })
      region.push('d')
      await nextTick()
      expect(from()).toBe('translate(0%,-100%)')
      await wrapper.setProps({ position: 'bottom-center' })
      region.push('e')
      await nextTick()
      expect(from()).toBe('translate(0%,100%)')

      // A merged toast keeps its element, so it does not enter twice.
      region.push('e')
      await nextTick()
      expect(animate).toHaveBeenCalledTimes(5)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('does not slide under reduced motion', async () => {
    reduce = true
    const wrapper = mount(ToastRegion, { props: { position: 'top-start', dir: 'rtl' } })
    try {
      const region = wrapper.vm as unknown as ToastRegionExposed
      region.push('a')
      await nextTick()
      // The toast appears in place: no entrance animation at all.
      expect(animate).not.toHaveBeenCalled()
      expect(wrapper.findAll('.rtl-toast')).toHaveLength(1)

      // The preference is read when a toast enters, so turning it off later applies to the next one.
      reduce = false
      region.push('b')
      await nextTick()
      expect(animate).toHaveBeenCalledTimes(1)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders without the Web Animations API', async () => {
    Reflect.deleteProperty(HTMLElement.prototype, 'animate')
    vi.stubGlobal('matchMedia', undefined)
    const wrapper = mount(ToastRegion)
    try {
      ;(wrapper.vm as unknown as ToastRegionExposed).push('a')
      await nextTick()
      expect(wrapper.findAll('.rtl-toast')).toHaveLength(1)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('takes direction and the Arabic label from the direction context and reacts to a locale switch', async () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar-EG', syncDocument: false })
    const wrapper = mount(ToastRegion, { props: { position: 'bottom-end' }, global: { plugins: [rtl] } })
    try {
      const region = wrapper.vm as unknown as ToastRegionExposed
      region.push('تم')
      await nextTick()
      expect(wrapper.attributes()).toMatchObject({ dir: 'rtl', 'aria-label': 'الإشعارات' })
      expect(animate.mock.lastCall![0].transform[0]).toBe('translate(-100%,0%)')

      rtl.setLocale('en')
      await nextTick()
      expect(wrapper.attributes()).toMatchObject({ dir: 'ltr', 'aria-label': 'Notifications' })
      // Same logical insets in both directions; the browser moves the box.
      expect((wrapper.element as HTMLElement).style.getPropertyValue('inset-inline')).toBe('auto 0')
      region.push('Saved')
      await nextTick()
      expect(animate.mock.lastCall![0].transform[0]).toBe('translate(100%,0%)')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('follows an RtlProvider whose direction is toggled, and a swipe follows it too', async () => {
    const dir = ref<Direction>('ltr')
    const region = ref<ToastRegionExposed>()
    const wrapper = mount(defineComponent({
      setup: () => () => h(RtlProvider, { dir: dir.value }, () => h(ToastRegion, { ref: region, position: 'top-end' })),
    }), { attachTo: document.body })
    try {
      const id = region.value!.push({ text: 'a', sticky: true })
      await nextTick()
      const swipe = async (to: number): Promise<void> => {
        const item = wrapper.get(`[data-toast-id="${id}"]`)
        await item.trigger('pointerdown', { pointerId: 1, button: 0, clientX: 100 })
        await item.trigger('pointerup', { pointerId: 1, clientX: to })
      }
      expect(wrapper.get('.rtl-toast-region').attributes('dir')).toBe('ltr')

      dir.value = 'rtl'
      await nextTick()
      expect(wrapper.get('.rtl-toast-region').attributes('dir')).toBe('rtl')
      await swipe(200)
      expect(region.value!.toasts).toHaveLength(1)
      await swipe(0)
      expect(region.value!.toasts).toHaveLength(0)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('passes class and style through to the region and stops its timer on unmount', async () => {
    const wrapper = mount(ToastRegion, { attrs: { class: 'mine', style: 'z-index: 50', id: 'toasts' } })
    const region = wrapper.vm as unknown as ToastRegionExposed
    expect(wrapper.classes()).toEqual(['rtl-toast-region', 'mine'])
    expect(wrapper.attributes('id')).toBe('toasts')
    expect((wrapper.element as HTMLElement).style.zIndex).toBe('50')
    expect((wrapper.element as HTMLElement).style.position).toBe('fixed')

    region.push({ text: 'a', duration: 1000 })
    region.pauseAll()
    expect(vi.getTimerCount()).toBe(0)
    region.resumeAll()
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(wrapper.findAll('.rtl-toast')).toHaveLength(0)

    region.push('b')
    expect(vi.getTimerCount()).toBe(1)
    wrapper.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
