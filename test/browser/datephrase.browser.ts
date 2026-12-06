import { afterEach, expect, it } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import { useArabicDatePhrase } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('updates the reminder preview from an RTL input in Chromium', async () => {
  const host = attachHost(document.createElement('div'))
  const app = createApp({
    setup() {
      const text = ref('')
      const { date, preview } = useArabicDatePhrase(text, {
        now: new Date('2024-03-06T12:00:00Z'), timeZone: 'Asia/Riyadh', locale: 'ar-SA-u-ca-gregory',
      })
      return () => h('form', [
        h('input', {
          'dir': 'rtl',
          'lang': 'ar',
          'aria-label': 'موعد التذكير',
          'value': text.value,
          'onInput': (event: Event) => { text.value = (event.target as HTMLInputElement).value },
        }),
        h('output', { 'data-date': date.value?.toISOString() }, preview.value),
      ])
    },
  })

  app.mount(host)
  try {
    const input = host.querySelector('input')!
    const output = host.querySelector('output')!
    expect(getComputedStyle(input).direction).toBe('rtl')
    expect(output.textContent).toBe('')
    input.value = 'باجر الساعة ۵:٣٠ العصر'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(output.dataset.date).toBe('2024-03-07T14:30:00.000Z')
    expect(output.textContent).toContain('٥:٣٠')

    input.value = 'بكرا الساعة ٩ و نص الصبح'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(output.dataset.date).toBe('2024-03-07T06:30:00.000Z')
    expect(output.textContent).toContain('٩:٣٠')

    input.value = 'بدون موعد'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(output.dataset.date).toBeUndefined()
    expect(output.textContent).toBe('')
  }
  finally {
    app.unmount()
  }
})
