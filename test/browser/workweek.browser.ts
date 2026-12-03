import { afterEach, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createApp } from 'vue'
import { formatDate, getFirstDayOfWeek, useBusinessDays } from '../../src'
import type { WorkweekCountry } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('computes Chromium weekInfo first-day-of-week and updates RTL delivery dates reactively', async () => {
  expect(getFirstDayOfWeek('SA')).toBe(0)
  expect(getFirstDayOfWeek('AE')).toBe(1)
  expect(getFirstDayOfWeek('EG')).toBe(6)
  expect(getFirstDayOfWeek('MA')).toBe(1)

  const country = ref<WorkweekCountry>('SA')
  const host = attachHost(document.createElement('div'))

  const app = createApp(
    defineComponent({
      setup() {
        const { weekend, addBusinessDays } = useBusinessDays({
          country,
          holidays: [{ start: '2026-03-20', end: '2026-03-23' }],
          timeZone: 'Asia/Riyadh',
        })
        return () => {
          const eta = addBusinessDays('2026-03-19', 2)
          const formatted = formatDate(eta, {
            locale: 'ar-SA',
            numberingSystem: 'latn',
            timeZone: 'Asia/Riyadh',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            isolate: 'ltr',
          })
          return h('p', {
            'dir': 'rtl',
            'lang': 'ar',
            'data-weekend': weekend.value.join(','),
          }, `التسليم المتوقع: ${formatted}`)
        }
      },
    }),
  )

  app.mount(host)
  try {
    const p = host.querySelector('p')!
    expect(p.getAttribute('data-weekend')).toBe('5,6')
    expect(p.textContent).toContain('2026')
    expect(p.textContent).toContain('25')

    country.value = 'AE'
    await nextTick()
    expect(p.getAttribute('data-weekend')).toBe('6,0')
  }
  finally {
    app.unmount()
  }
})
