import type {} from '@vitest/browser/providers/playwright'
import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import type { SmsCounterSlotProps } from '../../src'
import { RtlProvider, SmsCounter } from '../../src'
import { attachHost, removeHosts } from './hosts'

describe('SmsCounter in real Chromium', () => {
  afterEach(removeHosts)

  it('updates the visible Arabic count while announcing only segment changes in an RTL textarea', async () => {
    const text = ref('ب'.repeat(69))
    const wrapper = mount(defineComponent({
      setup: () => () => h(RtlProvider, { locale: 'ar-EG' }, () => [
        h('textarea', {
          'aria-label': 'نص الرسالة',
          'dir': 'rtl',
          'value': text.value,
          'onInput': (event: Event) => { text.value = (event.target as HTMLTextAreaElement).value },
        }),
        h(SmsCounter, { text: text.value }),
      ]),
    }), { attachTo: attachHost(document.createElement('div')) })

    const mutations: MutationRecord[] = []
    const observer = new MutationObserver(records => mutations.push(...records))

    try {
      const field = wrapper.get('textarea').element
      const live = wrapper.get('[role="status"]')
      expect(getComputedStyle(field).direction).toBe('rtl')
      expect(wrapper.findAll('[role="status"]')).toHaveLength(1)
      expect(live.attributes('aria-live')).toBe('polite')
      expect(live.attributes('aria-atomic')).toBe('true')
      expect(live.attributes('aria-hidden')).not.toBe('true')
      expect(live.isVisible()).toBe(true) // Clipped, not hidden from assistive technology.
      const liveStyle = getComputedStyle(live.element)
      expect(liveStyle.clip !== 'auto' || liveStyle.clipPath !== 'none').toBe(true)
      expect(live.element.textContent).toBe('')
      observer.observe(live.element, { childList: true, characterData: true, subtree: true })

      const expectVisibleLabel = (label: string) => {
        const counter = wrapper.findAll('*').find(node =>
          !node.element.contains(live.element) && node.text() === label,
        )
        expect(counter?.isVisible()).toBe(true)
      }
      expectVisibleLabel('عدد أجزاء الرسالة: ١، الوحدات المتبقية: ١')

      await userEvent.click(field)
      field.setSelectionRange(field.value.length, field.value.length)
      await userEvent.keyboard('ب')
      await nextTick()
      expect(field.value).toBe('ب'.repeat(70))
      expectVisibleLabel('عدد أجزاء الرسالة: ١، الوحدات المتبقية: ٠')
      expect(live.element.textContent).toBe('')
      expect(mutations).toHaveLength(0)

      await userEvent.keyboard('ب')
      await nextTick()
      expect(field.value).toBe('ب'.repeat(71))
      expectVisibleLabel('عدد أجزاء الرسالة: ٢، الوحدات المتبقية: ٦٣')
      expect(live.element.textContent).toBe('عدد أجزاء الرسالة: ٢')
      expect(mutations.length).toBeGreaterThan(0)
      mutations.length = 0

      await userEvent.keyboard('ب')
      await nextTick()
      expectVisibleLabel('عدد أجزاء الرسالة: ٢، الوحدات المتبقية: ٦٢')
      expect(live.element.textContent).toBe('عدد أجزاء الرسالة: ٢')
      expect(mutations).toHaveLength(0)
      expect(wrapper.findAll('[role="status"]')).toHaveLength(1)
      expect(wrapper.get('[role="status"]').element).toBe(live.element)

      await userEvent.keyboard('{Backspace}{Backspace}')
      await nextTick()
      expect(field.value).toBe('ب'.repeat(70))
      expectVisibleLabel('عدد أجزاء الرسالة: ١، الوحدات المتبقية: ٠')
      expect(live.element.textContent).toBe('عدد أجزاء الرسالة: ١')
      expect(mutations.length).toBeGreaterThan(0)
    }
    finally {
      observer.disconnect()
      wrapper.unmount()
    }
  })

  it('replaces the fallback with the scoped slot, honors the locale prop, and reacts to the segment limit', async () => {
    const maxSegments = ref(2)
    const text = ref('ب'.repeat(71))
    const wrapper = mount(defineComponent({
      setup: () => () => h(RtlProvider, { locale: 'ar-EG' }, () => [
        h(SmsCounter, { text: text.value, locale: 'en', maxSegments: maxSegments.value }, {
          default: ({ info, overLimit, label }: SmsCounterSlotProps) => h('span', {
            'class': 'sms-summary',
            'data-segments': info.segments,
            'data-over-limit': String(overLimit),
          }, label),
        }),
      ]),
    }), { attachTo: attachHost(document.createElement('div')) })

    try {
      const summary = wrapper.get('.sms-summary')
      expect(wrapper.text()).toBe('2 SMS segments · 63 units left')
      expect(summary.text()).toBe('2 SMS segments · 63 units left')
      expect(summary.attributes('data-segments')).toBe('2')
      expect(summary.attributes('data-over-limit')).toBe('false')

      maxSegments.value = 1
      await nextTick()
      expect(summary.attributes('data-over-limit')).toBe('true')
      expect(wrapper.get('[role="status"]').element.textContent).toBe('')

      text.value = 'ب'.repeat(70)
      await nextTick()
      expect(summary.attributes('data-over-limit')).toBe('false')
      expect(wrapper.get('[role="status"]').element.textContent).toBe('1 SMS segment')
    }
    finally {
      wrapper.unmount()
    }
  })
})
