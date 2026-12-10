import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { PaginationNav } from '../../src'
import { attachHost, removeHosts } from './hosts'

describe('PaginationNav in real Chromium', () => {
  afterEach(removeHosts)

  it('uses a single tab stop and moves focus with visual arrow keys after a direction flip', async () => {
    const host = attachHost(document.createElement('section'))
    host.dir = 'ltr'
    const page = ref(5)
    const dir = ref<'ltr' | 'rtl'>('rtl')
    const changed: number[] = []
    const wrapper = mount(defineComponent({
      setup() {
        return () => h('div', [
          h('button', { type: 'button', id: 'before' }, 'Before'),
          h(PaginationNav, {
            page: page.value,
            pageCount: 20,
            locale: 'ar',
            dir: dir.value,
            'onUpdate:page': (value: number) => {
              changed.push(value)
              page.value = value
            },
          }),
          h('button', { type: 'button', id: 'after' }, 'After'),
        ])
      },
    }), { attachTo: host })

    const nav = wrapper.get('nav')
    const pageButton = (page: number): HTMLButtonElement => nav.get<HTMLButtonElement>(`button[data-page="${page}"]`).element
    const left = (page: number): number => pageButton(page).getBoundingClientRect().left
    const expectSelectedFocus = (page: number): void => {
      const button = pageButton(page)
      expect(document.activeElement).toBe(button)
      expect(button.isConnected).toBe(true)
      expect(button.getAttribute('aria-current')).toBe('page')
      expect(nav.findAll('[tabindex="0"]').map(stop => stop.element)).toEqual([button])
    }
    const press = async (keys: string): Promise<void> => {
      await userEvent.keyboard(keys)
      await nextTick()
      await nextTick()
    }

    try {
      expect(getComputedStyle(nav.element).direction).toBe('rtl')
      expect(left(4)).toBeGreaterThan(left(5))
      expect(left(5)).toBeGreaterThan(left(6))
      wrapper.get<HTMLButtonElement>('#before').element.focus()
      await userEvent.tab()
      expectSelectedFocus(5)
      expect(document.activeElement?.textContent).toBe('٥')
      await userEvent.tab()
      expect(document.activeElement).toBe(wrapper.get('#after').element)
      await userEvent.tab({ shift: true })
      expectSelectedFocus(5)

      await press('{ArrowLeft}')
      expectSelectedFocus(6)
      await press('{ArrowRight}')
      expectSelectedFocus(5)
      await press('{End}')
      expectSelectedFocus(20)
      await press('{ArrowLeft}')
      expectSelectedFocus(20)
      await press('{Home}')
      expectSelectedFocus(1)
      await press('{ArrowRight}')
      expectSelectedFocus(1)

      dir.value = 'ltr'
      await nextTick()
      expect(getComputedStyle(nav.element).direction).toBe('ltr')
      expect(left(1)).toBeLessThan(left(2))
      await press('{ArrowRight}')
      expectSelectedFocus(2)
      await press('{ArrowLeft}')
      expectSelectedFocus(1)
      expect(changed).toEqual([6, 5, 20, 1, 2, 1])

      page.value = 19
      await nextTick()
      await nextTick()
      expectSelectedFocus(19)
      const next = nav.get<HTMLButtonElement>('button[aria-label="الصفحة التالية"]').element
      await userEvent.click(next)
      await nextTick()
      await nextTick()
      expect(next.disabled).toBe(true)
      expectSelectedFocus(20)
      expect(changed).toEqual([6, 5, 20, 1, 2, 1, 20])
    }
    finally {
      wrapper.unmount()
    }
  })
})
