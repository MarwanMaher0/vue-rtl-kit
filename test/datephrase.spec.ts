// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { parseArabicDatePhrase as parse } from '../src/datephrase'
import type { ArabicDatePhraseOptions } from '../src/datephrase'

const options = { now: new Date('2024-01-31T12:00:00Z'), timeZone: 'UTC' }

function read(phrase: string, overrides?: ArabicDatePhraseOptions) {
  const result = parse(phrase, { ...options, ...overrides })
  expect(result.ok, phrase).toBe(true)
  if (!result.ok) throw new Error(`No match: ${phrase}`)
  return result
}

describe('Arabic date phrases', () => {
  it.each(['guide', 'ar/guide'])('parses every example in site/%s/date-phrases.md', async (guide) => {
    const markdown = await readFile(new URL(`../site/${guide}/date-phrases.md`, import.meta.url), 'utf8')
    const hijriSection = markdown.indexOf('{#hijri}')
    const rows = [...markdown.matchAll(/^\| `([^`]+)` \| `(day|time|range)` \| `([^`]+)` \| `([^`]+)` \|$/gm)]
    expect(hijriSection).toBeGreaterThan(0)
    expect(rows.length).toBeGreaterThan(100)
    for (const { 1: phrase, 2: precision, 3: start, 4: end, index } of rows) {
      const result = read(phrase!, { now: new Date('2025-01-15T10:00:00Z'), hijri: index! > hijriSection })
      expect(result, phrase).toEqual({
        ok: true,
        date: new Date(start!),
        end: end === 'null' ? null : new Date(end!),
        precision,
        matched: phrase,
        rest: '',
      })
    }
  })
  it.each([
    ['بعد أُسْبُوعَيْن', '2024-02-14'],
    ['خلال ۰۳ أيام', '2024-02-03'],
    ['بعد شَهــرٍ', '2024-02-29'],
    ['بعد شهرين', '2024-03-31'],
    ['بعد أحد عشر يومًا', '2024-02-11'],
    ['بعد واحد وعشرين يومًا', '2024-02-21'],
    ['بعد اثنين و ثلاثين يومًا', '2024-03-03'],
    ['بعد ثماني أسابيع', '2024-03-27'],
    ['في يوم الخميس', '2024-02-01'],
    ['أوّل الشهر', '2024-01-01'],
    ['آخِر الشهر', '2024-01-31'],
  ])('reads %s at local midnight', (phrase, iso) => {
    expect(read(phrase)).toMatchObject({ date: new Date(`${iso}T00:00:00Z`), end: null, precision: 'day' })
  })

  it('changes weekday and week boundaries with weekStart', () => {
    const now = new Date('2024-03-03T12:00:00Z')
    expect(read('هذا الاثنين', { now }).date.toISOString()).toBe('2024-02-26T00:00:00.000Z')
    expect(read('هذا الاثنين', { now, weekStart: 0 }).date.toISOString()).toBe('2024-03-04T00:00:00.000Z')
    expect(read('آخر الأسبوع', { now, weekStart: 6 }).date.toISOString()).toBe('2024-03-08T00:00:00.000Z')
    expect(read('أول الأسبوع', { now, weekStart: 6 }).date.toISOString()).toBe('2024-03-02T00:00:00.000Z')
  })

  it('uses wall dates and clocks in the requested zone across local midnight and DST', () => {
    const now = new Date('2024-03-10T04:59:59Z')
    const timeZone = 'America/New_York'
    expect(read('اليوم', { now, timeZone }).date.toISOString()).toBe('2024-03-09T05:00:00.000Z')
    expect(read('غدا الساعة ٢:٣٠ صباحًا', { now, timeZone }).date.toISOString()).toBe('2024-03-10T07:30:00.000Z')
    expect(read('بعد غد الساعة ٢:٣٠ صباحًا', { now, timeZone }).date.toISOString()).toBe('2024-03-11T06:30:00.000Z')
    expect(read('اليوم ١:٣٠ صباحًا', { now: new Date('2024-11-03T12:00:00Z'), timeZone }).date.toISOString()).toBe('2024-11-03T05:30:00.000Z')
    expect(read('آخر الشهر', { now: new Date('2024-02-29T22:00:00Z'), timeZone: 'Asia/Riyadh' }).date.toISOString()).toBe('2024-03-30T21:00:00.000Z')
    expect(read('آخر الشهر', { now: new Date('2024-02-29T22:00:00Z') }).date.toISOString()).toBe('2024-02-29T00:00:00.000Z')
    expect(read('بعد شهر', { now: new Date('2023-01-31T12:00:00Z') }).date.toISOString()).toBe('2023-02-28T00:00:00.000Z')
  })

  it('gates dialectal vocabulary independently', () => {
    const phrases = { msa: 'غداً', eg: 'النهارده', gulf: 'عقب باجر' } as const
    for (const dialect of ['msa', 'eg', 'gulf'] as const) {
      for (const [list, phrase] of Object.entries(phrases)) {
        expect(parse(phrase, { ...options, dialects: [dialect] }).ok).toBe(list === dialect)
      }
      expect(parse('يوم الخميس', { ...options, dialects: [dialect] }).ok).toBe(true)
    }
    expect(parse('بعد تلات أيام', { ...options, dialects: ['gulf'] })).toEqual({ ok: false })
    expect(parse('عقب أسبوعين', { ...options, dialects: ['eg'] })).toEqual({ ok: false })
  })

  it.each([
    ['الساعة ٩ ونص الصبح', '09:30'],
    ['الساعة ٩ و نص صباحًا', '09:30'],
    ['الساعة ۹ وربع صباحًا', '09:15'],
    ['الساعة ٩ و ربع صباحًا', '09:15'],
    ['الساعة ٩ إلا ربع صباحًا', '08:45'],
    ['الساعة ٩ و ۲۰ دقيقة صباحًا', '09:20'],
    ['الساعة ٩ وعشرين دقيقة صباحًا', '09:20'],
    ['الساعة ١٢ إلا ربع مساءً', '11:45'],
  ])('consumes the full colloquial time %s and preserves surrounding text', (phrase, time) => {
    expect(read(`موعدنا ${phrase} في المكتب`)).toEqual({
      ok: true, date: new Date(`2024-01-31T${time}:00Z`), end: null, precision: 'time',
      matched: phrase, rest: 'موعدنا في المكتب',
    })
  })

  it('accepts Gulf bukra spellings, yesterday, tonight and bare asr', () => {
    const dialects = ['gulf'] as const
    for (const word of ['بكرا', 'بكرة', 'بكره']) {
      expect(read(word, { dialects }).date.toISOString()).toBe('2024-02-01T00:00:00.000Z')
    }
    expect(read('البارحة', { dialects }).date.toISOString()).toBe('2024-01-30T00:00:00.000Z')
    expect(read('الليلة', { dialects })).toMatchObject({ date: new Date('2024-01-31T21:00:00Z'), end: new Date('2024-02-01T06:00:00Z'), precision: 'range' })
    expect(read('عصر', { dialects })).toMatchObject({ date: new Date('2024-01-31T15:00:00Z'), end: new Date('2024-01-31T18:00:00Z'), precision: 'range' })
  })

  it('preserves original text, including marks and digits, in matched and rest', () => {
    const phrase = 'بُكْـرَة\t السّاعة ۵:٣٠ م'
    expect(read(`  اجتماع  ${phrase}، فرع الجيزةـ  `)).toEqual({
      ok: true,
      date: new Date('2024-02-01T17:30:00Z'),
      end: null,
      precision: 'time',
      matched: phrase,
      rest: 'اجتماع ، فرع الجيزةـ',
    })
    expect(read('🔥 الخميس الجـَاي عند ٥ العصر!').matched).toBe('الخميس الجـَاي عند ٥ العصر')
    expect(read('أمس، أو غدًا').rest).toBe('، أو غدًا')
    expect(read('الاثنيْن الماضِی').rest).toBe('')
  })

  it('keeps Hijri opt-in and converts the selected zone’s Hijri year', () => {
    expect(parse('رمضان', options)).toEqual({ ok: false })
    expect(read('١ رمضان ١٤٤٥ الساعة ۵ م', { hijri: true, timeZone: 'Asia/Riyadh' })).toMatchObject({
      date: new Date('2024-03-11T14:00:00Z'), precision: 'time', end: null,
    })
    expect(read('شهر مُحَرَّم', { hijri: true, now: new Date('2024-07-06T22:00:00Z'), timeZone: 'Asia/Riyadh' })).toMatchObject({
      date: new Date('2024-07-06T21:00:00Z'), precision: 'range',
    })
    expect(parse('٣٠ شعبان ١٤٤٥', { ...options, hijri: true })).toEqual({ ok: false })
  })

  it('rejects junk, incomplete words, bad clocks, invalid options, and out-of-range dates', () => {
    for (const text of ['', 'abc', 'ـَ ', 'المكتبة الكبرى', 'خميسيات', 'الأمسيات', 'أمس123', 'بعد أيام', 'الساعة ٢٥:٣٠', '١٣ مساءً', 'الساعة ٥:٩٩ م', 'بعد 999999999 شهر']) {
      expect(parse(text, options), text).toEqual({ ok: false })
    }
    expect(parse('اليوم', { ...options, timeZone: 'Invalid/Zone' })).toEqual({ ok: false })
    expect(parse('اليوم', { now: new Date(NaN) })).toEqual({ ok: false })
    expect(parse(null as unknown as string, options)).toEqual({ ok: false })
  })
})
