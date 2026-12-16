import { describe, expect, it } from 'vitest'
import { createApp, ref } from 'vue'
import { createRtl, stripBidiControls, useChartAxis } from '../src'

describe('useChartAxis', () => {
  it('reads the provided direction and locale reactively unless overridden', () => {
    const rtl = createRtl({ defaultLocale: 'en', locales: ['ar', 'en'] })
    const app = createApp({}).use(rtl)
    try {
      const options = { domain: [0, 100] as const, width: 300 }
      const axis = app.runWithContext(() => useChartAxis(options))
      const fixed = app.runWithContext(() => useChartAxis({ ...options, dir: 'ltr', locale: 'en' }))
      expect(axis.scale(0)).toBe(0)
      expect(stripBidiControls(axis.labels.value[1]!)).toBe('25')
      rtl.setLocale('ar')
      expect(axis.scale(0)).toBe(300)
      expect(axis.invert(0)).toBe(100)
      expect(stripBidiControls(axis.labels.value[1]!)).toBe('٢٥')
      expect(fixed.scale(0)).toBe(0)
      expect(stripBidiControls(fixed.labels.value[1]!)).toBe('25')
      rtl.setDirection('ltr')
      expect(axis.scale(0)).toBe(0)
    }
    finally {
      rtl.dispose()
    }
  })

  it('keeps destructured functions live and maps the outer ticks to the edges', () => {
    const domain = ref<[number, number]>([1, 9])
    const width = ref(200)
    const dir = ref<'ltr' | 'rtl'>('rtl')
    const locale = ref('ar')
    const { ticks, labels, scale, invert } = useChartAxis({ domain, width: () => width.value, dir, locale })
    expect(ticks.value).toEqual([0, 2, 4, 6, 8, 10])
    expect([scale(0), scale(10)]).toEqual([200, 0])
    domain.value = [4000, 0]
    width.value = 320
    dir.value = 'ltr'
    locale.value = 'en'
    expect(labels.value.map(stripBidiControls)).toEqual(['0', '1K', '2K', '3K', '4K'])
    expect([scale(0), scale(4000), invert(80)]).toEqual([0, 320, 1000])
    width.value = 0
    expect([scale(0), invert(0)]).toEqual([0, 0])
    width.value = 320
    domain.value = [-Number.MAX_VALUE, Number.MAX_VALUE]
    expect(scale(0)).toBe(160)
    expect(invert(160)).toBe(0)
  })

  it('has strictly increasing ticks and round-trips values over 10,000 seeded domains', () => {
    let seed = 20260101
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32
    const domain = ref<[number, number]>([0, 1])
    const dir = ref<'ltr' | 'rtl'>('ltr')
    const { ticks, scale, invert } = useChartAxis({ domain, width: 731, dir })
    for (let i = 0; i < 10_000; i++) {
      const magnitude = 10 ** (random() * 24 - 12)
      const a = (random() - 0.5) * magnitude
      const b = i % 100 === 0 ? a : (random() - 0.5) * magnitude
      domain.value = [a, b]
      dir.value = i % 2 ? 'rtl' : 'ltr'
      const values = ticks.value
      expect(values.length >= 2 && values.every((n, j) => Number.isFinite(n) && (!j || n > values[j - 1]!))).toBe(true)
      expect(values[0]! <= Math.min(a, b) && values[values.length - 1]! >= Math.max(a, b)).toBe(true)
      const value = a + random() * (b - a)
      expect(Math.abs(invert(scale(value)) - value)).toBeLessThan(magnitude * 1e-12)
    }
  })
})
