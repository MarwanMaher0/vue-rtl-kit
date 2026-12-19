import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createRtl, TabList } from '../src'
import type { TabListItem, TabPanelSlotProps, TabSlotProps } from '../src'

const FORBIDDEN_PHYSICAL_STYLE = /\b(left|right|top|bottom|width|height|margin-left|margin-right|padding-left|padding-right|overflow-x|overflow-y|translatex)\s*:/i

describe('TabList', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders WAI-ARIA tablist, tabs, and panels with v-model and scoped slots', async () => {
    const active = ref(0)
    const items: TabListItem[] = [
      { key: 'overview', label: 'نظرة عامة', badge: '٣' },
      { key: 'billing', label: 'الفواتير', disabled: true },
      { key: 'team', label: 'الفريق', badge: '٨' },
    ]

    const wrapper = mount(defineComponent({
      setup() {
        return () => h(TabList, {
          modelValue: active.value,
          'onUpdate:modelValue': (v: number) => { active.value = v },
          items,
          dir: 'rtl',
          label: 'أقسام الحساب',
        }, {
          tab: ({ item, selected }: TabSlotProps) => h('span', { class: 'slot-tab' }, `${typeof item === 'string' ? item : item.label}${selected ? ' *' : ''}`),
          panel: ({ item, index }: TabPanelSlotProps) => h('p', { class: 'slot-panel' }, `Panel ${index}: ${typeof item === 'string' ? item : item.label}`),
        })
      },
    }), { attachTo: document.body })

    try {
      const tablist = wrapper.get('[role="tablist"]')
      expect(tablist.attributes('dir')).toBe('rtl')
      expect(tablist.attributes('aria-label')).toBe('أقسام الحساب')
      expect(tablist.attributes('aria-orientation')).toBe('horizontal')

      const tabs = wrapper.findAll('[role="tab"]')
      const panels = wrapper.findAll('[role="tabpanel"]')
      expect(tabs).toHaveLength(3)
      expect(panels).toHaveLength(3)

      expect(tabs[0]!.text()).toBe('نظرة عامة *')
      expect(tabs[0]!.attributes('aria-selected')).toBe('true')
      expect(tabs[0]!.attributes('aria-controls')).toBe(panels[0]!.attributes('id'))
      expect(panels[0]!.attributes('aria-labelledby')).toBe(tabs[0]!.attributes('id'))
      expect((panels[0]!.element as HTMLElement).hidden).toBe(false)
      expect((panels[2]!.element as HTMLElement).hidden).toBe(true)

      // Tab 1 is disabled via item.disabled
      expect(tabs[1]!.attributes('aria-disabled')).toBe('true')
      expect(tabs[1]!.attributes('disabled')).toBeDefined()

      // ArrowLeft in RTL skips disabled tab 1 -> selects tab 2
      ;(tabs[0]!.element as HTMLElement).focus()
      await tablist.trigger('keydown', { key: 'ArrowLeft' })
      expect(active.value).toBe(2)
      await nextTick()
      expect(tabs[2]!.attributes('aria-selected')).toBe('true')
      expect((panels[2]!.element as HTMLElement).hidden).toBe(false)
      expect((panels[0]!.element as HTMLElement).hidden).toBe(true)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('uses logical CSS properties only and disables indicator transition under prefers-reduced-motion', async () => {
    let matches = false
    const listeners = new Set<(e: MediaQueryListEvent) => void>()

    vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: (_type: string, cb: (e: MediaQueryListEvent) => void) => listeners.add(cb),
      removeEventListener: (_type: string, cb: (e: MediaQueryListEvent) => void) => listeners.delete(cb),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })))

    const wrapper = mount(TabList, {
      props: {
        items: ['الأول', 'الثاني'],
        dir: 'rtl',
      },
    })

    try {
      await nextTick()
      await nextTick()

      const indicator = wrapper.get('.rtl-tablist-indicator')
      const indicatorStyleAttr = indicator.attributes('style') ?? ''
      expect(indicatorStyleAttr).not.toMatch(FORBIDDEN_PHYSICAL_STYLE)
      expect(indicatorStyleAttr).toContain('inset-block-end')
      expect(indicatorStyleAttr).toContain('block-size')
      expect((indicator.element as HTMLElement).style.transition).toContain('inset-inline-start')

      for (const el of wrapper.findAll('[style]')) {
        expect(el.attributes('style') ?? '').not.toMatch(FORBIDDEN_PHYSICAL_STYLE)
      }

      // Toggle prefers-reduced-motion at runtime -> transition immediately becomes 'none'
      matches = true
      for (const listener of listeners) {
        listener({ matches: true } as MediaQueryListEvent)
      }
      await nextTick()
      expect((indicator.element as HTMLElement).style.transition).toBe('none')
    }
    finally {
      wrapper.unmount()
      expect(listeners.size).toBe(0)
    }
  })

  it('handles uncontrolled clicks, runtime dir flips, tab removal while selected, and vertical orientation', async () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'en' })
    const items = ref<string[]>(['Alpha', 'Beta', 'Gamma'])
    const orientation = ref<'horizontal' | 'vertical'>('horizontal')
    const emitted: number[] = []

    const wrapper = mount(defineComponent({
      setup() {
        return () => h(TabList, {
          items: items.value,
          orientation: orientation.value,
          'onUpdate:modelValue': (v: number) => emitted.push(v),
        })
      },
    }), {
      global: { plugins: [rtl] },
    })

    try {
      expect(wrapper.attributes('dir')).toBe('ltr')

      // Uncontrolled click selects tab 2
      await wrapper.findAll('[role="tab"]')[2]!.trigger('click')
      expect(emitted.at(-1)).toBe(2)
      expect(wrapper.findAll('[role="tab"]')[2]!.attributes('aria-selected')).toBe('true')

      // Flip context direction at runtime
      rtl.setLocale('ar')
      await nextTick()
      expect(wrapper.attributes('dir')).toBe('rtl')

      // Remove selected last tab -> clamps to index 1
      items.value = ['Alpha', 'Beta']
      await nextTick()
      expect(wrapper.findAll('[role="tab"]')[1]!.attributes('aria-selected')).toBe('true')
      expect(emitted.at(-1)).toBe(1)

      // Vertical orientation uses logical block indicator styles
      orientation.value = 'vertical'
      await nextTick()
      const indicatorStyle = wrapper.get('.rtl-tablist-indicator').attributes('style') ?? ''
      expect(indicatorStyle).toContain('inset-inline-start')
      expect(indicatorStyle).toContain('inline-size')
      expect(indicatorStyle).not.toMatch(FORBIDDEN_PHYSICAL_STYLE)

      // Empty items hides indicator
      items.value = []
      await nextTick()
      expect(wrapper.find('.rtl-tablist-indicator').exists()).toBe(false)
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('never interprets HTML strings (no v-html)', () => {
    const payload = '<img src=x onerror="window.__xss=1">'
    const wrapper = mount(TabList, {
      props: {
        items: [{ label: payload, content: payload }],
      },
    })
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.get('[role="tab"]').text()).toBe(payload)
    expect(wrapper.get('[role="tabpanel"]').text()).toBe(payload)
    wrapper.unmount()
  })
})
