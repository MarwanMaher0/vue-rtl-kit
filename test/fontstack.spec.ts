import { describe, expect, it } from 'vitest'
import { arabicFontFaceCss, arabicFontStack, fontFallbackMetrics } from '../src/fontstack'

const family = 'My Arabic'
const files = [{ src: '/fonts/Arabic (regular).woff2' }]
const metrics = { unitsPerEm: 1000, ascent: 800, descent: -200, lineGap: 50, xWidthAvg: 500 }
const local = { unitsPerEm: 2000, ascent: 1400, descent: 450, lineGap: 150, xWidthAvg: 800 }
const fallback = { family: 'Tahoma', ...fontFallbackMetrics(metrics, local) }

describe('arabicFontStack', () => {
  it('quotes the ordered system stack and ends with a bare generic', () => {
    expect(arabicFontStack(family)).toBe('"My Arabic", "Segoe UI", "Tahoma", "Noto Naskh Arabic", "Noto Sans Arabic", "Geeza Pro", "Droid Arabic Naskh", sans-serif')
    expect(arabicFontStack([' tahoma ', 'Tahoma'], { quoteNames: false, generic: 'serif' }))
      .toBe('tahoma, Segoe UI, Noto Naskh Arabic, Noto Sans Arabic, Geeza Pro, Droid Arabic Naskh, serif')
    expect(arabicFontStack('serif', { system: false, quoteNames: false, generic: 'serif' })).toBe('"serif", serif')
    expect(arabicFontStack('سطر', { system: false })).toBe('"سطر", sans-serif')
    expect(arabicFontStack('سطر', { system: false, quoteNames: false })).toBe('سطر, sans-serif')
  })

  it('keeps special names as single strings, even with quoteNames off', () => {
    expect(arabicFontStack(['InHerit', 'A,B', 'A"B\\', '42'], { system: false, quoteNames: false }))
      .toBe('"InHerit", "A,B", "A\\"B\\\\", "42", sans-serif')
    expect(() => arabicFontStack(family, { generic: 'serif; display: none' as 'serif' })).toThrow(TypeError)
  })
})

describe('fontFallbackMetrics', () => {
  it('compares em-normalized widths and compensates vertical metrics for the new scale', () => {
    expect(fontFallbackMetrics(metrics, local)).toEqual({
      sizeAdjust: 125, ascentOverride: 64, descentOverride: 16, lineGapOverride: 4,
    })
    expect(fontFallbackMetrics({ ...metrics, descent: 200, lineGap: 0 }, metrics)).toEqual({
      sizeAdjust: 100, ascentOverride: 80, descentOverride: 20, lineGapOverride: 0,
    })
  })

  it('rejects bad denominators and non-finite results', () => {
    expect(() => fontFallbackMetrics(metrics, { ...local, unitsPerEm: 0 })).toThrow(RangeError)
    expect(() => fontFallbackMetrics({ ...metrics, xWidthAvg: 0 }, local)).toThrow(RangeError)
    expect(() => fontFallbackMetrics({ ...metrics, ascent: NaN }, local)).toThrow(RangeError)
  })
})

describe('arabicFontFaceCss', () => {
  it('groups alternative sources by weight and style without duplicating a URL', () => {
    expect(arabicFontFaceCss({
      family,
      files: [
        ...files,
        { ...files[0]!, weight: 'normal' },
        { src: '/regular.woff?v=1', weight: 400 },
        { src: '/italic', style: 'italic', format: 'woff2' },
        { src: '/bold.ttf', weight: 'bold' },
      ],
    })).toMatchSnapshot()
  })

  it('adds Latin coverage and an adjusted local alias for a variable face', () => {
    expect(arabicFontFaceCss({
      family, files: [{ src: '/variable.otf', weight: '200 800' }], subset: 'arabic-latin', display: 'optional', fallback,
    })).toMatchSnapshot()
  })

  it('can omit the range and escapes quotes, slashes and HTML style terminators', () => {
    const css = arabicFontFaceCss({
      family: 'A"B</style>', files: [{ src: `/A'B"C\\ (1)` }], subset: 'none',
    })
    expect(css).not.toContain('<')
    expect(css).not.toContain('unicode-range')
    expect(css).toMatchSnapshot()
  })

  it.each(['', '  ', '{foo', 'foo}', 'a;b', '\nfoo', 'foo\r', 'a\fb', 'a\u2028b', 'a\u2029b'])('rejects %j before trimming or grouping', (bad) => {
    expect(() => arabicFontStack(bad)).toThrow(TypeError)
    expect(() => arabicFontFaceCss({ family: bad, files })).toThrow(TypeError)
    expect(() => arabicFontFaceCss({ family, files: [...files, { src: bad }] })).toThrow(TypeError)
    expect(() => arabicFontFaceCss({ family, files, fallback: { ...fallback, family: bad } })).toThrow(TypeError)
  })

  it('checks raw descriptors from untyped callers too', () => {
    expect(() => arabicFontFaceCss({ family, files, display: 'swap;}' as 'swap' })).toThrow(TypeError)
    expect(() => arabicFontFaceCss({ family, files: [{ src: 'x', weight: '400;}' as '400' }] })).toThrow(TypeError)
    expect(() => arabicFontFaceCss({ family, files, fallback: { ...fallback, sizeAdjust: Infinity } })).toThrow(TypeError)
  })
})
