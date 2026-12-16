import { afterEach, expect, it } from 'vitest'
import { arabicFontFaceCss, arabicFontStack, detectFontSupport } from '../../src'
import { attachHost, removeHosts } from './hosts'

// Reuse the site's small, self-hosted Arabic subset (OFL), not an installed font.
const src = new URL('../../site/public/fonts/NotoNaskhArabic-Bold.woff2', import.meta.url).href
const text = 'مرحبا بالعالم'

afterEach(removeHosts)

it('loads an Arabic FontFace for an RTL paragraph', async () => {
  const family = 'RTL Kit Arabic Test'
  const face = new FontFace(family, `url("${src}")`)
  document.fonts.add(face)
  try {
    const p = attachHost(document.createElement('p'))
    p.lang = 'ar'
    p.dir = 'rtl'
    p.textContent = text
    p.style.fontFamily = arabicFontStack(family)
    await face.load()
    expect(face.status).toBe('loaded')
    const style = getComputedStyle(p)
    expect(style.direction).toBe('rtl')
    expect(style.fontFamily.startsWith(`"${family}"`)).toBe(true)
    expect(document.fonts.check(`${style.fontSize} "${family}"`, p.textContent)).toBe(true)
    expect(await document.fonts.load(`${style.fontSize} "${family}"`, text)).toContain(face)
    expect(await detectFontSupport(family)).toEqual({ loaded: true, via: 'fontfaces' })
  }
  finally {
    document.fonts.delete(face)
  }
})

it('uses the generated unicode-range for matching, not a false positive from check()', async () => {
  const family = 'RTL Kit Subset'
  const style = document.createElement('style')
  style.textContent = arabicFontFaceCss({ family, files: [{ src }] })
  document.head.appendChild(style)
  try {
    expect(await detectFontSupport(family, { text: 'Latin' })).toEqual({ loaded: false, via: 'fontfaces' })
    expect(await detectFontSupport(family, { text })).toEqual({ loaded: true, via: 'fontfaces' })
  }
  finally {
    style.remove()
  }
})
