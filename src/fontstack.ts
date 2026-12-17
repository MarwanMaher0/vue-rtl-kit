const SYSTEM_ARABIC = /* @__PURE__ */ Object.freeze([
  'Segoe UI', 'Tahoma', 'Noto Naskh Arabic', 'Noto Sans Arabic', 'Geeza Pro', 'Droid Arabic Naskh',
])

const GENERICS = [
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif',
  'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong',
] as const

export interface ArabicFontStackOptions {
  generic?: typeof GENERICS[number]
  system?: boolean
  quoteNames?: boolean
}

function checked(value: string): string {
  if (typeof value !== 'string' || !value.trim() || /[{};\r\n\f\u2028\u2029]/.test(value)) {
    throw new TypeError('Empty or unsafe font name or source')
  }
  return value.trim()
}

// CSS string escapes, including '<' so a server-rendered style cannot end early.
function quoted(value: string): string {
  return `"${value.replace(/["'\\]/g, '\\$&').replace(/</g, '\\3c ')}"`
}

/** A family named e.g. "serif" is distinct from the final generic serif. */
export function arabicFontStack(
  primary: string | readonly string[],
  { generic = 'sans-serif', system = true, quoteNames = true }: ArabicFontStackOptions = {},
): string {
  if (!GENERICS.includes(generic)) throw new TypeError('Invalid generic font family')
  const names = typeof primary === 'string' ? [primary] : primary
  const stack = new Map<string, string>()
  for (const name of system ? [...names, ...SYSTEM_ARABIC] : names) {
    const family = checked(name)
    const key = family.toLowerCase()
    if (stack.has(key)) continue
    // Only emit a plain sequence of identifiers; punctuation and reserved
    // words must not change the meaning of the family list.
    const bare = !quoteNames && family.split(' ').every(part => /^-?[_\p{L}][-\w\p{L}\p{M}]*$/u.test(part))
      && !/^(inherit|initial|unset|revert|revert-layer|default)$/.test(key)
      && !GENERICS.some(keyword => keyword === key)
    stack.set(key, bare ? family : quoted(family))
  }
  return [...stack.values(), generic].join(', ')
}

export interface FontMetrics {
  unitsPerEm: number
  ascent: number
  descent: number
  lineGap: number
  xWidthAvg: number
}

/** Percentages, not fractions: 100 means 100%. */
export interface FontFallbackMetrics {
  sizeAdjust: number
  ascentOverride: number
  descentOverride: number
  lineGapOverride: number
}

export function fontFallbackMetrics(metrics: FontMetrics, fallbackMetrics: FontMetrics): FontFallbackMetrics {
  function width({ unitsPerEm, xWidthAvg }: FontMetrics) {
    if (!(unitsPerEm > 0 && xWidthAvg > 0)) throw new RangeError('Font units and widths must be positive')
    return xWidthAvg / unitsPerEm
  }
  function percent(ratio: number) {
    if (!Number.isFinite(ratio) || ratio < 0) throw new RangeError('Invalid font metrics')
    return Number((ratio * 100).toFixed(4))
  }
  const scale = width(metrics) / width(fallbackMetrics)
  // Overrides replace the local vertical metrics and are themselves scaled by size-adjust.
  const em = metrics.unitsPerEm * scale
  return {
    sizeAdjust: percent(scale),
    ascentOverride: percent(metrics.ascent / em),
    descentOverride: percent(Math.abs(metrics.descent) / em),
    lineGapOverride: percent(metrics.lineGap / em),
  }
}

export interface ArabicFontFile {
  src: string
  weight?: number | 'normal' | 'bold' | `${number}` | `${number} ${number}`
  style?: 'normal' | 'italic' | 'oblique'
  format?: 'woff2' | 'woff' | 'truetype' | 'opentype'
}

export interface ArabicFontFaceOptions {
  family: string
  files: readonly ArabicFontFile[]
  display?: 'auto' | 'block' | 'swap' | 'fallback' | 'optional'
  fallback?: FontFallbackMetrics & { family: string }
  subset?: 'arabic' | 'arabic-latin' | 'none'
}

const ARABIC_RANGE = 'U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F'

/** Internal shared naming convention for the adjusted local face. */
export function fallbackName(family: string): string {
  return `${family.trim()} Fallback`
}

export function fontFormat({ src, format }: ArabicFontFile): string | undefined {
  if (format) return checked(format)
  const ext = /\.(woff2?|ttf|otf)$/i.exec(src.split(/[?#]/, 1)[0]!)?.[1]?.toLowerCase()
  return ext === 'ttf' ? 'truetype' : ext === 'otf' ? 'opentype' : ext
}

function percentage(value: number): string {
  if (!Number.isFinite(value) || value < 0) throw new TypeError('Invalid font percentage')
  return `${value}%`
}

export function fontFaceDescriptors({ weight = 400, style = 'normal' }: ArabicFontFile): string {
  const value = weight === 'normal' ? '400' : weight === 'bold' ? '700' : String(weight)
  const weights = value.split(' ').map(Number)
  if (weights.length > 2 || !weights.every(n => n >= 1 && n <= 1000) || !/^(normal|italic|oblique)$/.test(style)) {
    throw new TypeError('Invalid font weight or style')
  }
  return `font-weight: ${weights.join(' ')};\n  font-style: ${style};`
}

/** Files for the same weight and style are alternative sources, in preference order. */
export function arabicFontFaceCss({
  family, files, display = 'swap', fallback, subset = 'arabic',
}: ArabicFontFaceOptions): string {
  const name = checked(family)
  if (!/^(auto|block|swap|fallback|optional)$/.test(display)) throw new TypeError('Invalid font display')
  const range = subset === 'none' ? '' : `\n  unicode-range: ${ARABIC_RANGE}${subset === 'arabic-latin' ? ', U+0000-00FF' : ''};`
  const faces = new Map<string, Set<string>>()
  for (const file of files) {
    const descriptors = fontFaceDescriptors(file)
    const src = quoted(checked(file.src))
    const format = fontFormat(file)
    const sources = faces.get(descriptors) ?? new Set<string>()
    sources.add(`url(${src})${format ? ` format(${quoted(format)})` : ''}`)
    faces.set(descriptors, sources)
  }
  const rules = Array.from(faces, ([descriptors, sources]) => `@font-face {
  font-family: ${quoted(name)};
  src: ${[...sources].join(', ')};
  ${descriptors}
  font-display: ${display};${range}
}`)
  if (fallback) {
    rules.push(`@font-face {
  font-family: ${quoted(fallbackName(name))};
  src: local(${quoted(checked(fallback.family))});
  size-adjust: ${percentage(fallback.sizeAdjust)};
  ascent-override: ${percentage(fallback.ascentOverride)};
  descent-override: ${percentage(fallback.descentOverride)};
  line-gap-override: ${percentage(fallback.lineGapOverride)};${range}
}`)
  }
  return rules.join('\n\n')
}

export interface DetectFontSupportOptions {
  text?: string
  timeout?: number
}

export interface FontSupportResult {
  loaded: boolean
  via: 'fontfaces' | 'check' | 'none'
}

/** Probe a declared face, not whether the browser can render some fallback. */
export async function detectFontSupport(
  family: string,
  { text = 'مرحبا بالعالم', timeout = 3000 }: DetectFontSupportOptions = {},
): Promise<FontSupportResult> {
  const fonts = typeof document === 'undefined' ? undefined : document.fonts
  const font = `16px ${quoted(checked(family))}`
  if (typeof fonts?.load === 'function') {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      // check() can report true even when no declared face matched the text.
      const loaded = await Promise.race([
        fonts.load(font, text).then(faces => faces.length > 0),
        new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), timeout) }),
      ])
      return { loaded, via: 'fontfaces' }
    }
    catch {
      return { loaded: false, via: 'fontfaces' }
    }
    finally {
      clearTimeout(timer)
    }
  }
  if (typeof fonts?.check === 'function') {
    try {
      return { loaded: fonts.check(font, text), via: 'check' }
    }
    catch {
      return { loaded: false, via: 'check' }
    }
  }
  return { loaded: false, via: 'none' }
}
