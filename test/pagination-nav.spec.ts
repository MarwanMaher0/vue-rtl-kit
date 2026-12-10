import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { PaginationNav } from '../src'

describe('PaginationNav', () => {
  it('renders a localized landmark, one selected page, and hidden noninteractive gaps', async () => {
    const wrapper = mount(PaginationNav, { props: { page: 5, pageCount: 10, locale: 'ar-MA' } })
    try {
      const nav = wrapper.get('nav')
      expect(nav.attributes()).toMatchObject({ 'aria-label': 'ترقيم الصفحات', dir: 'rtl', lang: 'ar' })
      const pages = nav.findAll('button[data-page]')
      expect(pages.map(page => page.attributes('data-page'))).toEqual(['1', '4', '5', '6', '10'])
      expect(pages.map(page => page.text())).toEqual(['١', '٤', '٥', '٦', '١٠'])
      expect(nav.findAll('button[aria-current="page"]')).toHaveLength(1)
      expect(nav.findAll('button[tabindex="0"]')).toHaveLength(1)
      const selected = nav.get('button[data-page="5"]')
      expect(selected.attributes()).toMatchObject({ 'aria-current': 'page', tabindex: '0' })
      expect(selected.attributes('aria-label')).toContain('الصفحة ٥')
      expect(pages.filter(page => page.attributes('data-page') !== '5')
        .map(page => page.attributes('tabindex'))).toEqual(['-1', '-1', '-1', '-1'])
      const gaps = nav.findAll('span[aria-hidden="true"]').filter(gap => gap.text() === '…')
      expect(gaps).toHaveLength(2)
      for (const gap of gaps) expect(gap.attributes('tabindex')).toBeUndefined()
      expect(nav.findAll('button').every(button => button.attributes('type') === 'button')).toBe(true)

      const prev = nav.get('button[aria-label="الصفحة السابقة"]')
      const next = nav.get('button[aria-label="الصفحة التالية"]')
      expect(prev.get('svg path').attributes('d')).toBe('M9 3 4 8l5 5')
      expect(prev.get('svg path').attributes('transform')).toBe('translate(16 0) scale(-1 1)')
      expect(next.get('svg path').attributes('transform')).toBeUndefined()

      await wrapper.setProps({ locale: 'ar-MA-u-nu-latn', dir: 'ltr' })
      expect(nav.attributes('dir')).toBe('ltr')
      expect(nav.get('button[data-page="5"]').text()).toBe('5')
      expect(prev.get('svg path').attributes('transform')).toBeUndefined()
      expect(next.get('svg path').attributes('transform')).toBe('translate(16 0) scale(-1 1)')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('uses controlled page updates and native disabled buttons at both ends and when empty', async () => {
    const wrapper = mount(PaginationNav, { props: { page: 1, pageCount: 10 } })
    try {
      const nav = wrapper.get('nav')
      const prev = nav.get<HTMLButtonElement>('button[aria-label="Previous page"]')
      const next = nav.get<HTMLButtonElement>('button[aria-label="Next page"]')
      expect(nav.attributes()).toMatchObject({ 'aria-label': 'Pagination', lang: 'en' })
      expect(prev.element.disabled).toBe(true)
      expect(next.element.disabled).toBe(false)
      prev.element.click()
      expect(wrapper.emitted('update:page')).toBeUndefined()

      await next.trigger('click')
      expect(wrapper.emitted('update:page')).toEqual([[2]])
      expect(nav.get('[aria-current="page"]').attributes('data-page')).toBe('1')
      await nav.get('button[data-page="4"]').trigger('click')
      expect(wrapper.emitted('update:page')).toEqual([[2], [4]])

      await wrapper.setProps({ page: 100 })
      expect(nav.get('[aria-current="page"]').attributes('data-page')).toBe('10')
      expect(prev.element.disabled).toBe(false)
      expect(next.element.disabled).toBe(true)
      next.element.click()
      await prev.trigger('click')
      expect(wrapper.emitted('update:page')).toEqual([[2], [4], [9]])

      await wrapper.setProps({ pageCount: 0 })
      expect(nav.findAll('[data-page]')).toHaveLength(0)
      expect(nav.find('[aria-current]').exists()).toBe(false)
      expect(prev.element.disabled).toBe(true)
      expect(next.element.disabled).toBe(true)
      expect(wrapper.emitted('update:page')).toEqual([[2], [4], [9]])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('starts on page one and keeps its own selection when page is omitted', async () => {
    const wrapper = mount(PaginationNav, { props: { pageCount: 4 } })
    try {
      const selected = () => wrapper.get('[aria-current="page"]').attributes('data-page')
      expect(selected()).toBe('1')
      await wrapper.get('button[aria-label="Next page"]').trigger('click')
      expect(selected()).toBe('2')
      await wrapper.get('button[data-page="4"]').trigger('click')
      expect(selected()).toBe('4')
      expect(wrapper.emitted('update:page')).toEqual([[2], [4]])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('passes localized slot props while keeping the native buttons and their behavior', async () => {
    const itemSlot = vi.fn(({ text }: { text: string }) => h('strong', text))
    const prevSlot = vi.fn(() => h('span', 'Back'))
    const nextSlot = vi.fn(() => h('span', 'Forward'))
    const wrapper = mount(PaginationNav, {
      props: { pageCount: 3, locale: 'ar', page: 1 },
      slots: { item: itemSlot, prev: prevSlot, next: nextSlot },
    })
    try {
      const selected = wrapper.get('button[data-page="1"]')
      const prev = wrapper.get<HTMLButtonElement>('button[aria-label="الصفحة السابقة"]')
      const next = wrapper.get<HTMLButtonElement>('button[aria-label="الصفحة التالية"]')
      expect(selected.get('strong').text()).toBe('١')
      expect(itemSlot).toHaveBeenCalledWith(expect.objectContaining({
        item: expect.objectContaining({ key: 'page-1' }),
        current: true,
        label: selected.attributes('aria-label'),
        text: '١',
      }))
      expect(prevSlot).toHaveBeenCalledWith({ label: 'الصفحة السابقة', disabled: true, dir: 'rtl' })
      expect(nextSlot).toHaveBeenCalledWith({ label: 'الصفحة التالية', disabled: false, dir: 'rtl' })
      expect(prev.element.disabled).toBe(true)
      expect(prev.text()).toBe('Back')
      expect(next.text()).toBe('Forward')
      expect(wrapper.find('svg').exists()).toBe(false)
      await next.trigger('click')
      expect(wrapper.emitted('update:page')).toEqual([[2]])
    }
    finally {
      wrapper.unmount()
    }
  })
})
