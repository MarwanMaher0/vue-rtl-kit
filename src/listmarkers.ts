import { isolate } from './bidi'
import { alphabetLetters } from './alphaindex'

/**
 * Arabic list markers: abjad numerals, hijai letters and the punctuation
 * that follows them.
 *
 * Browsers have `list-style-type: arabic-indic` and nothing else that an
 * Arabic document needs. Abjad numerals (حساب الجُمَّل) and the hijai letter
 * sequence have no built-in counter style, and a hand-rolled marker is easy
 * to get subtly wrong in RTL: the hyphen or bracket drifts to the wrong side
 * of the number, a digit marker glued to a list item that starts with a
 * number (`2024-1`), or the punctuation takes the direction of the list
 * item's text instead of the marker's own.
 *
 * Every string here is in logical order, number first and punctuation
 * after it, and is wrapped in a directional isolate so the browser keeps
 * it that way: in RTL display the number is at the right, the punctuation
 * at its left, next to the text.
 */

/** Smallest and largest values the abjad numerals can write. */
export const ABJAD_MIN = 1
export const ABJAD_MAX = 1999

/** The 28 abjad numerals in decreasing value order, from 1 to 1000. */
const ABJAD_LETTERS = 'ابجدهوزحطيكلمنسعفصقرشتثخذضظغ'

function abjadValue(index: number): number {
  return index < 10 ? index + 1 : index < 18 ? (index - 8) * 10 : index < 27 ? (index - 17) * 100 : 1000
}

const ABJAD_VALUES = [...ABJAD_LETTERS].map((_, index) => abjadValue(index))
/** CSS `additive-symbols` tuples, which must be in descending order. */
const ABJAD_TUPLES = ABJAD_VALUES.map((numeral, index) => `${numeral} "${ABJAD_LETTERS[index]}"`).reverse().join(', ')

export interface ToAbjadOptions {
  /** Text placed between the letters, such as a space. Default: `''`. */
  separator?: string
}

/**
 * Write an integer from 1 to 1999 as an abjad numeral, largest value first.
 *
 * @example
 * toAbjad(1) // => 'ا'
 * toAbjad(1446) // => 'غتمو' — ghain (1000), ta (400), mim (40), waw (6)
 * toAbjad(1446, { separator: ' ' }) // => 'غ ت م و'
 */
export function toAbjad(value: number, options: ToAbjadOptions = {}): string {
  if (!Number.isInteger(value) || value < ABJAD_MIN || value > ABJAD_MAX) {
    throw new RangeError(`toAbjad: value must be an integer from ${ABJAD_MIN} to ${ABJAD_MAX}`)
  }
  const { separator = '' } = options
  let rest = value
  let text = ''
  for (let index = ABJAD_VALUES.length - 1; rest > 0; index--) {
    const numeral = ABJAD_VALUES[index]!
    if (numeral > rest) continue
    rest -= numeral
    text += (text ? separator : '') + ABJAD_LETTERS[index]
  }
  return text
}

/** Tatweel, kept out of the class below: it is a combining character to the linter. */
const TATWEEL = /\u0640/g
/** Marks, spacing and separators that may sit between abjad letters in copied text. */
const ABJAD_NOISE = /[\s\u064B-\u0652.,،٬·]/g

/**
 * Read an abjad numeral written by `toAbjad`. Letters must appear in abjad
 * order (largest value first) and may not repeat; spaces, tashkeel, tatweel
 * and common separators between them are ignored, as are the usual alef and
 * ya variants. Returns `null` for anything else.
 *
 * @example
 * fromAbjad('س') // => 60
 * fromAbjad('ب ا') // => null — out of order, as `toAbjad(3)` writes `ج`
 */
export function fromAbjad(text: string): number | null {
  if (typeof text !== 'string') return null
  const clean = text
    .normalize('NFKC')
    .replace(TATWEEL, '')
    .replace(ABJAD_NOISE, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
  if (!clean) return null

  let total = 0
  let previous = Number.POSITIVE_INFINITY
  for (const letter of clean) {
    const index = ABJAD_LETTERS.indexOf(letter)
    if (index === -1) return null
    const numeral = ABJAD_VALUES[index]!
    if (numeral >= previous) return null
    total += numeral
    if (total > ABJAD_MAX) return null
    previous = numeral
  }
  return total
}

export type ListMarkerStyle = 'abjad' | 'hijai' | 'arabic-indic' | 'latin'
/** Punctuation after the marker: a hyphen, a closing bracket, a dot, or nothing. */
export type ListMarkerSuffix = '-' | ')' | '.' | 'none'

export interface ListMarkerOptions {
  /** Numbering style. Default: `'abjad'`. */
  style?: ListMarkerStyle
  /** Punctuation after the marker. Default: `'-'`. */
  suffix?: ListMarkerSuffix
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const STYLES: readonly ListMarkerStyle[] = ['abjad', 'hijai', 'arabic-indic', 'latin']
const SUFFIXES: readonly ListMarkerSuffix[] = ['-', ')', '.', 'none']

function digits(value: number, to: string): string {
  return `${value < 0 ? '-' : ''}${Math.abs(value).toString().replace(/\d/g, digit => to[Number(digit)]!)}`
}

/** The letters of `hijai` beyond the alphabet: ا، ب، ..., اا، اب, as spreadsheet columns. */
function hijai(value: number): string {
  const letters = alphabetLetters('hijai')
  let rest = value
  let text = ''
  while (rest > 0) {
    rest -= 1
    text = letters[rest % 28] + text
    rest = Math.floor(rest / 28)
  }
  return text
}

/**
 * The text of a list marker, isolated so it displays correctly in RTL.
 *
 * `abjad` covers 1 to 1999 and `hijai` follows the alphabet index letters,
 * continuing with two letters (`اا`, `اب`) after the 28th, as spreadsheets
 * do. Values an abjad numeral cannot write fall back to Arabic-Indic digits,
 * the same as the CSS counter style does.
 *
 * The result is a right-to-left isolate, so the digits or letters come first
 * and the punctuation follows on their left, whatever surrounds the marker.
 * The isolate characters (`U+2067` and `U+2069`) are part of the string.
 *
 * @param value - counter value, an integer
 * @param style - numbering style; any other value throws `RangeError`
 * @param suffix - punctuation after the marker, default `'-'`; any other value throws `RangeError`
 *
 * @throws RangeError - for a value that is not an integer, or an unknown style or suffix
 *
 * @example
 * listMarker(4, 'abjad') // => '\u2067د-\u2069'
 * listMarker(30, 'hijai', ')') // => '\u2067اب)\u2069'
 */
export function listMarker(value: number, style: ListMarkerStyle, suffix: ListMarkerSuffix = '-'): string {
  if (!Number.isInteger(value)) throw new RangeError('listMarker: value must be an integer')
  if (!STYLES.includes(style)) throw new RangeError(`listMarker: unknown style ${JSON.stringify(style)}`)
  if (!SUFFIXES.includes(suffix)) throw new RangeError(`listMarker: unknown suffix ${JSON.stringify(suffix)}`)
  const mark = suffix === 'none' ? '' : suffix
  let text: string
  if (style === 'abjad') {
    // Documented fallback: the abjad numerals stop at 1999, as the CSS rule's fallback does.
    text = value >= ABJAD_MIN && value <= ABJAD_MAX ? toAbjad(value) : digits(value, ARABIC_DIGITS)
  }
  else if (style === 'hijai') {
    text = value >= 1 ? hijai(value) : digits(value, ARABIC_DIGITS)
  }
  else if (style === 'latin') {
    text = String(value)
  }
  else {
    text = digits(value, ARABIC_DIGITS)
  }
  // Markers read right to left wherever the list puts them: the number first,
  // at the right, and the punctuation after it, on its left.
  // The isolate characters are part of the string: strip them before a plain comparison.
  return isolate(text + mark, 'rtl')
}

const CSS_NAME = /^-?[A-Za-z_][A-Za-z0-9_-]*$/
const CSS_RESERVED = new Set(['none', 'inherit', 'initial', 'unset', 'revert'])

/**
 * A CSS `@counter-style` rule that a plain `<ol>` can use by name, so the
 * browser draws the markers itself instead of the directive. Put the rule in
 * a stylesheet and set `list-style-type` to the same name.
 *
 * `abjad` is additive and falls back to Arabic-Indic digits outside 1 to
 * 1999; `hijai` uses the alphabetic system, which continues with two letters
 * after the 28th. Arabic-Indic and Latin digits are built-in presets that get
 * the requested suffix.
 *
 * @param name - counter style name, a CSS identifier
 * @param style - numbering style; any other value throws `RangeError`
 * @param suffix - punctuation after the marker, default `'-'`; any other value throws `RangeError`
 *
 * @example
 * counterStyleCss('contract-abjad', 'abjad')
 * // => '@counter-style contract-abjad {\n  system: additive; ...'
 */
export function counterStyleCss(name: string, style: ListMarkerStyle, suffix: ListMarkerSuffix = '-'): string {
  if (!CSS_NAME.test(name) || CSS_RESERVED.has(name)) {
    throw new RangeError('counterStyleCss: name must be a CSS identifier')
  }
  if (!STYLES.includes(style)) throw new RangeError(`counterStyleCss: unknown style ${JSON.stringify(style)}`)
  if (!SUFFIXES.includes(suffix)) throw new RangeError(`counterStyleCss: unknown suffix ${JSON.stringify(suffix)}`)
  // Arabic-Indic digits are weak characters; the mark keeps RTL display of the
  // suffix independent of the list item's text. Latin digits keep the browser's
  // own handling so they also work in LTR lists.
  const tail = suffix === 'none' ? '' : suffix === ')' || suffix === '.' ? suffix : '-'
  const tailPrefix = style === 'arabic-indic' && tail ? '\\00200F' : ''
  const declarations = [`suffix: "${tailPrefix}${tail} "`]
  switch (style) {
    case 'abjad':
      declarations.unshift(
        'system: additive',
        `additive-symbols: ${ABJAD_TUPLES}`,
        'range: 1 1999',
        'fallback: arabic-indic',
      )
      break
    case 'hijai':
      declarations.unshift(
        'system: alphabetic',
        `symbols: ${alphabetLetters('hijai').slice(0, 28).map(letter => `"${letter}"`).join(' ')}`,
        'fallback: arabic-indic',
      )
      break
    default:
      declarations.unshift(`system: extends ${style === 'latin' ? 'decimal' : 'arabic-indic'}`)
  }
  return `@counter-style ${name} {\n${declarations.map(declaration => `  ${declaration};`).join('\n')}\n}\n`
}
