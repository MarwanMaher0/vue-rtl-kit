import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { ComboBox } from '../../src'
import { attachHost, removeHosts } from './hosts'

const names = ['أَحْمَد', 'أحمد خان', 'خالد', 'فَاطِمَة']

function typeQuery(input: HTMLInputElement, text: string): void {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('ComboBox in real Chromium', () => {
  afterEach(removeHosts)

  it('in dir=rtl ArrowLeft moves the caret while ArrowDown moves the active option', async () => {
    const host = attachHost(document.createElement('section'))
    host.dir = 'rtl'
    host.lang = 'ar'
    const wrapper = mount(ComboBox, {
      props: { items: names, dir: 'rtl', label: 'المستخدمون' },
      attachTo: host,
    })
    try {
      const input = wrapper.get('input').element as HTMLInputElement
      input.focus()
      expect(document.activeElement).toBe(input)
      expect(getComputedStyle(input).direction).toBe('rtl')

      typeQuery(input, 'احمد')
      await nextTick()
      const listbox = wrapper.get('[role="listbox"]').element as HTMLElement
      expect(getComputedStyle(listbox).direction).toBe('rtl')
      expect(wrapper.findAll('[role="option"]')).toHaveLength(2)

      // Typing already opened the popup; ArrowDown activates the first option.
      await userEvent.keyboard('{ArrowDown}')
      await nextTick()
      const activeId = (): string | undefined => input.getAttribute('aria-activedescendant') ?? undefined
      expect(activeId()).toMatch(/-option-0$/)

      // Put the caret inside the query, then press the horizontal arrows:
      // they move the caret (RTL reads right to left) and never the option.
      input.setSelectionRange(1, 1)
      await userEvent.keyboard('{ArrowLeft}')
      const afterLeft = input.selectionStart
      expect(afterLeft).not.toBe(1)
      expect(activeId()).toMatch(/-option-0$/)
      expect(document.activeElement).toBe(input)

      await userEvent.keyboard('{ArrowRight}')
      expect(input.selectionStart).toBe(1)
      expect(activeId()).toMatch(/-option-0$/)

      // ArrowDown still drives the list, with wrap-around.
      await userEvent.keyboard('{ArrowDown}')
      await nextTick()
      expect(activeId()).toMatch(/-option-1$/)
      await userEvent.keyboard('{ArrowDown}')
      await nextTick()
      expect(activeId()).toMatch(/-option-0$/)

      // Enter commits the active option and closes the popup.
      await userEvent.keyboard('{Enter}')
      await nextTick()
      expect(wrapper.emitted('update:modelValue')).toEqual([['أَحْمَد']])
      expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
      expect(input.value).toBe('أَحْمَد')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('Escape closes the popup and keeps the caret usable in RTL', async () => {
    const host = attachHost(document.createElement('section'))
    host.dir = 'rtl'
    const wrapper = mount(ComboBox, {
      props: { items: names, dir: 'rtl' },
      attachTo: host,
    })
    try {
      const input = wrapper.get('input').element as HTMLInputElement
      input.focus()
      typeQuery(input, 'خالد')
      await nextTick()
      expect(wrapper.find('[role="listbox"]').exists()).toBe(true)
      await userEvent.keyboard('{Escape}')
      await nextTick()
      expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
      expect(input.value).toBe('خالد')
      input.setSelectionRange(0, 0)
      await userEvent.keyboard('{ArrowLeft}')
      expect(input.selectionStart).not.toBe(0)
    }
    finally {
      wrapper.unmount()
    }
  })
})