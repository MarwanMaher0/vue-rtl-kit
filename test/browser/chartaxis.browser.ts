import { mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { formatTick, stripBidiControls, useChartAxis } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('draws minus, digits and percent left to right inside RTL text', () => {
  const host = attachHost(document.createElement('div'))
  host.dir = 'rtl'
  for (const numberingSystem of ['arab', 'latn']) {
    const label = formatTick(-12, { unit: '%', numberingSystem })
    host.textContent = `النسبة ${label} اليوم`
    const left = (character: string) => {
      const range = document.createRange()
      const offset = host.textContent!.indexOf(character)
      range.setStart(host.firstChild!, offset)
      range.setEnd(host.firstChild!, offset + 1)
      return range.getBoundingClientRect().left
    }
    const positions = Array.from(stripBidiControls(label), left)
    expect(positions.every((x, i) => !i || x > positions[i - 1]!)).toBe(true)
  }
})

it('places the first SVG label at the right edge in RTL without reversing its digits', async () => {
  const host = attachHost(document.createElement('div'))
  const dir = ref<'rtl' | 'ltr'>('rtl')
  const chart = mount(defineComponent({
    setup() {
      const { ticks, labels, scale } = useChartAxis({ domain: [0, 6000], width: 480, dir, locale: 'ar' })
      return () => h('div', { dir: dir.value }, [
        h('svg', { width: 600, height: 60 }, ticks.value.map((tick, i) => h('text', {
          x: 60 + scale(tick), y: 30, 'text-anchor': 'middle',
        }, labels.value[i]))),
      ])
    },
  }), { attachTo: host })
  try {
    const svg = chart.get('svg').element
    expect(getComputedStyle(svg).direction).toBe('rtl')
    const labels = svg.querySelectorAll('text')
    const first = labels[0]!
    const last = labels[labels.length - 1]!
    // Glyph overhang can move the ink box slightly off the SVG anchor.
    const expectPosition = (text: Element, x: number) => {
      const rect = text.getBoundingClientRect()
      expect(rect.width).toBeGreaterThan(0)
      const center = rect.left + rect.width / 2 - svg.getBoundingClientRect().left
      expect(Math.abs(center - x)).toBeLessThan(2)
    }
    expect(stripBidiControls(first.textContent!)).toBe('٠')
    expect(stripBidiControls(last.textContent!)).toBe('٦ آلاف')
    expectPosition(first, 540)
    expectPosition(last, 60)
    dir.value = 'ltr'
    await nextTick()
    expectPosition(first, 60)
    expectPosition(last, 540)
  }
  finally {
    chart.unmount()
  }
})
