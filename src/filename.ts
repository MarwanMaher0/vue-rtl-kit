/**
 * Safe file names for uploads and downloads in right-to-left apps.
 *
 * The bugs this file exists for:
 *
 * - A RIGHT-TO-LEFT OVERRIDE (`U+202E`) inside `invoice_\u202Efdp.exe` makes it
 *   display as `invoice_exe.pdf`. Isolates, embeddings and marks can move the
 *   visible extension too, and so can a name that mixes Latin and Arabic runs
 *   without any control character: in an RTL list `pdf.تقرير.exe` is drawn as
 *   `exe.تقرير.pdf`.
 * - The usual `[^a-z0-9]` sanitizer turns every Arabic letter into `_`.
 * - `CON`, `NUL.txt` or `LPT1.tar.gz` cannot be saved on Windows, and neither
 *   can a name ending in a dot or a space.
 * - A 255-byte limit cut by UTF-16 code units, or by bytes without looking at
 *   the characters, splits an Arabic letter (two UTF-8 bytes) or separates a
 *   letter from its tashkeel.
 *
 * Everything except {@link useFileName} is pure: no Vue, no DOM, no network.
 */
import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import { hasRtlCharacters, isMixedDirection, isolate, stripBidiControls } from './bidi'

/** What {@link inspectFilename} reports about a file name. */
export interface FilenameInfo {
  /**
   * The name before the extension, exactly as given (control characters
   * included). Trailing dots and spaces are not part of it: Windows drops them
   * when it saves the file.
   */
  base: string
  /**
   * The real extension without its dot, exactly as given, or `''`. It follows
   * the last dot after the trailing dots and spaces are dropped; a dot with
   * only dots or spaces before it (`.env`) does not start an extension.
   */
  ext: string
  /**
   * The name contains a Unicode bidi control: an override (`U+202D`,
   * `U+202E`), an embedding (`U+202A`, `U+202B`, `U+202C`), an isolate
   * (`U+2066`–`U+2069`) or a mark (LRM `U+200E`, RLM `U+200F`, ALM `U+061C`).
   */
  hasBidiOverride: boolean
  /**
   * The name contains a C0 or C1 control character (`U+0000`–`U+001F`,
   * `U+007F`–`U+009F`) or an invisible format character that
   * {@link sanitizeFilename} removes (soft hyphen, zero-width space, word
   * joiner, byte order mark and similar). ZWNJ and ZWJ are allowed: Persian
   * words and emoji sequences need them.
   */
  hasControlChars: boolean
  /**
   * Windows refuses the name: the part before the first dot, without trailing
   * spaces, is a device name (`CON`, `PRN`, `AUX`, `NUL`, `COM0`–`COM9`,
   * `COM¹`–`COM³`, `LPT0`–`LPT9`, `LPT¹`–`LPT³`, `CONIN$`, `CONOUT$`) in any
   * letter case, with or without an extension.
   */
  reservedOnWindows: boolean
  /** Length of the name in UTF-8 bytes, the unit file system limits use. */
  byteLength: number
  /**
   * The extension a person sees could differ from {@link FilenameInfo.ext}:
   * the name has a bidi control, its base mixes left-to-right and
   * right-to-left letters, its extension has right-to-left letters while the
   * name also has left-to-right ones, or its extension mixes Latin letters
   * with letters of another script (a Cyrillic `р` in `рdf`).
   */
  spoofRisk: boolean
}

/** Options for {@link sanitizeFilename}. */
export interface SanitizeFilenameOptions {
  /**
   * Longest result in UTF-8 bytes. The base is shortened and the extension
   * kept; when not even one character of the base fits next to it, the
   * extension is dropped whole instead of cut. `Infinity` removes the limit; zero, a negative number, `NaN` and a
   * non-number fall back to the default. Defaults to `255`.
   */
  maxBytes?: number
  /**
   * Written in place of each run of path separators and characters a file
   * system forbids, and put in front of a reserved Windows device name. It is
   * sanitized itself; `''` removes those characters instead (a reserved name
   * then gets `_`). Defaults to `'_'`.
   */
  replacement?: string
  /**
   * `true` (default) keeps Arabic-script letters and digits. `false` writes
   * Arabic-Indic and Persian digits as `0`–`9` and replaces each run of other
   * Arabic-script characters with `replacement`, for legacy systems that
   * only store ASCII. Letters of other scripts are always kept.
   */
  keepArabic?: boolean
  /**
   * Used when nothing is left of the name, sanitized the same way. Defaults to
   * `'file'`.
   */
  fallback?: string
}

/** Anything a file input or a drop zone hands over: a `File`, a name, or nothing. */
export type FileNameSource = string | { readonly name: string } | null | undefined

/** What {@link useFileName} returns. */
export interface UseFileNameReturn {
  /** The name as given, `''` when there is no file. */
  name: ComputedRef<string>
  /** `sanitizeFilename(name, options)`, or `''` when there is no file. */
  safeName: ComputedRef<string>
  /** `displayFilename(name)`: safe to render in an RTL or LTR list. */
  display: ComputedRef<string>
  /** `true` when the shown extension could differ from the real one. */
  risk: ComputedRef<boolean>
  /** The full {@link inspectFilename} report. */
  info: ComputedRef<FilenameInfo>
}

/** Invisible format characters other than bidi controls, ZWNJ and ZWJ. */
const INVISIBLE = /[\u00AD\u180E\u200B\u2060-\u2064\u206A-\u206F\uFEFF\uFFF9-\uFFFB]/g

/** C0 and C1 controls, plus lone surrogates that no file system can store. */
const CONTROL = /[\p{Cc}\p{Cs}]/gu

/** Forbidden on Windows (`<>:"/\|?*`), macOS (`:` and `/`) and Linux (`/`). */
const ILLEGAL = /[<>:"/\\|?*]+/g

const RESERVED = /^(?:CON|PRN|AUX|NUL|COM[0-9¹²³]|LPT[0-9¹²³]|CONIN\$|CONOUT\$)$/i

/** A Latin letter next to a letter of another script. */
const LATIN = /\p{Script=Latin}/u
const NON_LATIN_LETTER = /(?=\p{L})\P{Script=Latin}/u

/** Arabic-script characters with their tashkeel, without the digits that `keepArabic: false` keeps as ASCII. */
const ARABIC = /[^\P{Script_Extensions=Arabic}\u0660-\u0669\u06F0-\u06F9]+/gu
const ARABIC_DIGIT = /[\u0660-\u0669\u06F0-\u06F9]/g

/**
 * One unit the byte limit never splits: a regional-indicator flag, or a code
 * point with its combining marks, emoji modifiers and tags, joined by ZWJ to
 * any following ones. A mark at the very start forms a unit of its own.
 */
const CLUSTER = /[\u{1F1E6}-\u{1F1FF}]{2}|\P{M}[\p{M}\p{Emoji_Modifier}\u{E0020}-\u{E007F}]*(?:\u200D\P{M}[\p{M}\p{Emoji_Modifier}\u{E0020}-\u{E007F}]*)*|\p{M}+/gu

/** Length of `text` in UTF-8 bytes. A lone surrogate counts as U+FFFD (3 bytes). */
function utf8Length(text: string): number {
  let bytes = 0
  for (const char of text) {
    const code = char.codePointAt(0)!
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4
  }
  return bytes
}

/** Drop trailing dots and spaces (and a ZWNJ or ZWJ left dangling by a cut). */
function trimEnd(text: string): string {
  return text.replace(/[. \u200C\u200D]+$/u, '')
}

/** Index of the dot that starts the extension, or `-1`. */
function extDot(name: string): number {
  const dot = name.lastIndexOf('.')
  return dot > 0 && /[^. ]/.test(name.slice(0, dot)) ? dot : -1
}

function split(name: string): [base: string, ext: string] {
  const trimmed = name.replace(/[. ]+$/, '')
  const dot = extDot(trimmed)
  return dot < 0 ? [trimmed, ''] : [trimmed.slice(0, dot), trimmed.slice(dot + 1)]
}

function isReserved(name: string): boolean {
  return RESERVED.test(name.split('.')[0]!.replace(/ +$/, ''))
}

/** Remove bidi controls, invisible format characters and controls; one space between words. */
function clean(name: unknown): string {
  return stripBidiControls(String(name ?? '').replace(INVISIBLE, ''))
    .replace(/\s+/gu, ' ')
    .replace(CONTROL, '')
    .normalize('NFC')
}

/** The longest run of whole clusters from the start of `text` that fits in `max` bytes. */
function cut(text: string, max: number): string {
  let out = ''
  let used = 0
  for (const cluster of text.match(CLUSTER) ?? []) {
    used += utf8Length(cluster)
    if (used > max) break
    out += cluster
  }
  return out
}

/** Fit `name` into `max` bytes, shortening the base and keeping the extension when it fits. */
function fit(name: string, max: number): string {
  if (utf8Length(name) <= max) return name
  const dot = extDot(name)
  if (dot < 0) return trimEnd(cut(name, max))
  const base = name.slice(0, dot)
  const ext = name.slice(dot)
  const short = trimEnd(cut(base, max - utf8Length(ext)))
  // No room for the extension: drop it whole rather than leave a cut-off one.
  return short ? short + ext : trimEnd(cut(base, max))
}

/**
 * Report what a file name really is before you trust it: its real base and
 * extension, bidi and control characters, whether Windows reserves it, its
 * UTF-8 length, and whether the extension a person sees could be a different
 * one.
 *
 * Never throws; a value that is not a string is converted with `String()`,
 * and `null` or `undefined` is the empty name.
 *
 * @example
 * inspectFilename('invoice_\u202Efdp.exe')
 * // { base: 'invoice_\u202Efdp', ext: 'exe', hasBidiOverride: true, spoofRisk: true, ... }
 */
export function inspectFilename(name: string): FilenameInfo {
  const raw = String(name ?? '')
  const [base, ext] = split(raw)
  const hasBidiOverride = stripBidiControls(raw) !== raw
  const plainBase = stripBidiControls(base)
  const plainExt = stripBidiControls(ext)
  return {
    base,
    ext,
    hasBidiOverride,
    hasControlChars: raw.replace(INVISIBLE, '').replace(CONTROL, '') !== raw,
    reservedOnWindows: isReserved(raw),
    byteLength: utf8Length(raw),
    spoofRisk: hasBidiOverride
      || isMixedDirection(plainBase)
      || (hasRtlCharacters(plainExt) && isMixedDirection(plainBase + plainExt))
      || (LATIN.test(plainExt) && NON_LATIN_LETTER.test(plainExt)),
  }
}

/**
 * Turn any name into one every common file system accepts, keeping its
 * Arabic and other letters.
 *
 * In order: bidi controls, C0/C1 controls and invisible format characters are
 * removed (ZWNJ and ZWJ stay), whitespace runs become one space, the text is
 * normalized to NFC, each run of `<>:"/\|?*` becomes `replacement` (with
 * `keepArabic: false` each run of Arabic-script characters too), leading
 * dots and spaces and trailing dots and spaces are trimmed, an empty result
 * becomes `fallback`, the name is cut to `maxBytes` UTF-8 bytes at a cluster
 * boundary (never inside a code point, never between a letter and its marks)
 * keeping the extension (or dropping it whole when nothing of the base would
 * fit next to it), and a reserved Windows device name gets
 * `replacement` in front (`CON.txt` becomes `_CON.txt`).
 *
 * Never throws and never returns `''`: when not even the first character
 * fits in `maxBytes`, the result is `_`.
 *
 * @example
 * sanitizeFilename('invoice_\u202Efdp.exe') // 'invoice_fdp.exe'
 * sanitizeFilename('تقرير: الربع الأول؟.pdf') // 'تقرير_ الربع الأول؟.pdf'
 * sanitizeFilename('CON.txt') // '_CON.txt'
 */
export function sanitizeFilename(name: string, options?: SanitizeFilenameOptions): string {
  const { maxBytes, replacement, keepArabic, fallback } = options ?? {}
  const max = typeof maxBytes === 'number' && maxBytes >= 1 ? Math.floor(maxBytes) : 255
  const rep = typeof replacement === 'string' ? clean(replacement).replace(ILLEGAL, '') : '_'

  const tidy = (value: unknown): string => {
    let text = clean(value).replace(ILLEGAL, rep)
    if (keepArabic === false) {
      text = text.replace(ARABIC_DIGIT, digit => String(digit.charCodeAt(0) & 0xF)).replace(ARABIC, rep)
    }
    return trimEnd(text.replace(/^[. \u200C\u200D]+/u, ''))
  }

  const named = tidy(name) || tidy(fallback ?? 'file') || 'file'
  let out = fit(named, max)
  for (const prefix of [rep, '_']) {
    if (!isReserved(out)) break
    out = fit(prefix + named, max)
  }
  return out || cut('_', max)
}

/**
 * The text to render for a file name so that the real extension is always
 * the last thing shown, in an RTL or an LTR list.
 *
 * Bidi controls, controls and invisible format characters are removed and
 * whitespace runs become one space, so no override survives. The base is
 * wrapped in an FSI ... PDI isolate, which keeps its Arabic or Latin text in
 * its own order without letting it pull the dot and the extension around,
 * and the whole name sits in an LRI ... PDI isolate so `.ext` is laid out
 * left to right after the base: on the right edge, also inside `dir="rtl"`.
 * A name without an extension is just the isolated base; an empty name is `''`.
 *
 * @example
 * displayFilename('invoice_\u202Efdp.exe')
 * // '\u2066\u2068invoice_fdp\u2069.exe\u2069' — shows 'invoice_fdp.exe'
 */
export function displayFilename(name: string): string {
  const [base, ext] = split(clean(name).trim())
  return ext ? isolate(`${isolate(base)}.${ext}`, 'ltr') : isolate(base)
}

function nameOf(source: FileNameSource): string {
  if (typeof source === 'string') return source
  const value = source && (source as { name?: unknown }).name
  return typeof value === 'string' ? value : ''
}

/**
 * File-name state for a file input or a drop zone: the safe name to upload or
 * save under, the text to render, and whether the name tries to disguise its
 * extension.
 *
 * `source` is a `File` (or anything with a `name`), a string, `null` or
 * `undefined`, as a value, ref or getter; `options` go to
 * {@link sanitizeFilename}. Holds only computed refs and never touches the
 * DOM or the `File` global, so it is safe during SSR and outside `setup()`.
 *
 * @example
 * const file = ref<File | null>(null)
 * const { safeName, display, risk } = useFileName(file)
 */
export function useFileName(
  source: MaybeRefOrGetter<FileNameSource>,
  options?: MaybeRefOrGetter<SanitizeFilenameOptions | undefined>,
): UseFileNameReturn {
  const name = computed(() => nameOf(toValue(source)))
  const info = computed(() => inspectFilename(name.value))
  return {
    name,
    safeName: computed(() => (name.value ? sanitizeFilename(name.value, toValue(options)) : '')),
    display: computed(() => displayFilename(name.value)),
    risk: computed(() => info.value.spoofRisk),
    info,
  }
}
