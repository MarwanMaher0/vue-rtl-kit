/**
 * Arabic-aware URL detection, safe IDN/percent display, spoof checks, and
 * segment-based linkification.
 */
import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import { LRI, PDI, stripBidiControls } from './bidi'

/** Category of a match returned by {@link findUrls}. */
export type UrlMatchKind = 'url' | 'www' | 'email'

/** One URL, `www.` link, or email match inside source text. */
export interface UrlMatch {
  /** UTF-16 start index in the input string. */
  start: number
  /** UTF-16 exclusive end index in the input string. */
  end: number
  /** Exact matched substring (`text.slice(start, end)`). */
  url: string
  /** Match category. */
  kind: UrlMatchKind
}

/** Options for {@link displayUrl}. */
export interface DisplayUrlOptions {
  /**
   * Decode punycode (`xn--`) host labels and safe percent-encoded UTF-8 paths.
   * Decoding is skipped for any component whose decoded value contains bidi
   * controls, control or format characters, or an encoded slash, percent sign
   * (`%25`), or space. Defaults to `true`.
   */
  decode?: boolean
  /**
   * Maximum visible length (in Unicode code points, excluding the `LRI`/`PDI`
   * wrapper) before truncating with `…`. Values below `1` (such as `0` or
   * negative numbers) are treated as no limit.
   */
  maxLength?: number
}

/** Protocols that {@link linkifyArabic} is permitted to emit in `href`. */
export type LinkifyProtocol = 'http' | 'https' | 'mailto'

/** Options for {@link linkifyArabic} and {@link useLinkify}. */
export interface LinkifyOptions {
  /**
   * Allowed `href` protocols. Defaults to `['http', 'https', 'mailto']`.
   * Any protocol outside that set (such as `javascript:` or `data:`) is always
   * ignored and never produces a link.
   */
  protocols?: readonly LinkifyProtocol[]
  /** Forwarded to {@link displayUrl} when formatting link text. Defaults to `true`. */
  decode?: boolean
  /** Forwarded to {@link displayUrl} to cap visible link text length. */
  maxLength?: number
}

/** Plain text segment returned by {@link linkifyArabic}. */
export interface LinkifyTextSegment {
  type: 'text'
  text: string
  href?: undefined
}

/** Link segment returned by {@link linkifyArabic}. */
export interface LinkifyLinkSegment {
  type: 'link'
  /** Display text wrapped in `LRI ... PDI` so it reads left to right inside RTL text. */
  text: string
  /** Safe `http:`, `https:`, or `mailto:` URL. */
  href: string
}

/** Discriminated segment returned by {@link linkifyArabic} and {@link useLinkify}. */
export type LinkifySegment = LinkifyTextSegment | LinkifyLinkSegment

const DEFAULT_PROTOCOLS: readonly LinkifyProtocol[] = ['http', 'https', 'mailto']

const BIDI_CTRL = /[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/
const BIDI_OVERRIDE = /[\u202A-\u202E]/
const CTRL_CHAR = /[\u200B-\u200D\u2060\uFEFF\u00AD]|\p{Cc}/u
const HOST_STOP = /[\s\u060C\u061B\u061E\u061F\u06D4]/
const QUOTE_DELIM = /["<>`\\\u00AB\u00BB\u2039\u203A\u201C\u201D\u201E\uFD3E\uFD3F\u2026]/
const ARABIC_LETTER = /(?=\p{Script=Arabic})[\p{L}\p{M}]/u
const LETTER_MARK = /[\p{L}\p{M}]/u
const EMAIL_CHAR = /[A-Za-z0-9._%+-]/
const ANCHOR_RE = /https?:\/\/|mailto:|www\.|@/gi
const BAD_SCHEME = /(?:^|[^a-z0-9+.-])(?:javascript|data|vbscript|file|blob):$/i
const MAX_INT = 0x7FFFFFFF

const isHostStop = (ch: string): boolean => HOST_STOP.test(ch) || CTRL_CHAR.test(ch)
const isPathStop = (ch: string): boolean => isHostStop(ch) || QUOTE_DELIM.test(ch)

function decodePunycode(s: string): string | null {
  const b = s.lastIndexOf('-')
  if (!s || b === 0 || /[^\x20-\x7E]/.test(s)) return null

  const out: number[] = []
  for (let j = 0; j < b; j++) out.push(s.charCodeAt(j))

  let p = b > 0 ? b + 1 : 0
  if (p >= s.length) return null

  let n = 128
  let i = 0
  let bias = 72
  let nonAscii = false

  while (p < s.length) {
    const oldi = i
    for (let w = 1, k = 36; ; k += 36) {
      if (p >= s.length) return null
      const c = s.charCodeAt(p++)
      const d = c > 47 && c < 58 ? c - 22 : c > 96 && c < 123 ? c - 97 : 36
      if (d > 35 || d > (MAX_INT - i) / w) return null
      i += d * w
      const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias
      if (d < t) break
      if (w > MAX_INT / (36 - t)) return null
      w *= 36 - t
    }

    const len = out.length + 1
    let d = oldi ? (i - oldi) >> 1 : ((i - oldi) / 700) | 0
    d += (d / len) | 0
    let k = 0
    while (d > 455) {
      d = (d / 35) | 0
      k += 36
    }
    bias = k + (((36 * d) / (d + 38)) | 0)

    const dn = (i / len) | 0
    if (dn > MAX_INT - n) return null
    n += dn
    if (n > 0x10FFFF || (n >= 0xD800 && n <= 0xDFFF)) return null
    if (n >= 128) nonAscii = true
    i %= len
    out.splice(i++, 0, n)
  }

  return nonAscii ? String.fromCodePoint(...out) : null
}

function decodeHost(host: string): string {
  if (!/xn--/i.test(host)) return host
  return host.split('.').map((label) => {
    if (!/^xn--/i.test(label)) return label
    const dec = decodePunycode(label.slice(4).toLowerCase())
    return !dec || BIDI_CTRL.test(dec) || CTRL_CHAR.test(dec) || /[\s/\\?#:.@]/.test(dec) ? label : dec
  }).join('.')
}

function isPoisonBidi(text: string, p: number): boolean {
  const ch = text[p]!
  while (p < text.length && BIDI_CTRL.test(text[p]!)) {
    if (BIDI_OVERRIDE.test(text[p]!)) return true
    p++
  }
  const next = text[p]
  if (!next || isPathStop(next)) return false
  return !(ch === PDI && /[.,;:!?)\]}'\u2018\u2019]/.test(next) && (!text[p + 1] || isPathStop(text[p + 1]!)))
}

function skipToken(text: string, p: number): number {
  while (p < text.length && !isHostStop(text[p]!)) p++
  return p
}

function isValidHost(host: string, minLabels: number, allowSpecial: boolean): boolean {
  const labels = host.split('.')
  if (allowSpecial && (host.toLowerCase() === 'localhost' || host[0] === '[' || (labels.length === 4 && labels.every(s => /^(?:0|[1-9]\d{0,2})$/.test(s) && +s <= 255)))) {
    return true
  }
  if (labels.length < minLabels || labels.some(l => !l || /^-|-$/.test(l) || (l.length > 63 && /^[\x20-\x7E]+$/.test(l)))) {
    return false
  }
  const tld = labels[labels.length - 1]!
  return [...tld].length > 1 && !/^\d+$/.test(tld)
}

/** Returns end index of host, or `-poisonEnd - 1` if an embedded bidi control poisons the token. */
function scanHost(text: string, start: number, allowIpv6: boolean): number {
  let p = start
  if (allowIpv6 && text[p] === '[') {
    const m = /^\[[0-9a-f:.]*:[0-9a-f:.]*\]/i.exec(text.slice(p, p + 48))
    if (m) return p + m[0].length
  }

  let dots = 0
  let labelLen = 0
  let hasLatin = false
  let hasArabic = false
  let labelLatin = false

  while (p < text.length) {
    const ch = text[p]!
    if (BIDI_CTRL.test(ch)) {
      if (isPoisonBidi(text, p)) return -skipToken(text, p) - 1
      break
    }
    if (ch === '.') {
      if (!labelLen) break
      const next = text[p + 1]
      if (next && dots >= 1 && hasLatin && !hasArabic && ARABIC_LETTER.test(next)) break
      dots++
      labelLen = 0
      labelLatin = false
      p++
      continue
    }
    if (isHostStop(ch)) break
    if (/[A-Za-z0-9-]/.test(ch)) {
      if (/[A-Za-z]/.test(ch)) labelLatin = hasLatin = true
    }
    else if (ARABIC_LETTER.test(ch)) {
      if (labelLatin || (hasLatin && !hasArabic && dots >= 2)) break
      hasArabic = true
    }
    else if (!LETTER_MARK.test(ch)) {
      break
    }
    labelLen++
    p++
  }

  return p > start && text[p - 1] === '.' ? p - 1 : p
}

function scanPath(text: string, p: number): number {
  while (p < text.length) {
    const ch = text[p]!
    if (BIDI_CTRL.test(ch)) return isPoisonBidi(text, p) ? -skipToken(text, p) - 1 : p
    if (isPathStop(ch)) break
    p++
  }
  return p
}

function trimTrailing(raw: string): string {
  let end = raw.length
  let bal: number[] | null = null
  while (end > 0) {
    const last = raw[end - 1]!
    if (/[.,;:!?'\u2018\u2019\u201A]/.test(last)) {
      end--
      continue
    }
    const ci = ')]}'.indexOf(last)
    if (ci !== -1) {
      if (!bal) {
        bal = [0, 0, 0]
        for (let i = 0; i < end; i++) {
          const k = '([{)]}'.indexOf(raw[i]!)
          if (k !== -1) bal[k % 3]! += k < 3 ? 1 : -1
        }
      }
      if (bal[ci]! < 0) {
        bal[ci]!++
        end--
        continue
      }
    }
    break
  }
  return raw.slice(0, end)
}

/**
 * Find `http://`, `https://`, `mailto:`, `www.`, and bare email matches inside
 * Arabic or mixed-direction text in linear time.
 */
export function findUrls(text: string): UrlMatch[] {
  if (!text || typeof text !== 'string') return []

  const results: UrlMatch[] = []
  let cursor = 0
  ANCHOR_RE.lastIndex = 0

  const jump = (pos: number): void => {
    cursor = pos
    ANCHOR_RE.lastIndex = pos
  }
  const skipTo = (pos: number): void => {
    if (pos > ANCHOR_RE.lastIndex) ANCHOR_RE.lastIndex = pos
  }
  const push = (start: number, end: number, kind: UrlMatchKind, minLen: number): void => {
    const url = trimTrailing(text.slice(start, end))
    if (url.length <= minLen) return
    results.push({ start, end: start + url.length, url, kind })
    jump(start + url.length)
  }
  const okStart = (idx: number, checkScheme: boolean): boolean => {
    if (idx === 0) return true
    const prev = text[idx - 1]!
    if (BIDI_OVERRIDE.test(prev) || /[A-Za-z0-9_/@.-]/.test(prev)) return false
    return !(checkScheme && prev === ':' && BAD_SCHEME.test(text.slice(Math.max(0, idx - 24), idx)))
  }

  let match: RegExpExecArray | null
  while ((match = ANCHOR_RE.exec(text)) !== null) {
    const idx = match.index
    if (idx < cursor) {
      ANCHOR_RE.lastIndex = cursor
      continue
    }

    const token = match[0]!
    const ch0 = token[0]!.toLowerCase()

    if (ch0 === 'h' || ch0 === 'w') {
      const isWww = ch0 === 'w'
      if (!okStart(idx, !isWww)) continue

      let hostStart = isWww ? idx : idx + token.length
      if (!isWww) {
        for (let p = hostStart; p < text.length; p++) {
          const ch = text[p]!
          if (ch === '@') {
            hostStart = p + 1
            break
          }
          if (/[/?#]/.test(ch) || isPathStop(ch) || BIDI_CTRL.test(ch)) break
        }
      }

      let end = scanHost(text, hostStart, !isWww)
      if (end < 0) {
        jump(-end - 1)
        continue
      }

      const host = text.slice(hostStart, end)
      if (!isValidHost(host, isWww ? 3 : 2, !isWww)) {
        skipTo(end)
        continue
      }

      if (text[end] === ':') {
        const pm = /^\d{1,5}/.exec(text.slice(end + 1, end + 7))
        if (pm && +pm[0] >= 1 && +pm[0] <= 65535) end += 1 + pm[0].length
      }
      if (end < text.length) {
        const next = text[end]!
        if (/[/?#]/.test(next)) {
          const pe = scanPath(text, end)
          if (pe < 0) {
            jump(-pe - 1)
            continue
          }
          end = pe
        }
        else if (BIDI_CTRL.test(next) && isPoisonBidi(text, end)) {
          jump(skipToken(text, end))
          continue
        }
      }

      push(idx, end, isWww ? 'www' : 'url', token.length)
      continue
    }

    // mailto: or bare email '@'
    const isMailto = ch0 === 'm'
    let start = idx
    let atIdx = idx

    if (isMailto) {
      if (!okStart(idx, true)) continue
      atIdx = idx + 7
      while (atIdx < text.length && EMAIL_CHAR.test(text[atIdx]!)) atIdx++
      if (atIdx < text.length && BIDI_CTRL.test(text[atIdx]!) && isPoisonBidi(text, atIdx)) {
        jump(skipToken(text, atIdx))
        continue
      }
      if (text[atIdx] !== '@') {
        skipTo(atIdx)
        continue
      }
    }
    else {
      while (start > cursor && EMAIL_CHAR.test(text[start - 1]!)) start--
      if (start > 0 && BIDI_CTRL.test(text[start - 1]!) && (BIDI_OVERRIDE.test(text[start - 1]!) || (start > 1 && EMAIL_CHAR.test(text[start - 2]!)))) {
        jump(skipToken(text, idx + 1))
        continue
      }
      while (start < idx && text[start] === '.') start++
    }

    const local = text.slice(isMailto ? idx + 7 : start, atIdx)
    if (!local || local.length > 64 || !/^[A-Za-z0-9_]/.test(local) || local[local.length - 1] === '.' || local.includes('..')) {
      continue
    }

    let end = scanHost(text, atIdx + 1, false)
    if (end < 0) {
      jump(-end - 1)
      continue
    }
    if (!isValidHost(text.slice(atIdx + 1, end), 2, false) || (!isMailto && text[end] === '@')) {
      skipTo(end)
      continue
    }

    if (isMailto && text[end] === '?') {
      const qe = scanPath(text, end)
      if (qe < 0) {
        jump(-qe - 1)
        continue
      }
      end = qe
    }

    push(start, end, isMailto ? 'url' : 'email', 0)
  }

  return results
}

function safeDecode(raw: string, queryMode: boolean): string {
  if (!raw.includes('%') || /%(?:2f|25)/i.test(raw) || (queryMode && /%(?:26|3d|23)/i.test(raw))) return raw
  try {
    const dec = decodeURIComponent(raw)
    return BIDI_CTRL.test(dec) || CTRL_CHAR.test(dec) || /\s/u.test(dec) ? raw : dec
  }
  catch {
    return raw
  }
}

function decodeUrlString(url: string): string {
  const m = /^([a-z][a-z0-9+.-]*:\/\/|mailto:)?([^/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$/i.exec(url)
  if (!m) return url
  const auth = m[2] || ''
  const at = auth.lastIndexOf('@')
  const hp = at === -1 ? auth : auth.slice(at + 1)
  const col = hp[0] === '[' ? -1 : hp.lastIndexOf(':')
  const host = col > 0 && /^\d+$/.test(hp.slice(col + 1))
    ? decodeHost(hp.slice(0, col)) + hp.slice(col)
    : decodeHost(hp)
  return (m[1] || '')
    + (at === -1 ? '' : auth.slice(0, at + 1))
    + host
    + (m[3] ? safeDecode(m[3], false) : '')
    + (m[4] ? `?${safeDecode(m[4].slice(1), true)}` : '')
    + (m[5] ? `#${safeDecode(m[5].slice(1), false)}` : '')
}

/**
 * Format a URL for display inside Arabic or RTL text.
 *
 * Strips all bidi control characters from the input, decodes RFC 3492 punycode
 * hosts and percent-encoded UTF-8 paths when `decode` is `true` (default) and
 * the decoded result contains no bidi controls, no control or format
 * characters, and no encoded slash, percent sign (`%25`), or space, and wraps
 * non-empty output in `LRI ... PDI` (`U+2066` ... `U+2069`). Values of
 * `maxLength` below `1` are treated as no limit.
 */
export function displayUrl(url: string, options: DisplayUrlOptions = {}): string {
  if (!url || typeof url !== 'string') return ''
  const clean = stripBidiControls(url)
  if (!clean) return ''
  let text = options.decode === false ? clean : decodeUrlString(clean)
  const maxLength = options.maxLength
  if (maxLength && Number.isFinite(maxLength) && maxLength >= 1) {
    const limit = Math.trunc(maxLength)
    const chars = [...text]
    if (chars.length > limit) {
      let cut = limit - 1
      while (cut > 0 && /\p{M}/u.test(chars[cut]!)) cut--
      text = cut > 0 ? `${chars.slice(0, cut).join('')}\u2026` : '\u2026'
    }
  }
  return `${LRI}${text}${PDI}`
}

const SCRIPTS: readonly [string, RegExp][] = [
  ['Latin', /\p{Script=Latin}/u],
  ['Arabic', /\p{Script=Arabic}/u],
  ['Cyrillic', /\p{Script=Cyrillic}/u],
  ['Greek', /\p{Script=Greek}/u],
  ['Hebrew', /\p{Script=Hebrew}/u],
  ['Han', /\p{Script=Han}/u],
  ['Hiragana', /\p{Script=Hiragana}/u],
  ['Katakana', /\p{Script=Katakana}/u],
  ['Hangul', /\p{Script=Hangul}/u],
  ['Devanagari', /\p{Script=Devanagari}/u],
  ['Armenian', /\p{Script=Armenian}/u],
  ['Georgian', /\p{Script=Georgian}/u],
  ['Cherokee', /\p{Script=Cherokee}/u],
  ['Thai', /\p{Script=Thai}/u],
  ['Syriac', /\p{Script=Syriac}/u],
]

/**
 * Detect whether a hostname mixes letters from multiple Unicode scripts
 * (for IDN homograph / spoof warnings). Punycode (`xn--`) labels are decoded
 * first so encoded lookalikes are flagged alongside Unicode hosts.
 */
export function isMixedScriptHost(host: string): boolean {
  if (!host || typeof host !== 'string') return false
  const cleaned = host.trim().replace(/:\d+$/, '').replace(/\.+$/, '')
  if (!cleaned) return false

  const scripts = new Set<string>()
  for (const ch of decodeHost(cleaned)) {
    if (!/\p{L}/u.test(ch)) continue
    scripts.add(SCRIPTS.find(([, re]) => re.test(ch))?.[0] ?? 'Other')
  }

  if (scripts.size <= 1) return false
  const list = [...scripts]
  if (list.every(s => s === 'Han' || s === 'Hiragana' || s === 'Katakana')) return false
  if (list.every(s => s === 'Han' || s === 'Hangul')) return false
  return true
}

/**
 * Split Arabic or mixed-direction text into structured `{ type: 'text' | 'link', text, href? }`
 * segments — never an HTML string.
 *
 * Only `http`, `https`, and `mailto` `href` values are ever produced;
 * `javascript:` and `data:` never become links. Each link's `text` is formatted
 * through {@link displayUrl}.
 */
export function linkifyArabic(text: string, options: LinkifyOptions = {}): LinkifySegment[] {
  if (!text || typeof text !== 'string') return []

  const allowed = (options.protocols || DEFAULT_PROTOCOLS)
    .map(p => String(p).toLowerCase())
    .filter(p => DEFAULT_PROTOCOLS.includes(p as LinkifyProtocol))

  const matches = allowed.length ? findUrls(text) : []
  if (!matches.length) return [{ type: 'text', text }]

  const segments: LinkifySegment[] = []
  let pos = 0
  for (const m of matches) {
    let href: string | null = null
    if (m.kind === 'url') {
      const colon = m.url.indexOf(':')
      const proto = m.url.slice(0, colon).toLowerCase()
      if (allowed.includes(proto)) href = `${proto}${m.url.slice(colon)}`
    }
    else if (m.kind === 'www') {
      href = allowed.includes('https') ? `https://${m.url}` : allowed.includes('http') ? `http://${m.url}` : null
    }
    else if (allowed.includes('mailto')) {
      href = `mailto:${m.url}`
    }

    if (!href) continue
    if (m.start > pos) segments.push({ type: 'text', text: text.slice(pos, m.start) })
    segments.push({ type: 'link', text: displayUrl(m.url, options), href })
    pos = m.end
  }

  if (pos < text.length) segments.push({ type: 'text', text: text.slice(pos) })
  return segments
}

/**
 * Reactive, SSR-safe Vue composable that turns a text ref (or getter/string)
 * into {@link LinkifySegment} entries via {@link linkifyArabic}.
 */
export function useLinkify(
  text: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<LinkifyOptions | undefined>,
): ComputedRef<LinkifySegment[]> {
  return computed(() => linkifyArabic(toValue(text) || '', toValue(options)))
}
