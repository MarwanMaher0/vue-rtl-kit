import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { createRtl, RtlProvider, useTabs } from '../src'
import type { Direction, TabActivation, TabOrientation } from '../src'

function mockRect(el: Element, rect: { left?: number, top?: number, width?: number, height?: number }): void {
  const left = rect.left ?? 0
  const top = rect.top ?? 0
  const width = rect.width ?? 0
  const height = rect.height ?? 0
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect)
}

describe('useTabs', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('syncs with modelValue, inherits dir from direction context, and reacts to runtime dir changes', async () => {
    const rtl = createRtl({ locales: { ar: 'rtl', en: 'ltr' }, defaultLocale: 'ar' })
    const activeTab = ref(0)

    const Comp = defineComponent({
      setup() {
        const tabs = useTabs({
          count: 3,
          modelValue: activeTab,
        })
        return () => h('div', [
          h('div', { role: 'tablist', onKeydown: tabs.onKeydown }, [
            h('button', { type: 'button', ...tabs.tabProps(0) }, 'الأول'),
            h('button', { type: 'button', ...tabs.tabProps(1) }, 'الثاني'),
            h('button', { type: 'button', ...tabs.tabProps(2) }, 'الثالث'),
            h('span', { class: 'indicator', style: tabs.indicatorStyle.value }),
          ]),
          h('div', tabs.panelProps(0), 'محتوى ١'),
          h('div', tabs.panelProps(1), 'محتوى ٢'),
          h('div', tabs.panelProps(2), 'محتوى ٣'),
        ])
      },
    })

    const wrapper = mount(Comp, {
      global: { plugins: [rtl] },
      attachTo: document.body,
    })

    try {
      const tablist = wrapper.get('[role="tablist"]')
      const buttons = wrapper.findAll('[role="tab"]')
      mockRect(tablist.element, { left: 100, width: 300 })
      mockRect(buttons[0]!.element, { left: 320, width: 80 })
      mockRect(buttons[1]!.element, { left: 220, width: 100 })
      mockRect(buttons[2]!.element, { left: 100, width: 120 })

      // ArrowLeft in RTL moves to index 1
      ;(buttons[0]!.element as HTMLElement).focus()
      await tablist.trigger('keydown', { key: 'ArrowLeft' })
      expect(activeTab.value).toBe(1)
      expect(buttons[1]!.attributes('aria-selected')).toBe('true')
      expect(buttons[1]!.attributes('tabindex')).toBe('0')
      expect(buttons[0]!.attributes('tabindex')).toBe('-1')

      await nextTick()
      const indicator = wrapper.get('.indicator').element as HTMLElement
      expect(indicator.style.insetInlineStart).toBe('80px')
      expect(indicator.style.inlineSize).toBe('100px')

      // Switch direction context at runtime to LTR -> ArrowRight now advances to index 2
      mockRect(buttons[0]!.element, { left: 100, width: 80 })
      mockRect(buttons[1]!.element, { left: 180, width: 100 })
      mockRect(buttons[2]!.element, { left: 280, width: 120 })
      rtl.setLocale('en')
      await nextTick()

      await tablist.trigger('keydown', { key: 'ArrowRight' })
      expect(activeTab.value).toBe(2)
      await nextTick()
      expect(indicator.style.insetInlineStart).toBe('180px')
      expect(indicator.style.inlineSize).toBe('120px')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('clamps active index and preserves focus when selected tabs are removed at runtime', async () => {
    const labels = ref(['One', 'Two', 'Three'])
    const selected = ref(2)

    const wrapper = mount(defineComponent({
      setup() {
        const { active, onKeydown, tabProps, panelProps } = useTabs({
          count: () => labels.value.length,
          modelValue: selected,
          dir: 'rtl',
        })
        return () => h('div', { 'data-active': active.value }, [
          h('div', { role: 'tablist', onKeydown }, labels.value.map((text, i) =>
            h('button', { key: text, type: 'button', ...tabProps(i) }, text),
          )),
          ...labels.value.map((text, i) => h('div', { key: text, ...panelProps(i) }, text)),
        ])
      },
    }), { attachTo: document.body })

    try {
      const initialButtons = wrapper.findAll('[role="tab"]')
      ;(initialButtons[2]!.element as HTMLElement).focus()
      expect(document.activeElement).toBe(initialButtons[2]!.element)

      // Remove currently selected & focused last tab ('Three')
      labels.value = ['One', 'Two']
      await nextTick()
      await nextTick()

      expect(selected.value).toBe(1)
      expect(wrapper.attributes('data-active')).toBe('1')
      const remaining = wrapper.findAll('[role="tab"]')
      expect(remaining).toHaveLength(2)
      expect(remaining[1]!.attributes('aria-selected')).toBe('true')
      expect(document.activeElement).toBe(remaining[1]!.element)

      // Remove all tabs -> active becomes -1
      labels.value = []
      await nextTick()
      expect(selected.value).toBe(-1)
      expect(wrapper.attributes('data-active')).toBe('-1')

      // Re-adding tabs restores valid index 0
      labels.value = ['Fresh']
      await nextTick()
      expect(selected.value).toBe(0)
      expect(wrapper.attributes('data-active')).toBe('0')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('updates indicatorStyle via ResizeObserver and disconnects on disposal', async () => {
    const callbacks: ResizeObserverCallback[] = []
    const observeSpy = vi.fn()
    const unobserveSpy = vi.fn()
    const disconnectSpy = vi.fn()

    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        callbacks.push(cb)
      }

      observe = observeSpy
      unobserve = unobserveSpy
      disconnect = disconnectSpy
    }

    vi.stubGlobal('ResizeObserver', FakeResizeObserver)

    try {
      const activeIndex = ref(0)
      let currentWidth = 90

      const wrapper = mount(defineComponent({
        setup() {
          const { listRef, tabProps, indicatorStyle } = useTabs({
            count: 2,
            modelValue: activeIndex,
            dir: () => 'rtl' as Direction,
          })
          return () => h('div', { ref: listRef, role: 'tablist' }, [
            h('button', { type: 'button', ...tabProps(0) }, 'أ'),
            h('button', { type: 'button', ...tabProps(1) }, 'ب'),
            h('span', { class: 'ind', style: indicatorStyle.value }),
          ])
        },
      }))

      const tablist = wrapper.get('[role="tablist"]').element
      const buttons = wrapper.findAll('[role="tab"]')
      mockRect(tablist, { left: 0, width: 300 })
      vi.spyOn(buttons[0]!.element, 'getBoundingClientRect').mockImplementation(() => ({
        left: 300 - currentWidth,
        top: 0,
        width: currentWidth,
        height: 36,
        right: 300,
        bottom: 36,
        x: 300 - currentWidth,
        y: 0,
        toJSON: () => ({}),
      } as DOMRect))
      mockRect(buttons[1]!.element, { left: 100, width: 110 })

      await nextTick()
      callbacks[0]?.([], {} as ResizeObserver)
      await nextTick()

      const ind = wrapper.get('.ind').element as HTMLElement
      expect(ind.style.insetInlineStart).toBe('0px')
      expect(ind.style.inlineSize).toBe('90px')
      expect(observeSpy).toHaveBeenCalled()

      // Simulate tab widening via font load -> ResizeObserver fires
      currentWidth = 125
      callbacks[0]?.([], {} as ResizeObserver)
      await nextTick()
      expect(ind.style.insetInlineStart).toBe('0px')
      expect(ind.style.inlineSize).toBe('125px')

      wrapper.unmount()
      expect(disconnectSpy).toHaveBeenCalledTimes(1)
    }
    finally {
      vi.unstubAllGlobals()
    }
  })

  it('supports manual activation, disabled tabs, vertical orientation, and RTL scrollIntoView', async () => {
    const orientation = ref<TabOrientation>('horizontal')
    const activation = ref<TabActivation>('manual')
    const dir = ref<Direction>('rtl')
    const disabled = ref<number[]>([1])
    let api!: ReturnType<typeof useTabs>

    const wrapper = mount(defineComponent({
      setup() {
        return () => h(RtlProvider, { dir: dir.value }, () => [
          h(defineComponent({
            setup() {
              api = useTabs({
                count: 4,
                dir: () => dir.value,
                orientation,
                activation,
                disabled,
              })
              return () => h('div', { ref: api.listRef, role: 'tablist', onKeydown: api.onKeydown }, [
                ...[0, 1, 2, 3].map(i => h('button', { key: i, type: 'button', ...api.tabProps(i) }, `Tab ${i}`)),
                h('span', { class: 'ind', style: api.indicatorStyle.value }),
              ])
            },
          })),
        ])
      },
    }), { attachTo: document.body })

    try {
      const tablist = wrapper.get('[role="tablist"]').element as HTMLElement
      const buttons = wrapper.findAll('[role="tab"]')
      mockRect(tablist, { left: 100, top: 50, width: 200, height: 120 })
      Object.defineProperty(tablist, 'scrollWidth', { configurable: true, get: () => 320 })
      Object.defineProperty(tablist, 'scrollHeight', { configurable: true, get: () => 160 })
      mockRect(buttons[0]!.element, { left: 220, top: 50, width: 80, height: 40 })
      mockRect(buttons[1]!.element, { left: 140, top: 90, width: 80, height: 40 })
      mockRect(buttons[2]!.element, { left: 60, top: 130, width: 80, height: 40 })
      mockRect(buttons[3]!.element, { left: -20, top: 170, width: 80, height: 40 })

      // Disabled tab 1 has disabled & aria-disabled, and clicking it does nothing
      expect(buttons[1]!.attributes('aria-disabled')).toBe('true')
      expect(buttons[1]!.attributes('disabled')).toBeDefined()
      await buttons[1]!.trigger('click')
      expect(api.active.value).toBe(0)

      // Manual activation: ArrowLeft in RTL skips disabled 1 -> focuses 2 without activating
      ;(buttons[0]!.element as HTMLElement).focus()
      await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'ArrowLeft' })
      expect(api.active.value).toBe(0)
      expect(document.activeElement).toBe(buttons[2]!.element)
      expect(buttons[2]!.attributes('tabindex')).toBe('0')

      // Pressing Enter activates focused tab 2
      await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'Enter' })
      expect(api.active.value).toBe(2)

      // RTL scrollIntoView sets negative scrollLeft clamped to maxScroll (320 - 200 = 120)
      tablist.scrollLeft = 0
      api.scrollIntoView(3)
      expect(tablist.scrollLeft).toBe(-120)

      // Ignores modifier keys and Tab key
      const prevent = vi.fn()
      api.onKeydown({ key: 'Tab', preventDefault: prevent })
      api.onKeydown({ key: 'ArrowLeft', ctrlKey: true, preventDefault: prevent })
      expect(prevent).not.toHaveBeenCalled()

      // Switch to vertical orientation -> indicator uses insetBlockStart & blockSize, vertical scrollIntoView clamps to maxTop (160 - 120 = 40)
      orientation.value = 'vertical'
      activation.value = 'auto'
      await nextTick()
      await nextTick()

      const ind = wrapper.get('.ind').element as HTMLElement
      expect(ind.style.insetBlockStart).toBe('80px')
      expect(ind.style.blockSize).toBe('40px')

      await wrapper.get('[role="tablist"]').trigger('keydown', { key: 'ArrowDown' })
      expect(api.active.value).toBe(3)
      expect(tablist.scrollTop).toBe(40)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('works inside a standalone effectScope and supports writable active assignment', () => {
    const scope = effectScope()
    const changes: number[] = []
    const tabs = scope.run(() => useTabs({
      count: 3,
      disabled: [0],
      id: 'custom',
      onChange: idx => changes.push(idx),
    }))!

    // Tab 0 is disabled, so initial active resolves to 1
    expect(tabs.active.value).toBe(1)
    expect(tabs.tabProps(1).id).toBe('custom-tab-1')
    expect(tabs.panelProps(1).id).toBe('custom-panel-1')

    tabs.active.value = 2
    expect(tabs.active.value).toBe(2)
    expect(changes).toContain(2)

    // Selecting disabled or out-of-bounds index is ignored
    tabs.select(0)
    tabs.select(99)
    expect(tabs.active.value).toBe(2)

    scope.stop()
  })

  it('covers scrollTo delegation and fallback, external focus preservation on removal, and disabled clamping fallbacks', async () => {
    const count = ref(4)
    const model = ref(3)
    const disabled = ref<number[]>([2])
    const onChange = vi.fn()

    const ChildTab = defineComponent({
      render() {
        return h('button', { type: 'button', role: 'tab' }, this.$slots.default?.())
      },
    })

    const wrapper = mount(defineComponent({
      setup() {
        const tabs = useTabs({
          count,
          modelValue: () => model.value,
          dir: 'ltr',
          disabled,
          onChange: (next) => {
            model.value = next
            onChange(next)
          },
        })
        return () => h('div', [
          h('button', { type: 'button', class: 'outside' }, 'Remove'),
          h('div', { role: 'tablist', onKeydown: tabs.onKeydown }, Array.from({ length: count.value }, (_, i) =>
            h(ChildTab, { key: i, ...tabs.tabProps(i) }, () => `Item ${i}`),
          )),
        ])
      },
    }), { attachTo: document.body })

    try {
      const outside = wrapper.get('.outside').element as HTMLElement
      outside.focus()
      expect(document.activeElement).toBe(outside)

      // Removing tab 3 while tab 2 is disabled clamps backward to tab 1, without stealing focus from outside button
      count.value = 3
      await nextTick()
      expect(model.value).toBe(1)
      expect(onChange).toHaveBeenCalledWith(1)
      expect(document.activeElement).toBe(outside)

      // Disabling all remaining tabs resolves active to -1
      disabled.value = [0, 1, 2]
      await nextTick()
      expect(model.value).toBe(-1)
    }
    finally {
      wrapper.unmount()
    }

    // Also test LTR horizontal and vertical scrollIntoView offsets
    const orient = ref<'horizontal' | 'vertical'>('horizontal')
    let api!: ReturnType<typeof useTabs>
    const scrollWrapper = mount(defineComponent({
      setup() {
        api = useTabs({ count: 2, dir: 'ltr', orientation: orient })
        return () => h('div', { ref: api.listRef, role: 'tablist' }, [
          h('button', { type: 'button', ...api.tabProps(0) }, 'A'),
          h('button', { type: 'button', ...api.tabProps(1) }, 'B'),
        ])
      },
    }))
    try {
      const list = scrollWrapper.get('[role="tablist"]').element as HTMLElement
      const btns = scrollWrapper.findAll('[role="tab"]')
      mockRect(list, { left: 0, top: 0, width: 100, height: 50 })
      Object.defineProperty(list, 'scrollWidth', { configurable: true, get: () => 160 })
      Object.defineProperty(list, 'scrollHeight', { configurable: true, get: () => 80 })
      mockRect(btns[0]!.element, { left: 0, top: 0, width: 80, height: 40 })
      mockRect(btns[1]!.element, { left: 80, top: 40, width: 80, height: 40 })

      api.scrollIntoView(1)
      expect(list.scrollLeft).toBe(60)

      orient.value = 'vertical'
      await nextTick()
      api.scrollIntoView(1)
      expect(list.scrollTop).toBe(24)
    }
    finally {
      scrollWrapper.unmount()
    }
  })
})
