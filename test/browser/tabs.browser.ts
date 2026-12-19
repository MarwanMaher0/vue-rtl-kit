import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { TabList } from '../../src'
import type { Direction, TabPanelSlotProps } from '../../src'
import { attachHost, removeHosts } from './hosts'

describe('TabList in real Chromium', () => {
  afterEach(removeHosts)

  it('positions the indicator under the active tab in dir="rtl", moves focus to the next tab on ArrowLeft, and adapts on runtime dir flip and resize', async () => {
    const host = attachHost(document.createElement('section'))
    host.style.cssText = 'width: 480px; font-family: sans-serif'

    const active = ref(0)
    const dir = ref<Direction>('rtl')
    const items = ref(['نظرة عامة', 'الفواتير والمدفوعات', 'إعدادات الفريق'])

    const wrapper = mount(defineComponent({
      setup() {
        return () => h(TabList, {
          modelValue: active.value,
          'onUpdate:modelValue': (v: number) => { active.value = v },
          items: items.value,
          dir: dir.value,
          label: 'أقسام الحساب',
        }, {
          panel: ({ item }: TabPanelSlotProps) => h('div', { style: 'padding-block: 8px' }, String(item)),
        })
      },
    }), { attachTo: host })

    try {
      await nextTick()
      const getTabs = () => wrapper.findAll('[role="tab"]').map(w => w.element as HTMLElement)
      const getIndicator = () => wrapper.get('.rtl-tablist-indicator').element as HTMLElement

      // In RTL flex layout, Tab 0 is visually on the right, Tab 1 in the middle, Tab 2 on the left
      const initialTabs = getTabs()
      expect(initialTabs[0]!.getBoundingClientRect().left).toBeGreaterThan(initialTabs[1]!.getBoundingClientRect().left)
      expect(initialTabs[1]!.getBoundingClientRect().left).toBeGreaterThan(initialTabs[2]!.getBoundingClientRect().left)

      // Indicator sits directly under active Tab 0
      await expect.poll(() => {
        const tabRect = getTabs()[0]!.getBoundingClientRect()
        const indRect = getIndicator().getBoundingClientRect()
        return Math.abs(indRect.left - tabRect.left) <= 1
          && Math.abs(indRect.width - tabRect.width) <= 1
          && Math.abs(indRect.bottom - tabRect.bottom) <= 1
      }).toBe(true)

      // Focus Tab 0 and press ArrowLeft -> moves focus to next tab (Tab 1) in RTL and moves indicator under Tab 1
      initialTabs[0]!.focus()
      expect(document.activeElement).toBe(initialTabs[0])

      await userEvent.keyboard('{ArrowLeft}')
      expect(document.activeElement).toBe(getTabs()[1])
      expect(active.value).toBe(1)
      expect(getTabs()[1]!.getAttribute('aria-selected')).toBe('true')

      await expect.poll(() => {
        const tabRect = getTabs()[1]!.getBoundingClientRect()
        const indRect = getIndicator().getBoundingClientRect()
        return Math.abs(indRect.left - tabRect.left) <= 1
          && Math.abs(indRect.width - tabRect.width) <= 1
      }).toBe(true)

      // Resize active tab's text -> ResizeObserver updates indicator width to match
      items.value = ['نظرة عامة', 'الفواتير والمدفوعات والاشتراكات السنوية', 'إعدادات الفريق']
      await expect.poll(() => {
        const tabRect = getTabs()[1]!.getBoundingClientRect()
        const indRect = getIndicator().getBoundingClientRect()
        return Math.abs(indRect.left - tabRect.left) <= 1
          && Math.abs(indRect.width - tabRect.width) <= 1
      }).toBe(true)

      // Flip direction at runtime to LTR -> indicator repositions and ArrowRight moves to next tab (Tab 2)
      dir.value = 'ltr'
      await nextTick()
      await expect.poll(() => {
        const tabRect = getTabs()[1]!.getBoundingClientRect()
        const indRect = getIndicator().getBoundingClientRect()
        return Math.abs(indRect.left - tabRect.left) <= 1
          && Math.abs(indRect.width - tabRect.width) <= 1
      }).toBe(true)

      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(getTabs()[2])
      expect(active.value).toBe(2)

      // Remove currently selected & focused last tab -> clamps to Tab 1, keeps focus and indicator under Tab 1
      items.value = ['نظرة عامة', 'الفواتير']
      await expect.poll(() => active.value).toBe(1)
      await expect.poll(() => document.activeElement).toBe(getTabs()[1])
      await expect.poll(() => {
        const tabRect = getTabs()[1]!.getBoundingClientRect()
        const indRect = getIndicator().getBoundingClientRect()
        return Math.abs(indRect.left - tabRect.left) <= 1
          && Math.abs(indRect.width - tabRect.width) <= 1
      }).toBe(true)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('scrolls overflowing RTL tabs into view with negative scrollLeft and keeps the indicator aligned', async () => {
    const host = attachHost(document.createElement('div'))
    host.style.cssText = 'width: 180px'

    const active = ref(0)
    const manyTabs = [
      'القسم الأول الطويل',
      'القسم الثاني الطويل',
      'القسم الثالث الطويل',
      'القسم الرابع الطويل',
    ]

    const wrapper = mount(defineComponent({
      setup() {
        return () => h(TabList, {
          modelValue: active.value,
          'onUpdate:modelValue': (v: number) => { active.value = v },
          items: manyTabs,
          dir: 'rtl',
          label: 'أقسام متعددة',
        })
      },
    }), { attachTo: host })

    try {
      await nextTick()
      const tablist = wrapper.get('[role="tablist"]').element as HTMLElement
      const tabs = wrapper.findAll('[role="tab"]').map(w => w.element as HTMLElement)
      const indicator = wrapper.get('.rtl-tablist-indicator').element as HTMLElement

      expect(tablist.scrollWidth).toBeGreaterThan(tablist.clientWidth)

      tabs[0]!.focus()
      await userEvent.keyboard('{End}')
      expect(active.value).toBe(3)
      expect(document.activeElement).toBe(tabs[3])
      expect(tablist.scrollLeft).toBeLessThan(0)

      await expect.poll(() => {
        const tabRect = tabs[3]!.getBoundingClientRect()
        const indRect = indicator.getBoundingClientRect()
        const listRect = tablist.getBoundingClientRect()
        return tabRect.left >= listRect.left - 1
          && tabRect.right <= listRect.right + 1
          && Math.abs(indRect.left - tabRect.left) <= 1
          && Math.abs(indRect.width - tabRect.width) <= 1
      }).toBe(true)
    }
    finally {
      wrapper.unmount()
    }
  })
})
