/**
 * Quantities with units, the way Arabic speakers type them and read them.
 *
 * The bugs this file exists for:
 *
 * - A distance field receives `٥ كم`, `3 kilo`, `2.5 feddan`, `70 F` or
 *   `كيلومترين`, and `Number()` returns `NaN` for every one of them.
 * - A product page prints `5 km` and `2 feddan` on an Arabic page: Latin unit
 *   names, Western digits, and one noun form for every count, where Arabic
 *   needs `كيلومتران`, `٣ كيلومترات`, `١١ كيلومترًا` and `١٠٠ كيلومتر`.
 * - `5 km` inside a right-to-left sentence is drawn as `km 5`, and the minus
 *   sign of a negative temperature moves to the other side of the digits.
 * - `Intl.NumberFormat` has no feddan, no dunam and no square metre, and in
 *   Arabic it writes minus one metre as `متر`: the sign is lost with the digit.
 *
 * Everything here is pure: no Vue, no DOM, no network. The composable is
 * `useQuantity` in `src/composables/useQuantity.ts`.
 */
import { isolate } from './bidi'
import type { FormatOptionsBase } from './format'
import { pickForm } from './plural'
import { foldSearchText } from './search'

/** A unit {@link parseQuantity}, {@link convertQuantity} and {@link formatQuantity} know. */
export type UnitId =
  | 'mm' | 'cm' | 'm' | 'km' | 'in' | 'ft' | 'mi'
  | 'mg' | 'g' | 'kg' | 't' | 'lb'
  | 'ml' | 'l'
  | 'm2' | 'km2' | 'ha' | 'ft2' | 'feddan' | 'dunam'
  | 'km/h' | 'm/s' | 'mph'
  | 'celsius' | 'fahrenheit' | 'kelvin'

/** What a unit measures. Only units of one dimension convert into each other. */
export type UnitDimension = 'length' | 'mass' | 'volume' | 'area' | 'speed' | 'temperature'

/**
 * Why {@link parseQuantity} could not read a text:
 *
 * - `'empty'`: nothing but spaces and bidi marks, or `null` / `undefined`.
 * - `'syntax'`: not one number followed by one unit: no number (`km`), two
 *   quantities (`1 m 80 cm`), a malformed number (`2,5 km`), or text that
 *   hides a bidi embedding or override.
 * - `'unit'`: there is a number, and the unit is missing (`5`), unknown
 *   (`5 parsecs`), or not of the `dimension` asked for.
 * - `'range'`: a temperature below absolute zero (`-300 celsius`), or a
 *   number too large for a `number`.
 */
export type ParseQuantityReason = 'empty' | 'syntax' | 'unit' | 'range'

/** Options for {@link parseQuantity}. */
export interface ParseQuantityOptions {
  /**
   * The dimension the text must have. It decides the spellings that name two
   * units: `كيلو` and `kilo` are kilograms, and kilometres when `dimension`
   * is `'length'`; `مللي` is millimetres, and millilitres for `'volume'`;
   * `م` is metres, and degrees Celsius for `'temperature'`. A unit of any
   * other dimension is `reason: 'unit'`.
   */
  dimension?: UnitDimension
}

/** A quantity {@link parseQuantity} read. */
export interface ParsedQuantity {
  ok: true
  /** The number as written, in `unit`. Not converted and not rounded. */
  value: number
  unit: UnitId
  dimension: UnitDimension
}

/** A text {@link parseQuantity} could not read. */
export interface ParseQuantityFailure {
  ok: false
  reason: ParseQuantityReason
}

/** What {@link parseQuantity} returns. */
export type ParseQuantityResult = ParsedQuantity | ParseQuantityFailure

/** Options for {@link formatQuantity}. */
export interface FormatQuantityOptions {
  /**
   * BCP-47 locale tag. Defaults to `'en'`. Arabic locales get Arabic unit
   * names and plural forms; for the units `Intl` does not have, every other
   * locale gets the English names.
   */
  locale?: string
  /**
   * `'short'` (default) writes `5 km`, `'long'` `5 kilometers`. `'narrow'` is
   * passed to `Intl`; the units `Intl` does not have treat it as `'short'`.
   */
  unitDisplay?: 'short' | 'long' | 'narrow'
  /**
   * Digits to write. Defaults to Arabic-Indic (`'arab'`) for Arabic locales
   * and Western (`'latn'`) for every other locale, as `pageLabel()` does. A
   * `-u-nu-` extension in the locale tag wins over both.
   */
  numberingSystem?: FormatOptionsBase['numberingSystem']
}

/**
 * The dimension of every unit, in the order the units are documented. Frozen;
 * `Object.keys(UNIT_DIMENSIONS)` is the list of unit ids.
 */
export const UNIT_DIMENSIONS: Readonly<Record<UnitId, UnitDimension>> = /*#__PURE__*/ Object.freeze({
  'mm': 'length',
  'cm': 'length',
  'm': 'length',
  'km': 'length',
  'in': 'length',
  'ft': 'length',
  'mi': 'length',
  'mg': 'mass',
  'g': 'mass',
  'kg': 'mass',
  't': 'mass',
  'lb': 'mass',
  'ml': 'volume',
  'l': 'volume',
  'm2': 'area',
  'km2': 'area',
  'ha': 'area',
  'ft2': 'area',
  'feddan': 'area',
  'dunam': 'area',
  'km/h': 'speed',
  'm/s': 'speed',
  'mph': 'speed',
  'celsius': 'temperature',
  'fahrenheit': 'temperature',
  'kelvin': 'temperature',
} as const)

/**
 * How many base units one unit is: metres, kilograms, litres, square metres,
 * metres per second, and for temperatures the size of one degree in degrees
 * Celsius. The feddan is the Egyptian one (4200.83 m²) and the dunam the
 * metric one (1000 m²).
 */
const FACTORS: Record<UnitId, number> = {
  'mm': 1e-3,
  'cm': 1e-2,
  'm': 1,
  'km': 1e3,
  'in': 0.0254,
  'ft': 0.3048,
  'mi': 1609.344,
  'mg': 1e-6,
  'g': 1e-3,
  'kg': 1,
  't': 1e3,
  'lb': 0.45359237,
  'ml': 1e-3,
  'l': 1,
  'm2': 1,
  'km2': 1e6,
  'ha': 1e4,
  'ft2': 0.09290304,
  'feddan': 4200.83,
  'dunam': 1e3,
  'km/h': 1 / 3.6,
  'm/s': 1,
  'mph': 0.44704,
  'celsius': 1,
  'fahrenheit': 5 / 9,
  'kelvin': 1,
}

/** For each temperature unit: what to add to reach zero Celsius, and absolute zero. */
const TEMPERATURES: Partial<Record<UnitId, readonly [offset: number, absoluteZero: number]>> = {
  celsius: [0, -273.15],
  fahrenheit: [-32, -459.67],
  kelvin: [-273.15, 0],
}

/** Inherited keys (`constructor`) and every other value fail the comparison. */
function knows(unit: unknown): unit is UnitId {
  return (FACTORS as Record<string, unknown>)[unit as string] as number > 0
}

/**
 * Convert a value from one unit to another unit of the same dimension.
 *
 * The result is rounded to 12 significant digits, which removes the binary
 * noise of the factors (`3.6 km/h` is `1 m/s`, not `1.0000000000000002`).
 * Temperatures use their offsets, not only a factor, and keep at most eleven
 * decimal places, so that `-459.67 °F` is exactly `0 K`. One feddan is
 * 4200.83 m² and one dunam 1000 m².
 *
 * @throws RangeError for an unknown unit, two units of different dimensions,
 * a value that is not a finite number, a temperature below absolute zero, and
 * a result too large for a `number`.
 *
 * @example
 * convertQuantity(5, 'km', 'mi') // 3.10685596119
 * convertQuantity(2.5, 'feddan', 'm2') // 10502.075
 * convertQuantity(70, 'fahrenheit', 'celsius') // 21.1111111111
 * convertQuantity(3.6, 'km/h', 'm/s') // 1
 */
export function convertQuantity(value: number, from: UnitId, to: UnitId): number {
  const source = TEMPERATURES[from]
  const target = TEMPERATURES[to]
  let result = Number.NaN
  // An unknown unit has no factor, so its result is not a number either.
  if (typeof value === 'number' && UNIT_DIMENSIONS[from] === UNIT_DIMENSIONS[to] && !(source && value < source[1])) {
    result = (value + (source ? source[0] : 0)) * FACTORS[from] / FACTORS[to] - (target ? target[0] : 0)
    // The offsets leave noise far below the degree: -459.67 °F is 0 K, not -5.7e-14 K.
    if (target) result = Number(result.toFixed(11))
    result = Number(result.toPrecision(12))
  }
  if (!Number.isFinite(result)) throw new RangeError(`convertQuantity: cannot convert ${value} ${from} to ${to}`)
  return result + 0
}

/**
 * The alias table: the spellings of every unit, before folding, as
 * `symbols;names`. Frozen. The names after the semicolon are Arabic singular
 * nouns: on their own they mean one unit, and they are also read with the
 * dual endings, the plural `ات` and the tanween alef. The rows are in lookup
 * order: a bare `كيلو` is a kilogram before it is a kilometre.
 *
 * The second spelling of a row is the English name, which is also the name
 * `Intl.NumberFormat` knows the unit by.
 *
 * Square units and most speeds have no spellings of their own. They are
 * composed: a length with `²`, `2`, `^2`, `sq`, `square`, `squared` or
 * `مربع`, and a length and a time (`h` and `s`, the last two rows) joined by
 * `/`, `per`, `في`, `بال` or `لكل`.
 */
const SPELLINGS: Readonly<Record<string, string>> = /*#__PURE__*/ Object.freeze({
  'mm': 'mm|millimeter|مم|ملم;مليمتر|مللي',
  'cm': 'cm|centimeter|سم;سنتيمتر|سنتي',
  'm': 'm|meter|م|أمتار;متر',
  'kg': 'kg|kilogram|kilo|كغ|كغم|كجم|كلغ;كيلوغرام|كيلو',
  'km': 'km|kilometer|kilo|كم|كلم;كيلومتر|كيلو',
  'in': 'in|inch|inches;بوصة|إنش',
  'ft': 'ft|foot|feet|أقدام;قدم',
  'mi': 'mi|mile|أميال;ميل',
  'mg': 'mg|milligram|ملغ|ملغم|ملجم|مجم;مليغرام',
  'g': 'g|gram|غ|غم|جم;غرام',
  't': 't|tonne|ton|أطنان;طن',
  'lb': 'lb|pound|أرطال;رطل|باوند',
  'ml': 'ml|milliliter|مل|ملتر;مليلتر|مللي',
  'l': 'l|liter|ل;لتر',
  'ha': 'ha|hectare;هكتار',
  'feddan': 'feddan|faddan|أفدنة|فدادين;فدان',
  'dunam': 'dunam|dunum|دوانم;دونم',
  'km/h': 'kph|kilometer-per-hour|kmh',
  'm/s': 'mps|meter-per-second',
  'mph': 'mph|mile-per-hour',
  'celsius': 'C|celsius|°C|°م|م|مئوية|سلسيوس|سيلزيوس',
  'fahrenheit': 'F|fahrenheit|°F|°ف|ف|فهرنهايت|فهرنهيت',
  'kelvin': 'K|kelvin|كلفن|كيلفن',
  'h': 'h|hour|hr|س|ساعة',
  's': 's|second|sec|ث|ثانية',
})

/**
 * Turn the unit part of a text, already folded by `foldSearchText`, into its
 * lookup key. The table and the input go through the same function.
 */
function unitKey(folded: string): string {
  return folded
    // `5 degrees Celsius`, `٥ درجات مئوية`, `sq. ft.`
    .replace(/^(?:degrees?|درج(?:ه|ات)) |\./g, '')
    .replace(/ (?:per|في|لكل) | ب(?=ال)/g, '/')
    .replace(/(^|[ /])ال/g, '$1')
    .replace(/^sq(?:uare)? ?(.+)|(.+?) ?(?:\^2|squared|مربع\S*)$/, '$1$2 2')
    .replace(/(met|lit)re/g, '$1er')
    .replace(/[جق]رام/g, 'غرام')
    // `ملليمتر` and `ميليمتر`, but not the dual `ميلين`.
    .replace(/مي?لل?ي(?!ن)/g, 'ملي')
    .replace(/ليتر/g, 'لتر')
    .replace(/ /g, '')
}

/** A spelling: the rows it names, and `1` when it is a name that means one unit on its own. */
interface Alias {
  units: string[]
  count: number
}

let aliases: Map<string, Alias> | undefined

/** Find a word in the alias table, which is indexed once, on the first parse. */
function lookup(word: string): Alias | undefined {
  if (!aliases) {
    const index = aliases = new Map<string, Alias>()
    for (const unit of Object.keys(SPELLINGS)) {
      SPELLINGS[unit]!.split(';').forEach((group, count) => {
        for (const spelling of group.split('|')) {
          const key = unitKey(foldSearchText(spelling))
          const alias = index.get(key)
          if (alias) alias.units.push(unit)
          else index.set(key, { units: [unit], count })
        }
      })
    }
  }
  // English plurals: `meters`, `lbs`, but not `ms`.
  const alias = aliases.get(word) || aliases.get(word.replace(/([a-z]{2})s$/, '$1'))
  if (alias) return alias
  // Arabic names: the dual `متران` / `مترين` is two, `كيلومترات` and `مترًا`
  // need a number. `بوصة` drops its ta marbuta: `بوصتان`, `بوصات`.
  const ending = /^(.+?)(?:ت?[اي]ن|ات|ا)$/.exec(word)
  const name = ending && (aliases.get(ending[1]!) || aliases.get(`${ending[1]}ه`))
  return name && name.count ? { units: name.units, count: /ن$/.test(word) ? 2 : 0 } : undefined
}

/** Embeddings and overrides: they can show `12` for text that reads `21`. */
const OVERRIDES = /[\u202A-\u202E]/

/** Sign, integer digits with optional groups of three, fraction. */
const NUMBER = /^([+-]?) ?(\d{1,3}(?:,\d{3})+|\d*)(\.\d*)?/

/** A key is a word, then nothing, a square (`m2`) or a time (`km/h`). */
const PARTS = /^(.*?)(2$|\/(.*)|$)/

/** A second number in the unit part: `1 m 80 cm`. A final attached digit is an exponent (`m3`). */
const SECOND_NUMBER = /\d(?!$)| \d$/

function failure(reason: ParseQuantityReason): ParseQuantityFailure {
  return { ok: false, reason }
}

/**
 * Read a quantity a person typed: one number followed by one unit.
 *
 * The number may use Western, Arabic-Indic or Persian digits, `.` or `٫`
 * (U+066B) as the decimal separator, `,` or `٬` (U+066C) between groups of
 * three digits, and `-`, `−` (U+2212) or `+` as its sign. Bidi marks and
 * isolates (ALM, LRM, RLM, LRI, RLI, FSI, PDI) are ignored, and a degree
 * sign (U+00B0) or the word for it may stand in front of a temperature unit.
 *
 * The unit is looked up in a frozen alias table of Latin symbols, English
 * names, Arabic abbreviations, Arabic names and dialect forms, after folding
 * with `foldSearchText` (letter case, tashkeel, hamza, ta marbuta) and
 * dropping the article `ال`. More is read by rule: English plurals in `s`
 * and the `metre` / `litre` spellings; `جرام` and `قرام` for `غرام`,
 * `ملليمتر` and `ميليمتر` for `مليمتر`, `ليتر` for `لتر`; square units as a
 * length with `²`, `2`, `^2`, `sq`, `square`, `squared` or `مربع`; speeds as
 * a length and a time joined by `/`, `per`, `في`, `بال` or `لكل`.
 *
 * Arabic writes one and two without a digit, and so does `Intl`: a singular
 * Arabic name on its own is `1` (`متر`) and a dual is `2` (`كيلومترين`,
 * `فدانان`). Symbols, abbreviations and Latin names always need a number.
 *
 * Never throws. A failure carries a {@link ParseQuantityReason}.
 *
 * @example
 * parseQuantity('٥ كم') // { ok: true, value: 5, unit: 'km', dimension: 'length' }
 * parseQuantity('3 kilo') // { ok: true, value: 3, unit: 'kg', dimension: 'mass' }
 * parseQuantity('3 kilo', { dimension: 'length' }) // { ok: true, value: 3, unit: 'km', dimension: 'length' }
 * parseQuantity('2.5 feddan') // { ok: true, value: 2.5, unit: 'feddan', dimension: 'area' }
 * parseQuantity('70 F') // { ok: true, value: 70, unit: 'fahrenheit', dimension: 'temperature' }
 * parseQuantity('1 m 80 cm') // { ok: false, reason: 'syntax' }
 * parseQuantity('-300 celsius') // { ok: false, reason: 'range' }
 */
export function parseQuantity(
  text: string | null | undefined,
  options?: ParseQuantityOptions | null,
): ParseQuantityResult {
  if (text === null || text === undefined) return failure('empty')
  if (typeof text !== 'string' || OVERRIDES.test(text)) return failure('syntax')
  const folded = foldSearchText(text)
    .replace(/\u2212/g, '-')
    .replace(/\u066B/g, '.')
    .replace(/\u066C/g, ',')
    .trim()
  if (!folded) return failure('empty')

  const number = NUMBER.exec(folded)!
  const digits = number[2]! + (number[3] || '')
  const counted = /\d/.test(digits)
  const rest = counted ? folded.slice(number[0].length) : folded
  const [, word, tail, time] = PARTS.exec(unitKey(rest.trim()))!
  const alias = lookup(word!)
  const value = counted ? Number(number[1]! + digits.replace(/,/g, '')) : alias ? alias.count : 0
  if (!counted && !value) return failure('syntax')

  // `km` and `/h` make `km/h`, `m` and `2` make `m2`; `كيلو` and `/h` leave only kilometres.
  const per = time && lookup(time)
  const suffix = per ? `/${per.units[0]}` : tail
  const dimension = options ? options.dimension : undefined
  const unit = alias && alias.units
    .map(base => (base + suffix).replace('mi/h', 'mph'))
    .find((id): id is UnitId => knows(id) && (!dimension || UNIT_DIMENSIONS[id] === dimension))
  if (!unit) return failure(SECOND_NUMBER.test(rest) ? 'syntax' : 'unit')

  const temperature = TEMPERATURES[unit]
  return Number.isFinite(value) && !(temperature && value < temperature[1])
    ? { ok: true, value: value + 0, unit, dimension: UNIT_DIMENSIONS[unit] }
    : failure('range')
}

/**
 * The units `Intl.NumberFormat` does not have: English symbol and name, then
 * the Arabic symbol and the singular, dual, plural (3 to 10) and accusative
 * (11 to 99) of the Arabic name. An empty symbol means the name is used for
 * `'short'` too; a name without a dual keeps one form and always its number.
 */
const OWN_UNITS: Partial<Record<UnitId, string>> = {
  mg: 'mg|milligram|ملغ|مليغرام|مليغرامان|مليغرامات|مليغرامًا',
  t: 't|tonne||طن|طنان|أطنان|طنًا',
  m2: 'm²|square meter|م²|متر مربع|متران مربعان|أمتار مربعة|مترًا مربعًا',
  km2: 'km²|square kilometer|كم²|كيلومتر مربع|كيلومتران مربعان|كيلومترات مربعة|كيلومترًا مربعًا',
  ft2: 'sq ft|square foot|قدم²|قدم مربعة|قدمان مربعتان|أقدام مربعة|قدمًا مربعة',
  kelvin: 'K|kelvin||كلفن',
  feddan: '|feddan||فدان|فدانان|أفدنة|فدانًا',
  dunam: '|dunam||دونم|دونمان|دونمات|دونمًا',
}

/** Hebrew and Arabic-script letters: not the digits, and not the Arabic letter mark. */
const RTL_LETTER = /[\u05D0-\u05EA\u0620-\u064A\u066E-\u06D5]/

const formatters = /*#__PURE__*/ new Map<string, Intl.NumberFormat>()

/**
 * `Intl.NumberFormat#format`, with the formatter kept for the next call.
 * `formatNumber()` of `format.ts` would cost a quarter of this module's
 * tree-shaking budget.
 */
function formatNumber(value: number, locale: string, options: Intl.NumberFormatOptions): string {
  const key = locale + JSON.stringify(options)
  let formatter = formatters.get(key)
  if (!formatter) {
    if (formatters.size > 63) formatters.clear()
    formatters.set(key, formatter = new Intl.NumberFormat(locale, options))
  }
  return formatter.format(value)
}

/**
 * Format a value with its unit for a locale, wrapped in a Unicode isolate.
 *
 * The units `Intl.NumberFormat` sanctions (`mm`, `cm`, `m`, `km`, `in`, `ft`,
 * `mi`, `g`, `kg`, `lb`, `ml`, `l`, `ha`, `km/h`, `m/s`, `mph`, `celsius`,
 * `fahrenheit`) are formatted by `Intl` in `style: 'unit'`, so their names
 * and plural forms are the locale's own. `mg`, `t`, `m2`, `km2`, `ft2`,
 * `kelvin`, `feddan` and `dunam` come from this module's Arabic and English
 * tables; the Arabic names have all six plural forms and are chosen with
 * `pickForm()`: `٠ فدان`, `فدان`, `فدانان`, `٣ أفدنة`, `١١ فدانًا`, `١٠٠ فدان`.
 *
 * Digits are Arabic-Indic for Arabic locales and Western otherwise, unless
 * `numberingSystem` or a `-u-nu-` extension says differently. The number is
 * rounded as `Intl.NumberFormat` rounds by default, to three fraction digits.
 * Arabic writes one and two without a digit; a negative one or two keeps its
 * digit, so the minus sign is never lost.
 *
 * The result is wrapped in RLI ... PDI when it contains Arabic or Hebrew
 * letters and in LRI ... PDI otherwise, so `5 km` is not drawn as `km 5`
 * inside an Arabic sentence. {@link parseQuantity} reads the result back for
 * Arabic and English locales.
 *
 * Returns `''` for a value that is not a finite number.
 *
 * @throws RangeError for an unknown unit, and whatever `Intl.NumberFormat`
 * throws for a malformed `locale`, `numberingSystem` or `unitDisplay`.
 *
 * @example
 * formatQuantity(5, 'km') // '\u20665 km\u2069'
 * formatQuantity(5, 'km', { locale: 'ar' }) // '\u2067٥ كم\u2069'
 * formatQuantity(3, 'feddan', { locale: 'ar-EG' }) // '\u2067٣ أفدنة\u2069'
 * formatQuantity(11, 'feddan', { locale: 'ar-EG', numberingSystem: 'latn' }) // '\u206711 فدانًا\u2069'
 * formatQuantity(-5, 'celsius', { locale: 'ar' }) // '\u2067\u061C-٥°م\u2069'
 */
export function formatQuantity(value: number, unit: UnitId, options: FormatQuantityOptions = {}): string {
  if (!knows(unit)) throw new RangeError(`formatQuantity: unknown unit ${unit}`)
  if (!Number.isFinite(value)) return ''
  const locale = (options.locale || 'en').trim().replace(/_/g, '-')
  const arabic = /^ar\b/i.test(locale)
  // A `-u-nu-` extension in the tag wins, as it does in `pageLabel()`.
  const numbers = /-u-.*nu-/i.test(locale) ? {} : { numberingSystem: options.numberingSystem || (arabic ? 'arab' : 'latn') }
  const number = formatNumber(value, locale, numbers)
  const own = OWN_UNITS[unit]
  let text: string
  if (own) {
    const [symbol, name, arabicSymbol, one, two, few, many] = own.split('|') as [string, string, string, string, ...string[]]
    // The form follows the number that is shown, after rounding.
    const shown = Math.round(Math.abs(value) * 1e3) / 1e3
    const word = (options.unitDisplay !== 'long' && (arabic ? arabicSymbol : symbol)) || (arabic
      // A bare `فدان` cannot carry a minus sign: minus one and minus two keep their digit.
      ? pickForm(value < 0 && shown < 3 ? 0 : shown, { one, two, few, many, other: one }, 'ar')
      : pickForm(shown, { one: name, other: `${name}s`.replace('foots', 'feet') }, 'en'))
    text = value > 0 && (word === two || (two && word === one && shown === 1)) ? word : `${number} ${word}`
  }
  else {
    const units = { ...numbers, style: 'unit', unit: SPELLINGS[unit]!.split(/[|;]/)[1], unitDisplay: options.unitDisplay } as const
    text = formatNumber(value, locale, units)
    // Arabic CLDR writes one and two as a bare noun, and minus one and minus
    // two with them. Use the pattern of 100, which always has its number.
    if (value < 0 && !text.includes(number)) text = formatNumber(100, locale, units).replace(formatNumber(100, locale, numbers), number)
  }
  return isolate(text, RTL_LETTER.test(text) ? 'rtl' : 'ltr')
}
