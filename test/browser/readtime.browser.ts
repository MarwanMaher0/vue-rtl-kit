import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { RtlProvider, useReadingTime } from '../../src'
import { attachHost, removeHosts } from './hosts'

describe('useReadingTime in real Chromium', () => {
  afterEach(removeHosts)

  it('updates an Arabic reading-time badge reactively inside an RTL article', async () => {
    const body = ref('<article><p>مرحبا بكم في المدونة</p><pre><code>const x = 1</code></pre></article>')
    const locale = ref('ar-EG')

    const Badge = defineComponent({
      setup() {
        const { words, minutes, text } = useReadingTime(body, { html: true })
        return () => h('aside', { 'class': 'reading-badge', 'data-words': words.value, 'data-minutes': minutes.value }, text.value)
      },
    })

    const wrapper = mount(defineComponent({
      setup: () => () => h(RtlProvider, { locale: locale.value }, () => h(Badge)),
    }), { attachTo: attachHost(document.createElement('div')) })

    try {
      const badge = wrapper.get('.reading-badge')
      expect(getComputedStyle(badge.element).direction).toBe('rtl')
      expect(badge.text()).toBe('دقيقة واحدة للقراءة')
      expect(badge.attributes('data-words')).toBe('4')

      body.value = `<p>${Array.from({ length: 540 }, () => 'وَبِالْكِتَابِ').join(' ')}</p>`
      await nextTick()
      expect(badge.text()).toBe('٣ دقائق للقراءة')
      expect(badge.attributes('data-words')).toBe('540')
      expect(badge.attributes('data-minutes')).toBe('3')

      locale.value = 'en'
      await nextTick()
      expect(getComputedStyle(badge.element).direction).toBe('ltr')
      expect(badge.text()).toBe('3 min read')
    }
    finally {
      wrapper.unmount()
    }
  })
})
