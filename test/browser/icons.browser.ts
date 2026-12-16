import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import type { Direction } from '../../src'
import { createRtl, iconMirrorClass, iconMirrorStyle, RtlIcon, RtlProvider, useDirection } from '../../src'
import '../../src/styles/logical.css'
import { attachHost, removeHosts } from './hosts'

const FLIP = 'matrix(-1, 0, 0, 1, 0, 0)'

/** A 24px icon whose only shape is a bar on its left edge, so a mirror is measurable. */
const bar = () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24 }, [h('rect', { x: 0, y: 0, width: 6, height: 24 })])

/** Which edge of the icon box the bar is drawn on. */
function barSide(icon: Element): 'left' | 'right' | 'neither' {
  const box = icon.getBoundingClientRect()
  const shape = icon.querySelector('rect')!.getBoundingClientRect()
  expect(box.width).toBeCloseTo(24, 0)
  expect(shape.width).toBeCloseTo(6, 0)
  if (Math.abs(shape.left - box.left) < 0.5) return 'left'
  if (Math.abs(shape.right - box.right) < 0.5) return 'right'
  return 'neither'
}

function mountIn(dir: Direction, render: () => unknown, plugin?: ReturnType<typeof createRtl>) {
  const host = attachHost(document.createElement('section'))
  host.dir = dir
  host.style.cssText = 'font: 16px/2 sans-serif; padding: 8px;'
  const app = createApp({ render })
  if (plugin) app.use(plugin)
  app.mount(host)
  return { host, app }
}

describe('RtlIcon in real Chromium', () => {
  afterEach(removeHosts)

  it('has a mirrored computed transform with dir=rtl and none with dir=ltr', () => {
    const { host, app } = mountIn('ltr', () => [
      h(RtlIcon, { name: 'arrow-left', dir: 'rtl', id: 'rtl' }, bar),
      h(RtlIcon, { name: 'arrow-left', dir: 'ltr', id: 'ltr' }, bar),
    ])
    try {
      const rtl = host.querySelector('#rtl')!
      const ltr = host.querySelector('#ltr')!
      expect(getComputedStyle(rtl).transform).toBe(FLIP)
      expect(getComputedStyle(ltr).transform).toBe('none')
      for (const icon of [rtl, ltr]) {
        expect(icon.tagName).toBe('SPAN')
        expect(icon.getAttribute('aria-hidden')).toBe('true')
        expect(getComputedStyle(icon).display).toBe('inline-flex')
        // The wrapper is exactly the size of the icon, so it mirrors about the icon's centre.
        expect(icon.getBoundingClientRect().height).toBeCloseTo(24, 0)
      }
      expect(barSide(rtl)).toBe('right')
      expect(barSide(ltr)).toBe('left')
    }
    finally {
      app.unmount()
    }
  })

  it('never mirrors clocks, media controls, logos, checkmarks or numbers', () => {
    const names = ['clock', 'play', 'pause', 'logo-github', 'check', 'number-1', 'music-note', 'volume', 'copyright', 'upright-text']
    const { host, app } = mountIn('rtl', () => names.map(name => h(RtlIcon, { name, dir: 'rtl', 'data-name': name }, bar)))
    try {
      for (const name of names) {
        const icon = host.querySelector(`[data-name="${name}"]`)!
        expect({ name, transform: getComputedStyle(icon).transform, side: barSide(icon) }).toEqual({ name, transform: 'none', side: 'left' })
      }
    }
    finally {
      app.unmount()
    }
  })

  it('follows the direction store, an LTR island and the mirror override on an RTL page', async () => {
    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar', syncDocument: false })
    const { host, app } = mountIn('rtl', () => [
      h(RtlIcon, { name: 'i-lucide-chevron-right', id: 'page' }, bar),
      h(RtlProvider, { dir: 'ltr', tag: 'span' }, () => h(RtlIcon, { name: 'i-lucide-chevron-right', id: 'island' }, bar)),
      h(RtlIcon, { name: 'i-lucide-chevron-right', mirror: false, id: 'off' }, bar),
      h(RtlIcon, { name: 'app-bike', mirror: true, id: 'on' }, bar),
    ], rtl)
    const transforms = () => Object.fromEntries(['page', 'island', 'off', 'on'].map(id => [id, getComputedStyle(host.querySelector(`#${id}`)!).transform]))
    try {
      expect(getComputedStyle(host).direction).toBe('rtl')
      expect(transforms()).toEqual({ page: FLIP, island: 'none', off: 'none', on: FLIP })
      expect(barSide(host.querySelector('#page')!)).toBe('right')
      expect(barSide(host.querySelector('#island')!)).toBe('left')

      rtl.setLocale('en')
      host.dir = 'ltr'
      await nextTick()
      expect(transforms()).toEqual({ page: 'none', island: 'none', off: 'none', on: 'none' })
      expect(barSide(host.querySelector('#page')!)).toBe('left')
    }
    finally {
      app.unmount()
      rtl.dispose()
    }
  })

  it('flips in place when the scope direction is toggled', async () => {
    const dir = ref<Direction>('ltr')
    let toggle!: () => Direction
    const Button = defineComponent({
      setup() {
        toggle = useDirection().toggleDirection
        return () => h('button', { type: 'button' }, [h(RtlIcon, { name: 'arrow_back', id: 'back' }, bar), ' Back'])
      },
    })
    const { host, app } = mountIn('ltr', () => h(RtlProvider, { dir: dir.value }, () => h(Button)))
    try {
      const icon = host.querySelector('#back')!
      const before = icon.getBoundingClientRect()
      expect(getComputedStyle(icon).transform).toBe('none')
      expect(toggle()).toBe('rtl')
      await nextTick()
      expect(host.querySelector('#back')).toBe(icon)
      expect(getComputedStyle(icon).transform).toBe(FLIP)
      expect(barSide(icon)).toBe('right')
      expect(icon.getBoundingClientRect().width).toBe(before.width)
      expect(icon.getBoundingClientRect().height).toBe(before.height)
    }
    finally {
      app.unmount()
    }
  })
})

describe('iconMirrorStyle and iconMirrorClass in real Chromium', () => {
  afterEach(removeHosts)

  it('mirrors an svg or an inline-block element with the style, but not an inline box', () => {
    const style = iconMirrorStyle('mdi:arrow-left', 'rtl')
    const { host, app } = mountIn('rtl', () => [
      h('svg', { id: 'svg', style, viewBox: '0 0 24 24', width: 24, height: 24 }, [h('rect', { x: 0, y: 0, width: 6, height: 24 })]),
      h('i', { id: 'block', style: [{ display: 'inline-block' }, style] }, bar()),
      h('i', { id: 'inline', style }, bar()),
      h('i', { id: 'ltr', style: [{ display: 'inline-block' }, iconMirrorStyle('mdi:arrow-left', 'ltr')] }, bar()),
    ])
    try {
      const side = (id: string) => barSide(host.querySelector(`#${id}`)!.closest('svg') ?? host.querySelector(`#${id} svg`)!)
      expect(getComputedStyle(host.querySelector('#svg')!).transform).toBe(FLIP)
      expect(side('svg')).toBe('right')
      expect(side('block')).toBe('right')
      expect(side('ltr')).toBe('left')
      // `transform` does not apply to a non-replaced inline box, which is why RtlIcon is inline-flex.
      expect(side('inline')).toBe('left')
    }
    finally {
      app.unmount()
    }
  })

  it('mirrors with the rtl-flip class where the element direction is RTL', () => {
    const cls = iconMirrorClass('chevron-right')
    expect(cls).toBe('rtl-flip')
    const { host, app } = mountIn('rtl', () => [
      h('svg', { id: 'rtl', class: cls, viewBox: '0 0 24 24', width: 24, height: 24 }, [h('rect', { x: 0, y: 0, width: 6, height: 24 })]),
      h('div', { dir: 'ltr' }, [
        h('svg', { id: 'ltr', class: cls, viewBox: '0 0 24 24', width: 24, height: 24 }, [h('rect', { x: 0, y: 0, width: 6, height: 24 })]),
      ]),
      h('svg', { id: 'neutral', class: iconMirrorClass('clock'), viewBox: '0 0 24 24', width: 24, height: 24 }, [h('rect', { x: 0, y: 0, width: 6, height: 24 })]),
    ])
    try {
      const icon = (id: string) => host.querySelector(`#${id}`)!
      expect(getComputedStyle(icon('rtl')).scale).toBe('-1 1')
      expect(getComputedStyle(icon('ltr')).scale).toBe('none')
      expect(getComputedStyle(icon('neutral')).scale).toBe('none')
      expect(barSide(icon('rtl'))).toBe('right')
      expect(barSide(icon('ltr'))).toBe('left')
      expect(barSide(icon('neutral'))).toBe('left')
    }
    finally {
      app.unmount()
    }
  })
})
