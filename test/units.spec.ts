/**
 * Quantities with units: parseQuantity, convertQuantity and formatQuantity.
 *
 * Covers the spellings people type (Arabic names, abbreviations, dialect
 * forms, Latin symbols), the digits and separators of Arabic text, every
 * failure reason, every unit pair of every dimension, the Arabic plural
 * forms, the digits and isolates of the formatted text, and reading the
 * formatted text back.
 */
import { describe, expect, it } from 'vitest'
import { convertQuantity, formatQuantity, LRI, parseQuantity, PDI, RLI, stripBidiControls, UNIT_DIMENSIONS } from '../src'
import type { FormatQuantityOptions, ParseQuantityOptions, UnitDimension, UnitId } from '../src'

const ALM = '\u061C'
const LRM = '\u200E'
const RLM = '\u200F'

const UNITS = Object.keys(UNIT_DIMENSIONS) as UnitId[]
const DIMENSIONS: UnitDimension[] = ['length', 'mass', 'volume', 'area', 'speed', 'temperature']

/** `value unit` of a successful parse, or `!reason`. */
function read(text: string | null | undefined, options?: ParseQuantityOptions): string {
  const result = parseQuantity(text, options)
  return result.ok ? `${result.value} ${result.unit}` : `!${result.reason}`
}

/** The formatted text without its isolate. */
function shown(value: number, unit: UnitId, options?: FormatQuantityOptions): string {
  const text = formatQuantity(value, unit, options)
  expect(text.endsWith(PDI)).toBe(true)
  return text.slice(1, -1)
}

describe('UNIT_DIMENSIONS', () => {
  it('lists the 26 units by dimension and is frozen', () => {
    expect(UNITS).toEqual([
      'mm', 'cm', 'm', 'km', 'in', 'ft', 'mi',
      'mg', 'g', 'kg', 't', 'lb',
      'ml', 'l',
      'm2', 'km2', 'ha', 'ft2', 'feddan', 'dunam',
      'km/h', 'm/s', 'mph',
      'celsius', 'fahrenheit', 'kelvin',
    ])
    expect([...new Set(Object.values(UNIT_DIMENSIONS))]).toEqual(DIMENSIONS)
    expect(Object.isFrozen(UNIT_DIMENSIONS)).toBe(true)
  })
})

describe('parseQuantity', () => {
  it('reads the examples of the documentation', () => {
    expect(parseQuantity('٥ كم')).toEqual({ ok: true, value: 5, unit: 'km', dimension: 'length' })
    expect(parseQuantity('3 kilo')).toEqual({ ok: true, value: 3, unit: 'kg', dimension: 'mass' })
    expect(parseQuantity('3 kilo', { dimension: 'length' })).toEqual({ ok: true, value: 3, unit: 'km', dimension: 'length' })
    expect(parseQuantity('2.5 feddan')).toEqual({ ok: true, value: 2.5, unit: 'feddan', dimension: 'area' })
    expect(parseQuantity('70 F')).toEqual({ ok: true, value: 70, unit: 'fahrenheit', dimension: 'temperature' })
    expect(parseQuantity('1 m 80 cm')).toEqual({ ok: false, reason: 'syntax' })
    expect(parseQuantity('-300 celsius')).toEqual({ ok: false, reason: 'range' })
  })

  it.each<[UnitId, string[]]>([
    ['mm', ['mm', 'millimeter', 'millimetres', 'مم', 'ملم', 'مليمتر', 'ملليمتر', 'ميليمتر', 'مللي']],
    ['cm', ['cm', 'centimeters', 'centimetre', 'سم', 'سنتيمتر', 'سنتي']],
    ['m', ['m', 'meter', 'metres', 'م', 'متر', 'أمتار', 'امتار', 'المتر', 'مترًا']],
    ['km', ['km', 'kms', 'kilometers', 'kilometre', 'كم', 'كلم', 'كيلومتر', 'كيلو متر', 'كيلومترات', 'الكيلومتر']],
    ['in', ['in', 'inch', 'inches', 'بوصة', 'بوصات', 'إنش']],
    ['ft', ['ft', 'foot', 'feet', 'قدم', 'أقدام', 'قدمًا']],
    ['mi', ['mi', 'mile', 'miles', 'ميل', 'أميال', 'ميلًا']],
    ['mg', ['mg', 'milligrams', 'ملغ', 'ملغم', 'ملجم', 'مجم', 'مليغرام', 'ملليجرام', 'ميليغرام']],
    ['g', ['g', 'gram', 'grams', 'غ', 'غم', 'جم', 'غرام', 'جرام', 'قرام', 'غرامات']],
    ['kg', ['kg', 'kgs', 'kilogram', 'kilograms', 'kilo', 'kilos', 'كغ', 'كغم', 'كجم', 'كلغ', 'كيلوغرام', 'كيلوجرام', 'كيلو جرام', 'كيلو', 'الكيلو']],
    ['t', ['t', 'ton', 'tons', 'tonne', 'tonnes', 'طن', 'أطنان', 'طنًا']],
    ['lb', ['lb', 'lbs', 'pound', 'pounds', 'رطل', 'أرطال', 'باوند']],
    ['ml', ['ml', 'mL', 'milliliter', 'millilitres', 'مل', 'ملتر', 'مليلتر', 'ملليلتر', 'ميليلتر']],
    ['l', ['l', 'L', 'liter', 'litres', 'ل', 'لتر', 'ليتر', 'لترات']],
    ['m2', ['m2', 'm²', 'm^2', 'sq m', 'sqm', 'sq. m.', 'square meters', 'square metre', 'meters squared', 'م²', 'م٢', 'متر مربع', 'أمتار مربعة', 'مترًا مربعًا', 'المتر المربع']],
    ['km2', ['km2', 'km²', 'sq km', 'square kilometers', 'كم²', 'كم مربع', 'كيلومتر مربع', 'كيلومترات مربعة']],
    ['ha', ['ha', 'hectare', 'hectares', 'هكتار', 'هكتارات', 'هكتارًا']],
    ['ft2', ['ft2', 'ft²', 'sq ft', 'sqft', 'sq. ft.', 'square feet', 'square foot', 'قدم²', 'قدم مربعة', 'أقدام مربعة']],
    ['feddan', ['feddan', 'feddans', 'faddan', 'فدان', 'أفدنة', 'افدنه', 'فدادين', 'فدانًا', 'الفدان']],
    ['dunam', ['dunam', 'dunams', 'dunum', 'دونم', 'دونمات', 'دوانم', 'دونمًا']],
    ['km/h', ['km/h', 'km / h', 'kph', 'kmh', 'km per hour', 'kilometers per hour', 'kilometres per hour', 'كم/س', 'كم/ساعة', 'كم في الساعة', 'كم بالساعة', 'كيلومتر في الساعة', 'كيلو في الساعة', 'كيلومتر لكل ساعة']],
    ['m/s', ['m/s', 'mps', 'm/sec', 'meters per second', 'metres per second', 'م/ث', 'متر في الثانية', 'متر بالثانية', 'متر لكل ثانية']],
    ['mph', ['mph', 'mi/h', 'miles per hour', 'mile per hour', 'ميل/س', 'ميل في الساعة', 'ميل بالساعة']],
    ['celsius', ['C', 'c', '°C', '° C', '℃', 'celsius', 'Celsius', 'degrees Celsius', 'degree celsius', '°م', 'مئوية', 'درجة مئوية', 'درجات مئوية', 'سلسيوس', 'سيلزيوس']],
    ['fahrenheit', ['F', 'f', '°F', '℉', 'fahrenheit', 'degrees Fahrenheit', '°ف', 'ف', 'فهرنهايت', 'فهرنهيت', 'درجة فهرنهايت']],
    ['kelvin', ['K', 'k', 'kelvin', 'kelvins', 'كلفن', 'كيلفن']],
  ])('reads the spellings of %s', (unit, spellings) => {
    for (const spelling of spellings) {
      expect({ spelling, result: read(`7 ${spelling}`, { dimension: UNIT_DIMENSIONS[unit] }) }).toEqual({ spelling, result: `7 ${unit}` })
      // The number may touch the unit.
      expect({ spelling, result: read(`7${spelling}`, { dimension: UNIT_DIMENSIONS[unit] }) }).toEqual({ spelling, result: `7 ${unit}` })
    }
  })

  it('folds letter case, tashkeel, hamza, ta marbuta and the article', () => {
    expect(read('5 KM')).toBe('5 km')
    expect(read('5 Kilometers')).toBe('5 km')
    expect(read('5 كِيلُومِتْر')).toBe('5 km')
    expect(read('5 امتار')).toBe('5 m')
    expect(read('5 بوصه')).toBe('5 in')
    expect(read('5 الفدان')).toBe('5 feddan')
    expect(read('5 الكيلو')).toBe('5 kg')
    expect(read('120 كم في الساعة')).toBe('120 km/h')
  })

  it('reads Arabic-Indic and Persian digits and the Arabic separators', () => {
    expect(read('٥ كم')).toBe('5 km')
    expect(read('۵ کیلو')).toBe('5 kg')
    expect(read('٢٫٥ فدان')).toBe('2.5 feddan')
    expect(read('١٬٢٥٠٫٥ كجم')).toBe('1250.5 kg')
    expect(read('1,250.5 kg')).toBe('1250.5 kg')
    expect(read('12,345,678 m')).toBe('12345678 m')
    expect(read('.5 kg')).toBe('0.5 kg')
    expect(read('5. kg')).toBe('5 kg')
    expect(read('0005 kg')).toBe('5 kg')
  })

  it('reads the signs, the minus sign U+2212 and the degree sign', () => {
    expect(read('-5 °C')).toBe('-5 celsius')
    expect(read('\u22125 °C')).toBe('-5 celsius')
    expect(read('\u2212٥ °م')).toBe('-5 celsius')
    expect(read('- 5 °C')).toBe('-5 celsius')
    expect(read('+5 km')).toBe('5 km')
    expect(read('25\u00B0C')).toBe('25 celsius')
    expect(read('٢٥\u00B0م')).toBe('25 celsius')
    expect(read('70 \u00B0 F')).toBe('70 fahrenheit')
  })

  it('ignores bidi marks and isolates', () => {
    expect(read(`${ALM}-٥°م`)).toBe('-5 celsius')
    expect(read(`${LRM}-5 كم`)).toBe('-5 km')
    expect(read(`${RLM}٥ كم${RLM}`)).toBe('5 km')
    expect(read(`${LRI}5 km${PDI}`)).toBe('5 km')
    expect(read(`${RLI}٥ كم${PDI}`)).toBe('5 km')
    expect(read('\u20685 km\u2069')).toBe('5 km')
    expect(read('  5   km  ')).toBe('5 km')
    expect(read('5\u00A0km')).toBe('5 km')
  })

  it('reads a bare kilo as kilograms, and as kilometres for a length', () => {
    for (const kilo of ['kilo', 'كيلو', 'الكيلو', 'kilos']) {
      expect(read(`3 ${kilo}`)).toBe('3 kg')
      expect(read(`3 ${kilo}`, { dimension: 'mass' })).toBe('3 kg')
      expect(read(`3 ${kilo}`, { dimension: 'length' })).toBe('3 km')
      expect(read(`3 ${kilo}`, { dimension: 'area' })).toBe('!unit')
    }
    expect(read('120 كيلو في الساعة')).toBe('120 km/h')
  })

  it('uses the dimension for the other spellings that name two units', () => {
    expect(read('5 م')).toBe('5 m')
    expect(read('5 م', { dimension: 'temperature' })).toBe('5 celsius')
    expect(read('5 مللي')).toBe('5 mm')
    expect(read('5 مللي', { dimension: 'volume' })).toBe('5 ml')
    expect(read('5 م²', { dimension: 'area' })).toBe('5 m2')
  })

  it('refuses a unit of another dimension', () => {
    expect(read('5 kg', { dimension: 'length' })).toBe('!unit')
    expect(read('5 km', { dimension: 'length' })).toBe('5 km')
    expect(read('5 km', { dimension: 'speed' })).toBe('!unit')
    expect(read('5 km/h', { dimension: 'length' })).toBe('!unit')
    expect(read('5 feddan', { dimension: 'area' })).toBe('5 feddan')
    for (const unit of UNITS) {
      for (const dimension of DIMENSIONS) {
        const expected = UNIT_DIMENSIONS[unit] === dimension ? `5 ${unit}` : '!unit'
        expect({ unit, dimension, result: read(`5 ${unit}`, { dimension }) }).toEqual({ unit, dimension, result: expected })
      }
    }
  })

  it('reads an Arabic name without a number as one, and a dual as two', () => {
    expect(read('متر')).toBe('1 m')
    expect(read('كيلومتر')).toBe('1 km')
    expect(read('فدان')).toBe('1 feddan')
    expect(read('بوصة')).toBe('1 in')
    expect(read('متر مربع')).toBe('1 m2')
    expect(read('كيلومتر في الساعة')).toBe('1 km/h')
    expect(read('متران')).toBe('2 m')
    expect(read('مترين')).toBe('2 m')
    expect(read('كيلومترين')).toBe('2 km')
    expect(read('ميلان')).toBe('2 mi')
    expect(read('ميلين')).toBe('2 mi')
    expect(read('فدانان')).toBe('2 feddan')
    expect(read('فدانين')).toBe('2 feddan')
    expect(read('بوصتان')).toBe('2 in')
    expect(read('بوصتين')).toBe('2 in')
    expect(read('طنان')).toBe('2 t')
    expect(read('كيلوين')).toBe('2 kg')
    expect(read('متران مربعان')).toBe('2 m2')
    expect(read('قدمان مربعتان')).toBe('2 ft2')
    // With a number, the number wins.
    expect(read('5 مترين')).toBe('5 m')
    // A name of another dimension is still the wrong unit.
    expect(read('متر', { dimension: 'mass' })).toBe('!unit')
  })

  it('returns reason "empty" for nothing', () => {
    expect(read('')).toBe('!empty')
    expect(read('   ')).toBe('!empty')
    expect(read(`${RLM}${LRM} ${ALM}`)).toBe('!empty')
    expect(read(`${LRI}${PDI}`)).toBe('!empty')
    expect(read(null)).toBe('!empty')
    expect(read(undefined)).toBe('!empty')
  })

  it('returns reason "syntax" for a unit without a number', () => {
    for (const text of ['km', 'kg', 'kilo', 'feddan', 'meters', 'كم', 'كجم', '°C', 'أمتار', 'كيلومترات', 'hello', 'مرحبا', '-', '.', '- km', '. km']) {
      expect({ text, result: read(text) }).toEqual({ text, result: '!syntax' })
    }
  })

  it('returns reason "syntax" for two quantities and malformed numbers', () => {
    for (const text of ['1 m 80 cm', '1m80', '5 km 3', '5 ft 11 in', '1 متر 80 سم', '2,5 km', '1,5 km', '1,2345 km', '12,34 km', '1.2.3 km', '1e3 km', '5-6 km', '--5 km', '5 km 6', 'km 5']) {
      expect({ text, result: read(text) }).toEqual({ text, result: '!syntax' })
    }
  })

  it('returns reason "syntax" for text that hides an embedding or an override', () => {
    for (const control of ['\u202A', '\u202B', '\u202C', '\u202D', '\u202E']) {
      expect(read(`5 ${control}km`)).toBe('!syntax')
      expect(read(`${control}12 km`)).toBe('!syntax')
    }
  })

  it('returns reason "unit" for a number without a unit and for an unknown unit', () => {
    for (const text of ['5', '٥', '-5', '2.5', '1,250', '5 parsecs', '5 فرسخ', '5 ms', '5 h', '5 s', '5 hours', '5 kg/h', '5 km/', '5 /h', '70°', '5 degrees', '5 %', '5 m/h', '5 m3', '5 l2', '5 km/h2']) {
      expect({ text, result: read(text) }).toEqual({ text, result: '!unit' })
    }
  })

  it('returns reason "range" below absolute zero and for a number that is too large', () => {
    expect(read('-300 celsius')).toBe('!range')
    expect(read('-273.16 °C')).toBe('!range')
    expect(read('-273.15 °C')).toBe('-273.15 celsius')
    expect(read('-459.68 F')).toBe('!range')
    expect(read('-459.67 F')).toBe('-459.67 fahrenheit')
    expect(read('-1 K')).toBe('!range')
    expect(read('0 K')).toBe('0 kelvin')
    expect(read(`${'9'.repeat(400)} km`)).toBe('!range')
    // Only temperatures have a floor.
    expect(read('-300 km')).toBe('-300 km')
  })

  it('reads zero and negative values', () => {
    expect(read('0 km')).toBe('0 km')
    expect(read('٠ كم')).toBe('0 km')
    expect(Object.is(parseQuantity('-0 km').ok && (parseQuantity('-0 km') as { value: number }).value, 0)).toBe(true)
    expect(read('-12.5 m')).toBe('-12.5 m')
    expect(read('0.000001 mg')).toBe('0.000001 mg')
  })

  it('never throws', () => {
    const inputs: unknown[] = [42, Number.NaN, true, {}, [], Symbol('x'), () => '5 km', new Date(0), 5n]
    for (const input of inputs) expect(parseQuantity(input as string)).toEqual({ ok: false, reason: 'syntax' })
    expect(parseQuantity('5 km', null as never)).toMatchObject({ ok: true, unit: 'km' })
    expect(parseQuantity('5 km', { dimension: 'bogus' as never })).toEqual({ ok: false, reason: 'unit' })
    for (const text of ['constructor', '5 constructor', '5 __proto__', '5 toString', '5 hasOwnProperty', '\uD800 km', '5 \uDFFF', '5 '.repeat(5000)]) {
      expect(parseQuantity(text).ok).toBe(false)
    }
  })
})

describe('convertQuantity', () => {
  it('converts the examples of the documentation', () => {
    expect(convertQuantity(5, 'km', 'mi')).toBe(3.10685596119)
    expect(convertQuantity(2.5, 'feddan', 'm2')).toBe(10502.075)
    expect(convertQuantity(70, 'fahrenheit', 'celsius')).toBe(21.1111111111)
    expect(convertQuantity(3.6, 'km/h', 'm/s')).toBe(1)
  })

  it('uses the exact factors', () => {
    expect(convertQuantity(1, 'in', 'cm')).toBe(2.54)
    expect(convertQuantity(1, 'ft', 'in')).toBe(12)
    expect(convertQuantity(1, 'mi', 'ft')).toBe(5280)
    expect(convertQuantity(1, 'mi', 'km')).toBe(1.609344)
    expect(convertQuantity(1, 'km', 'mm')).toBe(1e6)
    expect(convertQuantity(1, 'lb', 'g')).toBe(453.59237)
    expect(convertQuantity(1, 't', 'kg')).toBe(1000)
    expect(convertQuantity(1, 'kg', 'mg')).toBe(1e6)
    expect(convertQuantity(250, 'ml', 'l')).toBe(0.25)
    expect(convertQuantity(1, 'ha', 'm2')).toBe(10000)
    expect(convertQuantity(1, 'km2', 'ha')).toBe(100)
    expect(convertQuantity(1, 'ft2', 'm2')).toBe(0.09290304)
    expect(convertQuantity(60, 'mph', 'km/h')).toBe(96.56064)
    expect(convertQuantity(1, 'm/s', 'km/h')).toBe(3.6)
  })

  it('uses 4200.83 m² for the feddan and 1000 m² for the dunam', () => {
    expect(convertQuantity(1, 'feddan', 'm2')).toBe(4200.83)
    expect(convertQuantity(1, 'dunam', 'm2')).toBe(1000)
    expect(convertQuantity(1, 'feddan', 'dunam')).toBe(4.20083)
    expect(convertQuantity(1, 'ha', 'feddan')).toBe(2.38048195238)
    expect(convertQuantity(100, 'feddan', 'ha')).toBe(42.0083)
    expect(convertQuantity(10, 'dunam', 'ha')).toBe(1)
  })

  it('converts temperatures with their offsets', () => {
    expect(convertQuantity(0, 'celsius', 'fahrenheit')).toBe(32)
    expect(convertQuantity(100, 'celsius', 'fahrenheit')).toBe(212)
    expect(convertQuantity(32, 'fahrenheit', 'celsius')).toBe(0)
    expect(convertQuantity(-40, 'celsius', 'fahrenheit')).toBe(-40)
    expect(convertQuantity(-40, 'fahrenheit', 'celsius')).toBe(-40)
    expect(convertQuantity(0, 'celsius', 'kelvin')).toBe(273.15)
    expect(convertQuantity(0, 'kelvin', 'celsius')).toBe(-273.15)
    expect(convertQuantity(0, 'kelvin', 'fahrenheit')).toBe(-459.67)
    expect(convertQuantity(-459.67, 'fahrenheit', 'kelvin')).toBe(0)
    expect(convertQuantity(-273.15, 'celsius', 'kelvin')).toBe(0)
    expect(convertQuantity(98.6, 'fahrenheit', 'celsius')).toBe(37)
    expect(convertQuantity(37, 'celsius', 'fahrenheit')).toBe(98.6)
    expect(convertQuantity(300, 'kelvin', 'celsius')).toBe(26.85)
  })

  it('rounds to 12 significant digits', () => {
    expect(convertQuantity(1, 'km', 'mi')).toBe(0.621371192237)
    expect(convertQuantity(1, 'km/h', 'm/s')).toBe(0.277777777778)
    expect(convertQuantity(0.1 + 0.2, 'm', 'm')).toBe(0.3)
    expect(convertQuantity(1 / 3, 'm', 'm')).toBe(0.333333333333)
    expect(convertQuantity(123456789012345, 'm', 'm')).toBe(123456789012000)
    for (const unit of UNITS) expect(convertQuantity(7.25, unit, unit)).toBe(7.25)
  })

  it('keeps zero and negative values', () => {
    expect(convertQuantity(0, 'km', 'mi')).toBe(0)
    expect(Object.is(convertQuantity(-0, 'km', 'mi'), 0)).toBe(true)
    expect(convertQuantity(-5, 'km', 'm')).toBe(-5000)
    expect(convertQuantity(-2.5, 'feddan', 'm2')).toBe(-10502.075)
  })

  it('goes there and back for every pair of units of every dimension', () => {
    let pairs = 0
    for (const from of UNITS) {
      for (const to of UNITS) {
        if (UNIT_DIMENSIONS[from] !== UNIT_DIMENSIONS[to]) continue
        pairs++
        for (const value of [0, 1, 2.5, 37, 1234.5, 0.004]) {
          const there = convertQuantity(value, from, to)
          const back = convertQuantity(there, to, from)
          expect(Number.isFinite(there)).toBe(true)
          const drift = Math.abs(back - value)
          expect({ from, to, value, ok: drift <= 1e-9 * Math.max(1, Math.abs(value)) }).toEqual({ from, to, value, ok: true })
        }
      }
    }
    // 7² + 5² + 2² + 6² + 3² + 3²
    expect(pairs).toBe(132)
  })

  it('agrees with the inverse conversion for every pair', () => {
    for (const from of UNITS) {
      for (const to of UNITS) {
        if (UNIT_DIMENSIONS[from] !== UNIT_DIMENSIONS[to] || UNIT_DIMENSIONS[from] === 'temperature') continue
        const product = convertQuantity(1, from, to) * convertQuantity(1, to, from)
        expect({ from, to, ok: Math.abs(product - 1) < 1e-10 }).toEqual({ from, to, ok: true })
      }
    }
  })

  it('throws a RangeError for two dimensions', () => {
    for (const from of UNITS) {
      for (const to of UNITS) {
        if (UNIT_DIMENSIONS[from] !== UNIT_DIMENSIONS[to]) expect(() => convertQuantity(1, from, to)).toThrow(RangeError)
      }
    }
    expect(() => convertQuantity(5, 'km', 'kg')).toThrow('convertQuantity: cannot convert 5 km to kg')
  })

  it('throws a RangeError for an unknown unit', () => {
    for (const unit of ['parsec', '', 'KM', 'constructor', '__proto__', 'toString', null, undefined, 5]) {
      expect(() => convertQuantity(1, unit as never, 'km')).toThrow(RangeError)
      expect(() => convertQuantity(1, 'km', unit as never)).toThrow(RangeError)
      expect(() => convertQuantity(1, unit as never, unit as never)).toThrow(RangeError)
    }
  })

  it('throws a RangeError for a value that is not a finite number', () => {
    for (const value of [Number.NaN, Infinity, -Infinity, '5', null, undefined, 5n]) {
      expect(() => convertQuantity(value as never, 'km', 'mi')).toThrow(RangeError)
    }
    expect(() => convertQuantity(Number.MAX_VALUE, 'km', 'mm')).toThrow(RangeError)
  })

  it('throws a RangeError below absolute zero', () => {
    expect(() => convertQuantity(-300, 'celsius', 'kelvin')).toThrow(RangeError)
    expect(() => convertQuantity(-273.16, 'celsius', 'fahrenheit')).toThrow(RangeError)
    expect(() => convertQuantity(-459.68, 'fahrenheit', 'celsius')).toThrow(RangeError)
    expect(() => convertQuantity(-0.01, 'kelvin', 'celsius')).toThrow(RangeError)
    expect(() => convertQuantity(-1, 'kelvin', 'kelvin')).toThrow(RangeError)
    expect(convertQuantity(-273.15, 'celsius', 'fahrenheit')).toBe(-459.67)
  })
})

describe('formatQuantity', () => {
  it('formats the examples of the documentation', () => {
    expect(formatQuantity(5, 'km')).toBe(`${LRI}5 km${PDI}`)
    expect(formatQuantity(5, 'km', { locale: 'ar' })).toBe(`${RLI}٥ كم${PDI}`)
    expect(formatQuantity(3, 'feddan', { locale: 'ar-EG' })).toBe(`${RLI}٣ أفدنة${PDI}`)
    expect(formatQuantity(11, 'feddan', { locale: 'ar-EG', numberingSystem: 'latn' })).toBe(`${RLI}11 فدانًا${PDI}`)
    expect(formatQuantity(-5, 'celsius', { locale: 'ar' })).toBe(`${RLI}${ALM}-٥°م${PDI}`)
  })

  it('uses Intl unit style for the sanctioned units', () => {
    const sanctioned: [UnitId, string][] = [
      ['mm', 'millimeter'], ['cm', 'centimeter'], ['m', 'meter'], ['km', 'kilometer'], ['in', 'inch'], ['ft', 'foot'], ['mi', 'mile'],
      ['g', 'gram'], ['kg', 'kilogram'], ['lb', 'pound'], ['ml', 'milliliter'], ['l', 'liter'], ['ha', 'hectare'],
      ['km/h', 'kilometer-per-hour'], ['m/s', 'meter-per-second'], ['mph', 'mile-per-hour'], ['celsius', 'celsius'], ['fahrenheit', 'fahrenheit'],
    ]
    for (const [unit, name] of sanctioned) {
      for (const unitDisplay of ['short', 'long', 'narrow'] as const) {
        for (const locale of ['en', 'ar-u-nu-latn', 'fr', 'de', 'he']) {
          const intl = new Intl.NumberFormat(locale, { style: 'unit', unit: name, unitDisplay, numberingSystem: 'latn' })
          for (const value of [0, 1, 2, 3, 11, 2.5, 1234.5678, -5]) {
            expect({ unit, locale, value, text: shown(value, unit, { locale, unitDisplay }) })
              .toEqual({ unit, locale, value, text: intl.format(value) })
          }
        }
      }
    }
  })

  it('defaults to the short display and the en locale', () => {
    expect(shown(5, 'km')).toBe('5 km')
    expect(shown(5, 'km', { unitDisplay: 'long' })).toBe('5 kilometers')
    expect(shown(1, 'km', { unitDisplay: 'long' })).toBe('1 kilometer')
    expect(shown(5, 'km', { unitDisplay: 'narrow' })).toBe('5km')
    expect(shown(21.5, 'celsius')).toBe('21.5°C')
    expect(shown(70, 'fahrenheit', { unitDisplay: 'long' })).toBe('70 degrees Fahrenheit')
    expect(shown(120, 'km/h')).toBe('120 km/h')
    expect(shown(5, 'km', { locale: '' })).toBe('5 km')
  })

  it('rounds and groups like Intl.NumberFormat', () => {
    expect(shown(1234.5678, 'km')).toBe('1,234.568 km')
    expect(shown(0.0004, 'km')).toBe('0 km')
    expect(shown(1234.5678, 'feddan')).toBe('1,234.568 feddans')
    expect(shown(1234.5, 'km', { locale: 'ar' })).toBe('١٬٢٣٤٫٥ كم')
    expect(shown(1234.5, 'feddan', { locale: 'ar' })).toBe('١٬٢٣٤٫٥ فدان')
    expect(shown(1234.5, 'km', { locale: 'de' })).toBe('1.234,5 km')
  })

  it('formats the units Intl does not have in English', () => {
    const rows: [UnitId, string, string, string, string][] = [
      ['mg', '1 mg', '5 mg', '1 milligram', '5 milligrams'],
      ['t', '1 t', '5 t', '1 tonne', '5 tonnes'],
      ['m2', '1 m²', '5 m²', '1 square meter', '5 square meters'],
      ['km2', '1 km²', '5 km²', '1 square kilometer', '5 square kilometers'],
      ['ft2', '1 sq ft', '5 sq ft', '1 square foot', '5 square feet'],
      ['kelvin', '1 K', '5 K', '1 kelvin', '5 kelvins'],
      ['feddan', '1 feddan', '5 feddans', '1 feddan', '5 feddans'],
      ['dunam', '1 dunam', '5 dunams', '1 dunam', '5 dunams'],
    ]
    for (const [unit, one, five, longOne, longFive] of rows) {
      expect(shown(1, unit)).toBe(one)
      expect(shown(5, unit)).toBe(five)
      expect(shown(5, unit, { unitDisplay: 'narrow' })).toBe(five)
      expect(shown(1, unit, { unitDisplay: 'long' })).toBe(longOne)
      expect(shown(5, unit, { unitDisplay: 'long' })).toBe(longFive)
      expect(shown(-1, unit, { unitDisplay: 'long' })).toBe(`-${longOne}`)
      expect(shown(0, unit, { unitDisplay: 'long' })).toBe(longFive.replace('5', '0'))
      expect(shown(1.5, unit, { unitDisplay: 'long' })).toBe(longFive.replace('5', '1.5'))
      // Every other locale gets the English names, with its own number.
      expect(shown(2.5, unit, { locale: 'fr', unitDisplay: 'long' })).toBe(longFive.replace('5', '2,5'))
    }
  })

  it('uses all six Arabic plural forms for the units Intl does not have', () => {
    const rows: [UnitId, string, string, string, string][] = [
      ['mg', 'مليغرام', 'مليغرامان', 'مليغرامات', 'مليغرامًا'],
      ['t', 'طن', 'طنان', 'أطنان', 'طنًا'],
      ['m2', 'متر مربع', 'متران مربعان', 'أمتار مربعة', 'مترًا مربعًا'],
      ['km2', 'كيلومتر مربع', 'كيلومتران مربعان', 'كيلومترات مربعة', 'كيلومترًا مربعًا'],
      ['ft2', 'قدم مربعة', 'قدمان مربعتان', 'أقدام مربعة', 'قدمًا مربعة'],
      ['feddan', 'فدان', 'فدانان', 'أفدنة', 'فدانًا'],
      ['dunam', 'دونم', 'دونمان', 'دونمات', 'دونمًا'],
    ]
    const ar = { locale: 'ar', unitDisplay: 'long' } as const
    for (const [unit, one, two, few, many] of rows) {
      expect(shown(0, unit, ar)).toBe(`٠ ${one}`) // zero
      expect(shown(1, unit, ar)).toBe(one) // one
      expect(shown(2, unit, ar)).toBe(two) // two
      expect(shown(3, unit, ar)).toBe(`٣ ${few}`) // few
      expect(shown(10, unit, ar)).toBe(`١٠ ${few}`)
      expect(shown(11, unit, ar)).toBe(`١١ ${many}`) // many
      expect(shown(99, unit, ar)).toBe(`٩٩ ${many}`)
      expect(shown(100, unit, ar)).toBe(`١٠٠ ${one}`) // other
      expect(shown(102, unit, ar)).toBe(`١٠٢ ${one}`)
      expect(shown(103, unit, ar)).toBe(`١٠٣ ${few}`)
      expect(shown(111, unit, ar)).toBe(`١١١ ${many}`)
      expect(shown(1.5, unit, ar)).toBe(`١٫٥ ${one}`)
    }
  })

  it('uses the Arabic symbol in the short display when there is one', () => {
    const ar = { locale: 'ar' }
    expect(shown(5, 'mg', ar)).toBe('٥ ملغ')
    expect(shown(1, 'mg', ar)).toBe('١ ملغ')
    expect(shown(5, 'm2', ar)).toBe('٥ م²')
    expect(shown(2, 'km2', ar)).toBe('٢ كم²')
    expect(shown(5, 'ft2', ar)).toBe('٥ قدم²')
    // No symbol: the name, with its plural forms.
    expect(shown(5, 't', ar)).toBe('٥ أطنان')
    expect(shown(2, 'feddan', ar)).toBe('فدانان')
    expect(shown(12, 'dunam', ar)).toBe('١٢ دونمًا')
    // The kelvin has one form and always its number.
    for (const unitDisplay of ['short', 'long'] as const) {
      expect(shown(1, 'kelvin', { locale: 'ar', unitDisplay })).toBe('١ كلفن')
      expect(shown(2, 'kelvin', { locale: 'ar', unitDisplay })).toBe('٢ كلفن')
      expect(shown(300, 'kelvin', { locale: 'ar', unitDisplay })).toBe('٣٠٠ كلفن')
    }
  })

  it('never loses the minus sign of minus one and minus two in Arabic', () => {
    const ar = { locale: 'ar', unitDisplay: 'long' } as const
    // Intl writes `متر` for both one and minus one.
    expect(shown(1, 'm', ar)).toBe('متر')
    expect(shown(-1, 'm', ar)).toBe(`${ALM}-١ متر`)
    expect(shown(2, 'mi', ar)).toBe('ميلان')
    expect(shown(-2, 'mi', ar)).toBe(`${ALM}-٢ ميل`)
    expect(shown(-2, 'lb', ar)).toBe(`${ALM}-٢ رطل`)
    expect(shown(-1, 'l', { locale: 'ar', numberingSystem: 'latn' })).toBe(`${LRM}-1 لتر`)
    expect(shown(-1, 'feddan', ar)).toBe(`${ALM}-١ فدان`)
    expect(shown(-2, 'feddan', ar)).toBe(`${ALM}-٢ فدان`)
    expect(shown(-3, 'feddan', ar)).toBe(`${ALM}-٣ أفدنة`)
    expect(shown(-2, 'm2', ar)).toBe(`${ALM}-٢ متر مربع`)
    for (const unit of UNITS) {
      for (const unitDisplay of ['short', 'long'] as const) {
        for (const value of [-1, -2, -0.5, -11]) {
          const text = shown(value, unit, { locale: 'ar', unitDisplay })
          expect({ unit, value, signed: text.includes('-'), digits: /[٠-٩]/.test(text) }).toEqual({ unit, value, signed: true, digits: true })
        }
      }
    }
  })

  it('writes Arabic-Indic digits for Arabic locales, as pageLabel() does', () => {
    for (const locale of ['ar', 'ar-EG', 'ar-SA', 'ar-MA', 'ar-AE', 'AR', 'ar_EG']) {
      expect(shown(25, 'km', { locale })).toBe('٢٥ كم')
      expect(shown(25, 'feddan', { locale })).toBe('٢٥ فدانًا')
    }
    for (const locale of ['en', 'en-GB', 'de', 'he']) {
      expect(shown(25, 'km', { locale })).toMatch(/^25 /)
      expect(shown(25, 'feddan', { locale })).toBe('25 feddans')
    }
  })

  it('lets numberingSystem and a -u-nu- extension choose the digits', () => {
    expect(shown(25, 'km', { locale: 'ar', numberingSystem: 'latn' })).toBe('25 كم')
    expect(shown(25, 'feddan', { locale: 'ar', numberingSystem: 'latn' })).toBe('25 فدانًا')
    expect(shown(25, 'km', { locale: 'en', numberingSystem: 'arab' })).toBe('٢٥ km')
    expect(shown(25, 'km', { locale: 'fa', numberingSystem: 'arabext' })).toMatch(/^۲۵/)
    expect(shown(25, 'km', { locale: 'ar-u-nu-latn' })).toBe('25 كم')
    expect(shown(25, 'feddan', { locale: 'ar-EG-u-nu-latn' })).toBe('25 فدانًا')
    // The extension wins over the option.
    expect(shown(25, 'km', { locale: 'ar-u-nu-latn', numberingSystem: 'arab' })).toBe('25 كم')
    expect(shown(25, 'm2', { locale: 'en-u-nu-arab', numberingSystem: 'latn' })).toBe('٢٥ m²')
  })

  it('wraps the result in an isolate of its own direction', () => {
    for (const unit of UNITS) {
      for (const value of [1, 2, 5, -5]) {
        const ar = formatQuantity(value, unit, { locale: 'ar' })
        expect(ar.startsWith(RLI) && ar.endsWith(PDI)).toBe(true)
        expect(stripBidiControls(ar.slice(1, -1))).not.toBe('')
        const en = formatQuantity(value, unit)
        expect(en.startsWith(LRI) && en.endsWith(PDI)).toBe(true)
      }
    }
    // Arabic-Indic digits and the Arabic letter mark are not letters.
    expect(formatQuantity(-5, 'km', { locale: 'en', numberingSystem: 'arab' })).toBe(`${LRI}${ALM}-٥ km${PDI}`)
    // Arabic text with Western digits is still right to left.
    expect(formatQuantity(-5, 'km', { locale: 'ar', numberingSystem: 'latn' })).toBe(`${RLI}${LRM}-5 كم${PDI}`)
    expect(formatQuantity(5, 'km', { locale: 'he', unitDisplay: 'long' }).startsWith(RLI)).toBe(true)
    expect(formatQuantity(5, 'km', { locale: 'fa', unitDisplay: 'long' }).startsWith(RLI)).toBe(true)
  })

  it('returns an empty string for a value that is not a finite number', () => {
    for (const value of [Number.NaN, Infinity, -Infinity, '5', null, undefined]) {
      expect(formatQuantity(value as never, 'km')).toBe('')
      expect(formatQuantity(value as never, 'feddan', { locale: 'ar' })).toBe('')
    }
  })

  it('throws a RangeError for an unknown unit', () => {
    for (const unit of ['parsec', '', 'KM', 'constructor', '__proto__', 'toString', 'h', 's', null, undefined]) {
      expect(() => formatQuantity(5, unit as never)).toThrow(RangeError)
    }
    expect(() => formatQuantity(5, 'parsec' as never)).toThrow('formatQuantity: unknown unit parsec')
  })

  it('formats zero', () => {
    expect(shown(0, 'km')).toBe('0 km')
    expect(shown(0, 'km', { locale: 'ar' })).toBe('٠ كم')
    expect(shown(0, 'feddan', { locale: 'ar' })).toBe('٠ فدان')
    expect(shown(0, 'celsius', { locale: 'ar' })).toBe('٠°م')
  })
})

describe('parseQuantity(formatQuantity(x))', () => {
  const values = [0, 1, 2, 3, 10, 11, 99, 100, 101, 102, 1.5, 0.25, 1234.5, 1234567, -1, -2, -5, -12.5]

  it.each(['ar', 'en', 'ar-EG', 'ar-SA', 'ar-u-nu-latn', 'en-GB', 'en-US'])('reads every unit back in %s', (locale) => {
    let checked = 0
    for (const unit of UNITS) {
      for (const unitDisplay of ['short', 'long'] as const) {
        for (const value of values) {
          if (unit === 'kelvin' && value < 0) continue
          const text = formatQuantity(value, unit, { locale, unitDisplay })
          expect({ text, back: parseQuantity(text) })
            .toEqual({ text, back: { ok: true, value, unit, dimension: UNIT_DIMENSIONS[unit] } })
          // Without the isolate too, as when the text is pasted.
          expect(parseQuantity(stripBidiControls(text))).toEqual({ ok: true, value, unit, dimension: UNIT_DIMENSIONS[unit] })
          checked++
        }
      }
    }
    expect(checked).toBe(26 * 2 * values.length - 2 * 4)
  })

  it('reads a converted value back as it is shown', () => {
    const text = formatQuantity(convertQuantity(5, 'km', 'mi'), 'mi', { locale: 'ar-EG' })
    expect(text).toBe(`${RLI}٣٫١٠٧ ميل${PDI}`)
    expect(parseQuantity(text)).toEqual({ ok: true, value: 3.107, unit: 'mi', dimension: 'length' })
  })
})
