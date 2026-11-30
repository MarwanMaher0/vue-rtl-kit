import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, withDirectives } from 'vue'
import { createRovingFocus, useRovingFocus, vRoving } from '../../src'
import type { RovingChangeDetail } from '../../src'
import { attachHost, removeHosts } from './hosts'

describe('direction-aware roving focus in real Chromium', () => {
  afterEach(removeHosts)

  it('navigates a toolbar in RTL and LTR pages, flips at runtime, skips disabled/hidden items, and leaves inputs untouched', async () => {
    const page = attachHost(document.createElement('section'))
    page.dir = 'rtl'
    page.lang = 'ar'

    const events: RovingChangeDetail[] = []
    page.addEventListener('roving-change', e => events.push((e as CustomEvent<RovingChangeDetail>).detail))

    const wrapper = mount(defineComponent({
      setup() {
        const toolbar = ref<HTMLElement | null>(null)
        useRovingFocus(toolbar, { orientation: 'horizontal' })
        return () => h('div', { ref: toolbar, role: 'toolbar', 'aria-label': 'أدوات التنسيق' }, [
          h('button', { type: 'button', 'data-roving': '' }, 'غامق'),
          h('button', { type: 'button', 'data-roving': '', disabled: true }, 'معطّل'),
          h('button', { type: 'button', 'data-roving': '', style: 'display: none' }, 'مخفي'),
          h('button', { type: 'button', 'data-roving': '' }, 'مائل'),
          h('div', { 'data-roving': '' }, [
            h('input', { type: 'text', value: 'بحث' }),
          ]),
          h('button', { type: 'button', 'data-roving': '' }, 'تسطير'),
        ])
      },
    }), { attachTo: page })

    try {
      await nextTick()
      const buttons = wrapper.findAll('button').map(w => w.element)
      const bold = buttons[0]!
      const italic = buttons[3]!
      const underline = buttons[4]!
      const searchInput = wrapper.get('input').element

      // Focus first toolbar item and press ArrowLeft -> advances in RTL, skipping disabled and hidden items
      bold.focus()
      expect(document.activeElement).toBe(bold)
      await userEvent.keyboard('{ArrowLeft}')
      expect(document.activeElement).toBe(italic)
      expect(italic.getAttribute('tabindex')).toBe('0')
      expect(bold.getAttribute('tabindex')).toBe('-1')
      expect(events[events.length - 1]).toEqual({ index: 3, element: italic })

      // Press End -> jumps to last item; ArrowLeft loops to first in RTL
      await userEvent.keyboard('{End}')
      expect(document.activeElement).toBe(underline)
      await userEvent.keyboard('{ArrowLeft}')
      expect(document.activeElement).toBe(bold)

      // ArrowRight in RTL moves backward (wraps to last)
      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(underline)

      // Flip the page to LTR at runtime without remounting -> ArrowRight now advances (wraps to first)
      page.dir = 'ltr'
      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(bold)
      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(italic)
      await userEvent.keyboard('{Home}')
      expect(document.activeElement).toBe(bold)

      // Typing / arrowing inside an input nested in an item is never hijacked
      searchInput.focus()
      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(searchInput)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('navigates an ARIA tab list with v-roving, activates on focus, and moves focus to nearest neighbour on removal', async () => {
    const page = attachHost(document.createElement('section'))
    page.dir = 'rtl'
    page.lang = 'ar'

    const tabs = ref(['نظرة عامة', 'التفاصيل', 'المراجعات'])
    const selected = ref('نظرة عامة')

    const wrapper = mount(defineComponent({
      setup() {
        return () => withDirectives(
          h('div', { role: 'tablist', 'aria-label': 'أقسام المنتج' }, tabs.value.map(name =>
            h('button', {
              key: name,
              type: 'button',
              role: 'tab',
              'aria-selected': String(selected.value === name),
              onClick: () => { selected.value = name },
            }, name),
          )),
          [[vRoving, { activateOnFocus: true }]],
        )
      },
    }), { attachTo: page })

    try {
      await nextTick()
      const getTabs = () => wrapper.findAll('[role="tab"]').map(w => w.element as HTMLElement)
      getTabs()[0]!.focus()
      expect(document.activeElement).toBe(getTabs()[0])

      // RTL: ArrowLeft moves to tab 1 and activates it
      await userEvent.keyboard('{ArrowLeft}')
      expect(document.activeElement).toBe(getTabs()[1])
      expect(selected.value).toBe('التفاصيل')

      // Removing the focused tab moves focus to the nearest neighbour ('المراجعات')
      tabs.value = ['نظرة عامة', 'المراجعات']
      await nextTick()
      await expect.poll(() => document.activeElement).toBe(getTabs()[1])
      expect(document.activeElement?.textContent).toBe('المراجعات')

      // Switch page to LTR -> ArrowLeft now moves backward to 'نظرة عامة'
      page.dir = 'ltr'
      await userEvent.keyboard('{ArrowLeft}')
      expect(document.activeElement).toBe(getTabs()[0])
      expect(selected.value).toBe('نظرة عامة')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('leaves the group on Tab and preserves the last active tabindex="0" for re-entry', async () => {
    const host = attachHost(document.createElement('div'))
    host.dir = 'ltr'
    host.innerHTML = `
      <div id="bar" role="toolbar">
        <button type="button" data-roving>One</button>
        <button type="button" data-roving>Two</button>
      </div>
      <button id="after" type="button">After</button>
    `
    const bar = host.querySelector<HTMLElement>('#bar')!
    const after = host.querySelector<HTMLButtonElement>('#after')!
    const btns = [...bar.querySelectorAll('button')]
    const ctrl = createRovingFocus(bar)

    try {
      btns[0]!.focus()
      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(btns[1])

      await userEvent.keyboard('{Tab}')
      expect(document.activeElement).toBe(after)
      expect(btns[0]!.getAttribute('tabindex')).toBe('-1')
      expect(btns[1]!.getAttribute('tabindex')).toBe('0')
    }
    finally {
      ctrl.destroy()
    }
  })
})
