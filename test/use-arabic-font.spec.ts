import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { detectFontSupport, useArabicFont } from '../src'
import type { UseArabicFontReturn } from '../src'

const original = Object.getOwnPropertyDescriptor(document, 'fonts')
function fakeFonts(value: Partial<FontFaceSet> | undefined) {
  Object.defineProperty(document, 'fonts', { configurable: true, value })
}

afterEach(() => {
  vi.useRealTimers()
  if (original) Object.defineProperty(document, 'fonts', original)
  else Reflect.deleteProperty(document, 'fonts')
})

const family = 'My Arabic'
const files = [{ src: '/ar (1).woff2' }]
const face = {} as FontFace

describe('detectFontSupport', () => {
  it('prefers matching faces over check, quotes the family, and clears the timer', async () => {
    vi.useFakeTimers()
    const load = vi.fn().mockResolvedValueOnce([face]).mockResolvedValueOnce([]).mockRejectedValueOnce(new Error())
    const check = vi.fn(() => true)
    fakeFonts({ load, check })
    expect(await detectFontSupport('A"B')).toEqual({ loaded: true, via: 'fontfaces' })
    expect(load).toHaveBeenCalledWith('16px "A\\"B"', 'مرحبا بالعالم')
    expect(await detectFontSupport(family)).toEqual({ loaded: false, via: 'fontfaces' })
    expect(await detectFontSupport(family)).toEqual({ loaded: false, via: 'fontfaces' })
    expect(check).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('bounds a pending load by the timeout', async () => {
    vi.useFakeTimers()
    fakeFonts({ load: () => new Promise(() => {}) })
    const result = detectFontSupport(family, { timeout: 10 })
    await vi.advanceTimersByTimeAsync(10)
    expect(await result).toEqual({ loaded: false, via: 'fontfaces' })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('uses check on a partial implementation and tolerates missing or broken APIs', async () => {
    const check = vi.fn(() => true)
    fakeFonts({ check })
    expect(await detectFontSupport(family, { text: 'نص' })).toEqual({ loaded: true, via: 'check' })
    expect(check).toHaveBeenCalledWith('16px "My Arabic"', 'نص')
    fakeFonts({ check() { throw new Error() } })
    expect(await detectFontSupport(family)).toEqual({ loaded: false, via: 'check' })
    fakeFonts(undefined)
    expect(await detectFontSupport(family)).toEqual({ loaded: false, via: 'none' })
  })
})

describe('useArabicFont', () => {
  it('probes after mounting and returns head descriptors without inserting them', async () => {
    const load = vi.fn().mockResolvedValue([face])
    fakeFonts({ load })
    let font!: UseArabicFontReturn
    const wrapper = mount({
      setup() {
        font = useArabicFont({
          family, files: [...files, { src: '/ar.woff', weight: 400 }, { src: '/bold.ttf', weight: 700 }], preload: true,
          fallback: { family: 'Tahoma', sizeAdjust: 105, ascentOverride: 80, descentOverride: 20, lineGapOverride: 0 },
        })
        expect(load).not.toHaveBeenCalled()
        return () => String(font.ready.value)
      },
    })
    expect(wrapper.text()).toBe('false')
    expect(font.stack).toContain('"My Arabic", "My Arabic Fallback", "Segoe UI"')
    expect(font.css).toContain('font-family: "My Arabic Fallback";')
    expect(font.headTags).toEqual([
      { tag: 'style', innerHTML: font.css },
      { tag: 'link', rel: 'preload', as: 'font', href: '/ar (1).woff2', crossorigin: 'anonymous', type: 'font/woff2' },
      { tag: 'link', rel: 'preload', as: 'font', href: '/bold.ttf', crossorigin: 'anonymous', type: 'font/ttf' },
    ])
    expect(document.head.textContent).not.toContain(font.css)
    await flushPromises()
    expect(wrapper.text()).toBe('true')
    expect(load).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('omits preloads by default and ignores a late result after unmount', async () => {
    let finish!: (faces: FontFace[]) => void
    const load = vi.fn(() => new Promise<FontFace[]>((resolve) => { finish = resolve }))
    fakeFonts({ load })
    let font!: UseArabicFontReturn
    const wrapper = mount({
      setup() {
        font = useArabicFont({ family, files })
        return () => null
      },
    })
    await flushPromises()
    expect(load).toHaveBeenCalledOnce()
    wrapper.unmount()
    finish([face])
    await flushPromises()
    expect(font.ready.value).toBe(false)
    expect(font.head.link).toEqual([])
  })

  it('supports a standalone call and unrecognized file extensions', async () => {
    fakeFonts({ check: () => true })
    const font = useArabicFont({ family, files: [{ src: '/font' }, { src: '/x.otf', weight: 700 }, { src: '/x.otf', weight: 500 }], preload: true })
    await flushPromises()
    expect(font.ready.value).toBe(true)
    expect(font.head.link.map(link => link.type)).toEqual([undefined, 'font/otf'])
  })
})
