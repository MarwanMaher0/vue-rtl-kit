// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders the live schedule on the server without starting a clock', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  vi.useFakeTimers({ now: new Date('2025-01-01T00:00:00Z') })
  const intervals = vi.spyOn(globalThis, 'setInterval')
  try {
    const { usePrayerTimes } = await import('../src/composables/usePrayerTimes')
    const html = await renderToString(createSSRApp({
      setup() {
        const { times, next, countdown } = usePrayerTimes({
          latitude: 24.7, longitude: 46.7, timeZone: 'Asia/Riyadh',
        })
        return () => h('p', `${Object.keys(times.value).length}:${next.value?.name}:${countdown.value}`)
      },
    }))
    // It is 03:00 in Riyadh: today's six-entry schedule and Fajr are available.
    expect(html).toMatch(/^<p>6:fajr:[1-9]\d*<\/p>$/)
    expect(intervals).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  }
  finally {
    vi.restoreAllMocks()
    vi.useRealTimers()
  }
})
