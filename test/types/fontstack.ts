import type { Ref } from 'vue'
import { arabicFontFaceCss, arabicFontStack, detectFontSupport, fontFallbackMetrics, useArabicFont } from 'vue-rtl-kit'
import type {
  ArabicFontFaceOptions, ArabicFontFile, ArabicFontStackOptions, DetectFontSupportOptions,
  FontFallbackMetrics, FontHeadTag, FontMetrics, FontPreload, FontSupportResult,
  UseArabicFontOptions, UseArabicFontReturn,
} from 'vue-rtl-kit'

const options: ArabicFontStackOptions = { generic: 'serif', system: true, quoteNames: false }
export const stack: string = arabicFontStack(['Cairo', 'Tahoma'], options)
const target: FontMetrics = { unitsPerEm: 1000, ascent: 850, descent: -150, lineGap: 0, xWidthAvg: 500 }
const metrics: FontFallbackMetrics = fontFallbackMetrics(target, { ...target, xWidthAvg: 480 })
const files: readonly ArabicFontFile[] = [{ src: '/ar.woff2', format: 'woff2', weight: '100 900', style: 'normal' }]
const face: ArabicFontFaceOptions = {
  family: 'Cairo', files, display: 'swap', subset: 'arabic-latin', fallback: { family: 'Tahoma', ...metrics },
}
export const css: string = arabicFontFaceCss(face)
const probe: DetectFontSupportOptions = { text: 'العربية', timeout: 200 }
export const result: Promise<FontSupportResult> = detectFontSupport(face.family, probe)
const config: UseArabicFontOptions = { ...face, preload: true }
export const font: UseArabicFontReturn = useArabicFont(config)
export const ready: Readonly<Ref<boolean>> = font.ready
export const tags: FontHeadTag[] = font.headTags
export const links: FontPreload[] = font.head.link
// @ts-expect-error No arbitrary CSS keywords.
arabicFontStack('X', { generic: 'X' })
// @ts-expect-error Subsets are explicit presets.
arabicFontFaceCss({ ...face, subset: 'latin' })
// @ts-expect-error File URL is required.
useArabicFont({ family: 'X', files: [{ weight: 400 }] })
// @ts-expect-error Readiness is controlled by the font probe.
font.ready.value = true
