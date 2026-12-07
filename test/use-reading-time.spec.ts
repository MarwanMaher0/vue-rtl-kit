import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createRtl, RtlProvider, useDirection, useReadingTime } from '../src'

describe('useReadingTime', () => {
  it('reacts to a ref source and a getter source', () => {
    const body = ref('مرحبا بالعالم')
    const { result, words, minutes, seconds, text } = useReadingTime(body)

    expect(words.value).toBe(2)
    expect(minutes.value).toBe(1)
    expect(seconds.value).toBe(1)
    expect(text.value).toBe('دقيقة واحدة للقراءة')
    expect(result.value).toEqual({
      words: 2,
      minutes: 1,
      seconds: 1,
      text: 'دقيقة واحدة للقراءة',
    })

    body.value = Array.from({ length: 540 }, () => 'مقال').join(' ')
    expect(words.value).toBe(540)
    expect(minutes.value).toBe(3)
    expect(seconds.value).toBe(180)
    expect(text.value).toBe('3 دقائق للقراءة')

    body.value = ''
    expect(words.value).toBe(0)
    expect(minutes.value).toBe(0)
    expect(seconds.value).toBe(0)
    expect(text.value).toBe('< 1 min read')

    const htmlMode = ref(false)
    const fromGetter = useReadingTime(
      () => `<p>${body.value}</p><code>ignored()</code>`,
      () => ({ html: htmlMode.value, locale: 'ar' }),
    )
    body.value = 'مرحبا بالعالم'
    expect(fromGetter.words.value).toBe(7)

    htmlMode.value = true
    expect(fromGetter.words.value).toBe(2)
    expect(fromGetter.text.value).toBe('دقيقة واحدة للقراءة')
  })

  it('inherits locale and numberingSystem from createRtl and RtlProvider and reacts to setLocale', async () => {
    const article = ref(Array.from({ length: 540 }, () => 'مقال').join(' '))
    const rtl = createRtl({ defaultLocale: 'ar', numberingSystem: { ar: 'arab' } })

    const Child = defineComponent({
      setup() {
        const { setLocale } = useDirection()
        const { words, minutes, text } = useReadingTime(article)
        return () => h('div', [
          h('span', { class: 'badge' }, text.value),
          h('span', { class: 'meta' }, `${words.value}:${minutes.value}`),
          h('button', { onClick: () => setLocale('en') }, 'EN'),
        ])
      },
    })

    const wrapper = mount(Child, { global: { plugins: [rtl] } })
    expect(wrapper.get('.badge').text()).toBe('٣ دقائق للقراءة')
    expect(wrapper.get('.meta').text()).toBe('540:3')

    await wrapper.get('button').trigger('click')
    await nextTick()
    expect(wrapper.get('.badge').text()).toBe('3 min read')
    wrapper.unmount()

    // Explicit locale option wins over RtlProvider scope locale
    const Scoped = defineComponent({
      setup() {
        const { text } = useReadingTime(article, { locale: 'en' })
        return () => h('span', text.value)
      },
    })
    const scopedWrapper = mount(defineComponent({
      setup: () => () => h(RtlProvider, { locale: 'ar-EG' }, () => h(Scoped)),
    }))
    expect(scopedWrapper.text()).toBe('3 min read')
    scopedWrapper.unmount()
  })
})
