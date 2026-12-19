import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { ComboBox, RtlProvider } from '../src'

const cities = ['أَحْمَد آباد', 'الإسكندرية', 'خالد سيتي', 'فَاطِمَة بور']

describe('ComboBox', () => {
  it('renders an accessible combobox and filters with Arabic folding', async () => {
    const wrapper = mount(ComboBox, {
      props: { items: cities, label: 'المدينة', placeholder: 'اكتب اسم المدينة', dir: 'rtl' },
      attachTo: document.body,
    })
    try {
      const input = wrapper.get('input')
      expect(input.attributes('role')).toBe('combobox')
      expect(input.attributes('aria-expanded')).toBe('false')
      expect(input.attributes('aria-autocomplete')).toBe('list')
      expect(input.attributes('aria-label')).toBe('المدينة')
      expect(input.attributes('placeholder')).toBe('اكتب اسم المدينة')
      expect(input.attributes('dir')).toBe('rtl')
      expect(wrapper.get('.rtl-combobox').attributes('dir')).toBe('rtl')
      expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
      // The live region exists while closed, empty.
      expect(wrapper.get('[role="status"]').text()).toBe('')

      await input.setValue('اسكندريه')
      const listbox = wrapper.get('[role="listbox"]')
      expect(listbox.attributes('id')).toBe(input.attributes('aria-controls'))
      expect(listbox.attributes('aria-label')).toBe('المدينة')
      const options = wrapper.findAll('[role="option"]')
      expect(options).toHaveLength(1)
      expect(options[0]!.text()).toBe('الإسكندرية')
      expect(wrapper.get('[role="status"]').text()).toBe('\u20681\u2069 result')
      expect(wrapper.html()).not.toContain('v-html')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('commits with Enter, emits v-model and select, and writes the label back', async () => {
    const wrapper = mount(ComboBox, {
      props: { items: cities, 'onUpdate:modelValue': (value: unknown) => wrapper.setProps({ modelValue: value }) },
      attachTo: document.body,
    })
    try {
      const input = wrapper.get('input')
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(input.attributes('aria-activedescendant')).toContain('-option-0')
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'Enter' })
      expect(wrapper.emitted('update:modelValue')).toEqual([['الإسكندرية']])
      expect(wrapper.emitted('select')).toEqual([['الإسكندرية', 1]])
      expect(wrapper.props('modelValue')).toBe('الإسكندرية')
      expect((input.element as HTMLInputElement).value).toBe('الإسكندرية')
      expect(wrapper.find('[role="listbox"]').exists()).toBe(false)

      // Reopening marks the selected option.
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.setValue('')
      const selected = wrapper.findAll('[role="option"]').find(o => o.attributes('aria-selected') === 'true')
      expect(selected?.text()).toBe('الإسكندرية')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('selects on click and keeps focus in the input', async () => {
    const wrapper = mount(ComboBox, {
      props: { items: cities },
      attachTo: document.body,
    })
    try {
      const input = wrapper.get('input')
      await input.trigger('keydown', { key: 'ArrowDown' })
      const option = wrapper.findAll('[role="option"]')[2]!
      const mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      option.element.dispatchEvent(mousedown)
      expect(mousedown.defaultPrevented).toBe(true)
      await option.trigger('click')
      expect(wrapper.emitted('update:modelValue')).toEqual([['خالد سيتي']])
      expect((input.element as HTMLInputElement).value).toBe('خالد سيتي')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders the option slot with item, label, active and selected state', async () => {
    const wrapper = mount(ComboBox, {
      props: {
        items: [{ label: 'أَحْمَد', code: 1 }, { label: 'خالد', code: 2 }],
        mode: 'prefix' as const,
        'onUpdate:modelValue': (value: unknown) => wrapper.setProps({ modelValue: value }),
      },
      slots: {
        option: ({ item, label, active, selected, index }) => `${(item as { code: number }).code}:${label}:${index}:${active}:${selected}`,
      },
      attachTo: document.body,
    })
    try {
      const input = wrapper.get('input')
      await input.setValue('احمد')
      expect(wrapper.get('[role="option"]').text()).toBe('1:أَحْمَد:0:false:false')
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(wrapper.get('[role="option"]').text()).toBe('1:أَحْمَد:0:true:false')
      await input.trigger('keydown', { key: 'Enter' })
      expect(wrapper.emitted('update:modelValue')![0]).toEqual([{ label: 'أَحْمَد', code: 1 }])
      await input.setValue('احمد')
      expect(wrapper.get('[role="option"]').text()).toBe('1:أَحْمَد:0:false:true')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('uses logical properties for the popup and follows the provider direction', async () => {
    const wrapper = mount({
      components: { RtlProvider, ComboBox },
      template: '<RtlProvider dir="rtl" locale="ar"><ComboBox :items="cities" /></RtlProvider>',
      setup: () => ({ cities }),
    }, { attachTo: document.body })
    try {
      const input = wrapper.get('input')
      expect(input.attributes('dir')).toBe('rtl')
      await input.trigger('keydown', { key: 'ArrowDown' })
      const listbox = wrapper.get('[role="listbox"]')
      const style = listbox.attributes('style') ?? ''
      expect(style).toContain('inset-inline-start')
      expect(style).not.toContain('left:')
      expect(style).not.toContain('right:')
      expect(wrapper.get('[role="status"]').text()).toBe('\u2068٤\u2069 نتائج')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('handles items changing while open and an empty result list', async () => {
    const items = ref([...cities])
    const wrapper = mount(ComboBox, {
      props: { items: items.value },
      attachTo: document.body,
    })
    try {
      const input = wrapper.get('input')
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'End' })
      expect(input.attributes('aria-activedescendant')).toContain('-option-3')
      await wrapper.setProps({ items: ['أَحْمَد آباد'] })
      await nextTick()
      expect(input.attributes('aria-activedescendant')).toBeUndefined()
      await input.setValue('لا يوجد')
      expect(wrapper.findAll('[role="option"]')).toHaveLength(0)
      expect(wrapper.get('[role="status"]').text()).toBe('No results')
      // Enter with nothing active never commits.
      await input.trigger('keydown', { key: 'Enter' })
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    }
    finally {
      wrapper.unmount()
    }
  })

  it('announces zero results in the live region', async () => {
    const wrapper = mount(ComboBox, { props: { items: cities, dir: 'rtl' }, attachTo: document.body })
    try {
      await wrapper.get('input').setValue('لا شيء مطابق')
      expect(wrapper.findAll('[role="option"]')).toHaveLength(0)
      expect(wrapper.get('[role="status"]').text()).toBe('No results')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('takes a locale prop for the announcement, ahead of the provider and outside one', async () => {
    const plain = mount(ComboBox, { props: { items: cities, locale: 'ar' }, attachTo: document.body })
    const provided = mount(RtlProvider, {
      props: { dir: 'rtl', locale: 'ar' },
      slots: { default: () => h(ComboBox, { items: cities, locale: 'en' }) },
      attachTo: document.body,
    })
    try {
      await plain.get('input').setValue('الإسكندرية')
      expect(plain.get('[role="status"]').text()).toBe('نتيجة واحدة')
      await plain.get('input').setValue('لا شيء مطابق')
      expect(plain.get('[role="status"]').text()).toBe('لا توجد نتائج')

      await provided.get('input').setValue('الإسكندرية')
      expect(provided.get('[role="status"]').text()).toBe('\u20681\u2069 result')
    }
    finally {
      plain.unmount()
      provided.unmount()
    }
  })
})