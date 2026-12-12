import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { formatTimeOfDay, parseTimeInput, stepTime } from '../src'
import type { ParseTimeInputOptions, ParseTimeInputResult } from '../src'

const FSI = '\u2068'
const PDI = '\u2069'

function time(hour: number, minute: number, second = 0, text24?: string): ParseTimeInputResult {
  const pad = (n: number) => String(n).padStart(2, '0')
  return { ok: true, hour, minute, second, text24: text24 ?? `${pad(hour)}:${pad(minute)}` }
}

function parse(text: string, options?: ParseTimeInputOptions): ParseTimeInputResult {
  return parseTimeInput(text, options)
}

describe('parseTimeInput', () => {
  it('reads the Arabic text from the issue: ٣:٣٠ م with an ASCII colon and space', () => {
    expect(parse('\u0663\u003A\u0663\u0660\u0020\u0645')).toEqual(time(15, 30))
  })

  it('reads 24-hour, compact and dotted times', () => {
    expect(parse('15:30')).toEqual(time(15, 30))
    expect(parse('3:30')).toEqual(time(3, 30))
    expect(parse('03:30')).toEqual(time(3, 30))
    expect(parse('330')).toEqual(time(3, 30))
    expect(parse('0930')).toEqual(time(9, 30))
    expect(parse('1530')).toEqual(time(15, 30))
    expect(parse('3.30')).toEqual(time(3, 30))
    expect(parse('3 . 30')).toEqual(time(3, 30))
    expect(parse('٣٫٣٠')).toEqual(time(3, 30))
    expect(parse('7')).toEqual(time(7, 0))
    expect(parse('0')).toEqual(time(0, 0))
    expect(parse('000')).toEqual(time(0, 0))
    expect(parse('23:59')).toEqual(time(23, 59))
  })

  it('reads Arabic-Indic, Persian and mixed digit sets', () => {
    expect(parse('١٥:٣٠')).toEqual(time(15, 30))
    expect(parse('۱۵:۳۰')).toEqual(time(15, 30))
    expect(parse('٣٣٠')).toEqual(time(3, 30))
    // Digits from different sets are still digits: an Arabic keyboard with a Latin numpad.
    expect(parse('١5:٣0')).toEqual(time(15, 30))
    expect(parse('۳:٣0 م')).toEqual(time(15, 30))
  })

  it('removes bidi controls and reads NBSP and narrow NBSP as spaces', () => {
    expect(parse('\u2068٣:٣٠\u00A0م\u2069')).toEqual(time(15, 30))
    expect(parse('\u202B٣:٣٠ م\u202C')).toEqual(time(15, 30))
    expect(parse('\u200F٣:٣٠\u200F م')).toEqual(time(15, 30))
    expect(parse('3:30\u202FPM')).toEqual(time(15, 30))
    expect(parse('  3:30\u00A0\u00A0pm  ')).toEqual(time(15, 30))
    expect(parse('\u061C١٢:٠٥ ص')).toEqual(time(0, 5))
  })

  it('reads AM and PM with or without dots, in any case, attached or spaced', () => {
    for (const marker of ['am', 'AM', 'a.m.', 'A.M.', 'a.m', 'am.', 'a. m.']) {
      expect({ marker, result: parse(`3:30 ${marker}`) }).toEqual({ marker, result: time(3, 30) })
    }
    for (const marker of ['pm', 'PM', 'p.m.', 'P.M', 'Pm']) {
      expect({ marker, result: parse(`3:30 ${marker}`) }).toEqual({ marker, result: time(15, 30) })
    }
    expect(parse('3pm')).toEqual(time(15, 0))
    expect(parse('330pm')).toEqual(time(15, 30))
    expect(parse('3.30p.m.')).toEqual(time(15, 30))
    expect(parse('٣:٣٠ص')).toEqual(time(3, 30))
    expect(parse('٣:٣٠م')).toEqual(time(15, 30))
  })

  it('maps 12 AM to 00 and 12 PM to 12', () => {
    expect(parse('12 AM')).toEqual(time(0, 0))
    expect(parse('12:30 am')).toEqual(time(0, 30))
    expect(parse('12 PM')).toEqual(time(12, 0))
    expect(parse('12:30 م')).toEqual(time(12, 30))
    expect(parse('١٢:٠٥ ص')).toEqual(time(0, 5))
    // The h11 clock some locales use writes noon as 0 PM.
    expect(parse('0:30 PM')).toEqual(time(12, 30))
    expect(parse('0:30 ص')).toEqual(time(0, 30))
  })

  it('reads English and Arabic period words from morning to night', () => {
    expect(parse('7 in the morning')).toEqual(time(7, 0))
    expect(parse('7 morning')).toEqual(time(7, 0))
    expect(parse('12 noon')).toEqual(time(12, 0))
    expect(parse('3 in the afternoon')).toEqual(time(15, 0))
    expect(parse('8 in the evening')).toEqual(time(20, 0))
    expect(parse('9 at night')).toEqual(time(21, 0))
    expect(parse('12 midnight')).toEqual(time(0, 0))
    expect(parse('٧ صباحًا')).toEqual(time(7, 0))
    expect(parse('٧ صباحاً')).toEqual(time(7, 0))
    expect(parse('٧:٣٠ الصبح')).toEqual(time(7, 30))
    expect(parse('٥ فجرًا')).toEqual(time(5, 0))
    expect(parse('١٢ ظهرًا')).toEqual(time(12, 0))
    expect(parse('١ ظهرًا')).toEqual(time(13, 0))
    expect(parse('١١ ظهرًا')).toEqual(time(11, 0))
    expect(parse('٣ عصرًا')).toEqual(time(15, 0))
    expect(parse('٢ بعد الظهر')).toEqual(time(14, 0))
    expect(parse('٨ مساءً')).toEqual(time(20, 0))
    expect(parse('٨ مساءاً')).toEqual(time(20, 0))
    expect(parse('٨ المسا')).toEqual({ ok: false, reason: 'syntax' })
    expect(parse('٨ مسا')).toEqual(time(20, 0))
    expect(parse('١٠ ليلًا')).toEqual(time(22, 0))
    expect(parse('٩ بالليل')).toEqual(time(21, 0))
    expect(parse('٨ مـسـاءً')).toEqual(time(20, 0))
  })

  it('reads night with 12 or 1–5 as early morning', () => {
    expect(parse('١٢ ليلًا')).toEqual(time(0, 0))
    expect(parse('١ ليلًا')).toEqual(time(1, 0))
    expect(parse('٣:١٥ الليل')).toEqual(time(3, 15))
    expect(parse('5 at night')).toEqual(time(5, 0))
    expect(parse('6 at night')).toEqual(time(18, 0))
    expect(parse('11 at night')).toEqual(time(23, 0))
  })

  it('rejects a marker on an hour above 12 as out of range', () => {
    expect(parse('13 PM')).toEqual({ ok: false, reason: 'range' })
    expect(parse('13:00 am')).toEqual({ ok: false, reason: 'range' })
    expect(parse('١٥:٣٠ م')).toEqual({ ok: false, reason: 'range' })
    expect(parse('20 مساءً')).toEqual({ ok: false, reason: 'range' })
  })

  it('rejects minutes and seconds above 59 and hours above 23 as out of range', () => {
    expect(parse('10:60')).toEqual({ ok: false, reason: 'range' })
    expect(parse('١٠:٦٠')).toEqual({ ok: false, reason: 'range' })
    expect(parse('1060')).toEqual({ ok: false, reason: 'range' })
    expect(parse('25:00')).toEqual({ ok: false, reason: 'range' })
    expect(parse('99')).toEqual({ ok: false, reason: 'range' })
    expect(parse('10:30:60', { allowSeconds: true })).toEqual({ ok: false, reason: 'range' })
  })

  it('accepts 24:00 only with allowEndOfDay', () => {
    expect(parse('24:00')).toEqual({ ok: false, reason: 'range' })
    expect(parse('24:00', { allowEndOfDay: true })).toEqual(time(24, 0))
    expect(parse('2400', { allowEndOfDay: true })).toEqual(time(24, 0))
    expect(parse('24', { allowEndOfDay: true })).toEqual(time(24, 0))
    expect(parse('24:00:00', { allowEndOfDay: true, allowSeconds: true })).toEqual(time(24, 0, 0, '24:00:00'))
    expect(parse('24:01', { allowEndOfDay: true })).toEqual({ ok: false, reason: 'range' })
    expect(parse('24:00:01', { allowEndOfDay: true, allowSeconds: true })).toEqual({ ok: false, reason: 'range' })
  })

  it('accepts seconds only with allowSeconds', () => {
    expect(parse('15:30:45')).toEqual({ ok: false, reason: 'syntax' })
    expect(parse('153045')).toEqual({ ok: false, reason: 'syntax' })
    expect(parse('15:30:45', { allowSeconds: true })).toEqual(time(15, 30, 45, '15:30:45'))
    expect(parse('١٥:٣٠:٤٥', { allowSeconds: true })).toEqual(time(15, 30, 45, '15:30:45'))
    expect(parse('153045', { allowSeconds: true })).toEqual(time(15, 30, 45, '15:30:45'))
    expect(parse('93045', { allowSeconds: true })).toEqual(time(9, 30, 45, '09:30:45'))
    expect(parse('3:30:05 pm', { allowSeconds: true })).toEqual(time(15, 30, 5, '15:30:05'))
    expect(parse('15:30', { allowSeconds: true })).toEqual(time(15, 30))
  })

  it('reads a bare hour under hour12 with defaultMeridiem, or reports it as ambiguous', () => {
    expect(parse('3', { hour12: true })).toEqual({ ok: false, reason: 'ambiguous' })
    expect(parse('3:30', { hour12: true })).toEqual({ ok: false, reason: 'ambiguous' })
    expect(parse('12', { hour12: true })).toEqual({ ok: false, reason: 'ambiguous' })
    expect(parse('3', { hour12: true, defaultMeridiem: 'pm' })).toEqual(time(15, 0))
    expect(parse('3:30', { hour12: true, defaultMeridiem: 'am' })).toEqual(time(3, 30))
    expect(parse('12', { hour12: true, defaultMeridiem: 'am' })).toEqual(time(0, 0))
    expect(parse('12', { hour12: true, defaultMeridiem: 'pm' })).toEqual(time(12, 0))
    // A marker wins over the default.
    expect(parse('3 am', { hour12: true, defaultMeridiem: 'pm' })).toEqual(time(3, 0))
    // Hours 0 and 13–23 are unambiguous and ignore hour12.
    expect(parse('15:30', { hour12: true })).toEqual(time(15, 30))
    expect(parse('0:15', { hour12: true })).toEqual(time(0, 15))
    expect(parse('23', { hour12: true })).toEqual(time(23, 0))
    // Range is checked before ambiguity.
    expect(parse('10:60', { hour12: true })).toEqual({ ok: false, reason: 'range' })
    // An unknown default is no default.
    expect(parse('3', { hour12: true, defaultMeridiem: 'noon' as never })).toEqual({ ok: false, reason: 'ambiguous' })
  })

  it('reports empty text', () => {
    for (const text of ['', '   ', '\u00A0', '\u202F', '\u2068\u2069', '\u200F']) {
      expect({ text, result: parse(text) }).toEqual({ text, result: { ok: false, reason: 'empty' } })
    }
  })

  it('reports anything else as a syntax error', () => {
    for (const text of [':', '٫', '.', ' : ', '3:', ':30', '3:5', '3:300', '12345', '1234567', '3 30', 'pm', 'م', 'مساءً',
      'noon', 'abc', '3:30 xm', '3:30 pm pm', '3::30', '3:30:', '١٢٣:٠٠', '-3:30', '+3', '3,30', '3h30', '３:３０', 'الساعة ٣']) {
      expect({ text, result: parse(text) }).toEqual({ text, result: { ok: false, reason: 'syntax' } })
    }
  })

  it('never throws, whatever it is given', () => {
    const hostile = { toString() { throw new Error('boom') } }
    expect(parseTimeInput(hostile as never)).toEqual({ ok: false, reason: 'syntax' })
    expect(parseTimeInput(null as never)).toEqual({ ok: false, reason: 'empty' })
    expect(parseTimeInput(undefined as never)).toEqual({ ok: false, reason: 'empty' })
    expect(parseTimeInput(330 as never)).toEqual(time(3, 30))
    expect(parseTimeInput('3:30', null as never)).toEqual(time(3, 30))
  })
})

describe('formatTimeOfDay', () => {
  it('uses the locale hour cycle and wraps the result in FSI … PDI by default', () => {
    const en = formatTimeOfDay({ hour: 15, minute: 30 }, { isolate: false })
    expect(en.replace(/\s/u, ' ')).toBe('3:30 PM')
    expect(formatTimeOfDay({ hour: 15, minute: 30 })).toBe(`${FSI}${en}${PDI}`)
    expect(formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar', isolate: false })).toBe('٣:٣٠ م')
    expect(formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar-MA', isolate: false })).toBe('١٥:٣٠')
    expect(formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'en-GB', isolate: false })).toBe('15:30')
    expect(formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar' })).toBe(`${FSI}٣:٣٠ م${PDI}`)
  })

  it('uses Arabic-Indic digits for Arabic locales unless the tag asks for another numbering system', () => {
    expect(formatTimeOfDay({ hour: 9, minute: 5 }, { locale: 'ar-MA', isolate: false })).toBe('٩:٠٥')
    expect(formatTimeOfDay({ hour: 9, minute: 5 }, { locale: 'ar-MA-u-nu-latn', isolate: false })).toBe('9:05')
    expect(formatTimeOfDay({ hour: 9, minute: 5 }, { locale: 'ar_EG', isolate: false })).toBe('٩:٠٥ ص')
    expect(formatTimeOfDay({ hour: 9, minute: 5 }, { locale: 'ar', numberingSystem: 'latn', isolate: false })).toBe('9:05 ص')
    expect(formatTimeOfDay({ hour: 9, minute: 5 }, { locale: 'en-u-nu-arab', hour12: false, isolate: false })).toBe('٠٩:٠٥')
    expect(formatTimeOfDay({ hour: 9, minute: 5 }, { locale: 'fa', isolate: false })).toBe('9:05')
  })

  it('forces a 12-hour or 24-hour clock with hour12', () => {
    expect(formatTimeOfDay({ hour: 0, minute: 5 }, { locale: 'en', hour12: false, isolate: false })).toBe('00:05')
    expect(formatTimeOfDay({ hour: 0, minute: 5 }, { locale: 'ar', hour12: false, isolate: false })).toBe('٠٠:٠٥')
    expect(formatTimeOfDay({ hour: 0, minute: 5 }, { locale: 'ar-MA', hour12: true, isolate: false })).toBe('١٢:٠٥ ص')
    expect(formatTimeOfDay({ hour: 12, minute: 0 }, { locale: 'ar-MA', hour12: true, isolate: false })).toBe('١٢:٠٠ م')
  })

  it('shows seconds only when they are given', () => {
    expect(formatTimeOfDay({ hour: 15, minute: 30, second: 0 }, { locale: 'ar-MA', isolate: false })).toBe('١٥:٣٠:٠٠')
    expect(formatTimeOfDay({ hour: 15, minute: 30, second: 7 }, { locale: 'en-GB', isolate: false })).toBe('15:30:07')
  })

  it('writes 24:00 on a 24-hour clock in the locale digits', () => {
    expect(formatTimeOfDay({ hour: 24, minute: 0 }, { locale: 'ar', isolate: false })).toBe('٢٤:٠٠')
    expect(formatTimeOfDay({ hour: 24, minute: 0 }, { locale: 'en', isolate: false })).toBe('24:00')
    expect(formatTimeOfDay({ hour: 24, minute: 0, second: 0 }, { locale: 'en-GB', isolate: false })).toBe('24:00:00')
    expect(formatTimeOfDay({ hour: 24, minute: 0 }, { locale: 'ar-MA' })).toBe(`${FSI}٢٤:٠٠${PDI}`)
  })

  it('accepts a direction for the isolate', () => {
    expect(formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'en-GB', isolate: 'ltr' })).toBe('\u206615:30\u2069')
    expect(formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar', isolate: 'rtl' })).toBe('\u2067٣:٣٠ م\u2069')
  })

  it('returns an empty string for an invalid time', () => {
    for (const bad of [
      { hour: 25, minute: 0 }, { hour: -1, minute: 0 }, { hour: 3.5, minute: 0 }, { hour: 3, minute: 60 },
      { hour: 3, minute: 0, second: 60 }, { hour: Number.NaN, minute: 0 }, { hour: 24, minute: 1 },
      { hour: 24, minute: 0, second: 1 }, { hour: '3', minute: 0 }, null, undefined,
    ]) {
      expect({ bad, text: formatTimeOfDay(bad as never) }).toEqual({ bad, text: '' })
    }
  })

  it('keeps its formatter cache bounded while switching between many locales', () => {
    const locales = ['ar', 'ar-EG', 'ar-SA', 'ar-MA', 'ar-DZ', 'ar-TN', 'ar-AE', 'ar-KW', 'ar-QA', 'ar-BH', 'ar-OM', 'ar-JO',
      'ar-LB', 'ar-SY', 'ar-IQ', 'ar-YE', 'ar-LY', 'ar-SD', 'en', 'en-GB', 'en-US', 'en-AU', 'en-IN', 'fr', 'de', 'es',
      'it', 'nl', 'tr', 'ur', 'he', 'fa', 'ps', 'ku']
    for (let round = 0; round < 2; round++) {
      for (const locale of locales) {
        const text = formatTimeOfDay({ hour: 15, minute: 30 }, { locale, hour12: false, isolate: false })
        expect({ locale, result: parseTimeInput(text) }).toMatchObject({ locale, result: { ok: true, hour: 15, minute: 30 } })
      }
    }
  })

  it('falls back to English for an unusable locale tag', () => {
    expect(formatTimeOfDay({ hour: 15, minute: 30 }, { locale: '', isolate: false })).toBe(formatTimeOfDay({ hour: 15, minute: 30 }, { isolate: false }))
    expect(formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'not a locale!!', hour12: false, isolate: false })).toBe('15:30')
  })

  it('round-trips every minute of the day through parseTimeInput in ar, ar-MA and en', () => {
    for (const locale of ['ar', 'ar-MA', 'en']) {
      const failures: string[] = []
      for (let minuteOfDay = 0; minuteOfDay < 1440; minuteOfDay++) {
        const hour = Math.floor(minuteOfDay / 60)
        const minute = minuteOfDay % 60
        const text = formatTimeOfDay({ hour, minute }, { locale })
        const result = parseTimeInput(text)
        if (!result.ok || result.hour !== hour || result.minute !== minute) failures.push(`${hour}:${minute} → ${text}`)
      }
      expect({ locale, failures }).toEqual({ locale, failures: [] })
    }
  })

  it('round-trips with forced clocks, seconds and the end of the day', () => {
    for (const locale of ['ar', 'ar-MA', 'en', 'en-GB', 'ar-SA-u-nu-latn']) {
      for (const hour12 of [true, false]) {
        for (const [hour, minute, second] of [[0, 0, 0], [0, 59, 1], [11, 59, 59], [12, 0, 30], [12, 1, 0], [23, 59, 59]] as const) {
          const text = formatTimeOfDay({ hour, minute, second }, { locale, hour12 })
          expect({ locale, hour12, text, result: parseTimeInput(text, { hour12, allowSeconds: true }) })
            .toMatchObject({ locale, hour12, text, result: { ok: true, hour, minute, second } })
        }
      }
      const end = formatTimeOfDay({ hour: 24, minute: 0 }, { locale })
      expect(parseTimeInput(end, { allowEndOfDay: true })).toEqual(time(24, 0))
    }
  })
})

describe('stepTime', () => {
  it('moves minutes with carries and wraps at midnight', () => {
    expect(stepTime({ hour: 10, minute: 59 }, { unit: 'minute', delta: 1 })).toEqual({ hour: 11, minute: 0, second: 0 })
    expect(stepTime({ hour: 0, minute: 0 }, { unit: 'minute', delta: -1 })).toEqual({ hour: 23, minute: 59, second: 0 })
    expect(stepTime({ hour: 23, minute: 59 }, { unit: 'minute', delta: 1 })).toEqual({ hour: 0, minute: 0, second: 0 })
    expect(stepTime({ hour: 10, minute: 0 }, { unit: 'minute', delta: 90 })).toEqual({ hour: 11, minute: 30, second: 0 })
    expect(stepTime({ hour: 1, minute: 0 }, { unit: 'minute', delta: -1560 })).toEqual({ hour: 23, minute: 0, second: 0 })
  })

  it('snaps an off-grid time to the next grid point in the direction of travel', () => {
    expect(stepTime({ hour: 10, minute: 7 }, { unit: 'minute', delta: 1, step: 15 })).toEqual({ hour: 10, minute: 15, second: 0 })
    expect(stepTime({ hour: 10, minute: 7 }, { unit: 'minute', delta: -1, step: 15 })).toEqual({ hour: 10, minute: 0, second: 0 })
    expect(stepTime({ hour: 10, minute: 7 }, { unit: 'minute', delta: 2, step: 15 })).toEqual({ hour: 10, minute: 30, second: 0 })
    expect(stepTime({ hour: 10, minute: 7 }, { unit: 'minute', delta: -2, step: 15 })).toEqual({ hour: 9, minute: 45, second: 0 })
    expect(stepTime({ hour: 10, minute: 15 }, { unit: 'minute', delta: 1, step: 15 })).toEqual({ hour: 10, minute: 30, second: 0 })
    expect(stepTime({ hour: 10, minute: 7 }, { unit: 'minute', delta: 0, step: 15 })).toEqual({ hour: 10, minute: 0, second: 0 })
    expect(stepTime({ hour: 10, minute: 8 }, { unit: 'minute', delta: 0, step: 15 })).toEqual({ hour: 10, minute: 15, second: 0 })
    // Seconds put a time off the minute grid.
    expect(stepTime({ hour: 10, minute: 7, second: 30 }, { unit: 'minute', delta: 1 })).toEqual({ hour: 10, minute: 8, second: 0 })
    expect(stepTime({ hour: 10, minute: 7, second: 30 }, { unit: 'minute', delta: -1 })).toEqual({ hour: 10, minute: 7, second: 0 })
  })

  it('wraps on the grid when the step does not divide the day', () => {
    expect(stepTime({ hour: 23, minute: 55 }, { unit: 'minute', delta: 1, step: 7 })).toEqual({ hour: 0, minute: 0, second: 0 })
    expect(stepTime({ hour: 0, minute: 0 }, { unit: 'minute', delta: -1, step: 7 })).toEqual({ hour: 23, minute: 55, second: 0 })
    expect(stepTime({ hour: 23, minute: 50 }, { unit: 'minute', delta: 1, step: 15 })).toEqual({ hour: 0, minute: 0, second: 0 })
  })

  it('clamps at the first and last grid points without wrap', () => {
    expect(stepTime({ hour: 23, minute: 50 }, { unit: 'minute', delta: 1, step: 15, wrap: false })).toEqual({ hour: 23, minute: 45, second: 0 })
    expect(stepTime({ hour: 23, minute: 59 }, { unit: 'minute', delta: 1, wrap: false })).toEqual({ hour: 23, minute: 59, second: 0 })
    expect(stepTime({ hour: 0, minute: 0 }, { unit: 'minute', delta: -1, wrap: false })).toEqual({ hour: 0, minute: 0, second: 0 })
    expect(stepTime({ hour: 0, minute: 5 }, { unit: 'minute', delta: -1, step: 30, wrap: false })).toEqual({ hour: 0, minute: 0, second: 0 })
    expect(stepTime({ hour: 23, minute: 0 }, { unit: 'hour', delta: 1, wrap: false })).toEqual({ hour: 23, minute: 0, second: 0 })
    expect(stepTime({ hour: 0, minute: 40 }, { unit: 'hour', delta: -3, wrap: false })).toEqual({ hour: 0, minute: 40, second: 0 })
  })

  it('moves hours on their grid and keeps the minutes and seconds', () => {
    expect(stepTime({ hour: 10, minute: 30 }, { unit: 'hour', delta: 1 })).toEqual({ hour: 11, minute: 30, second: 0 })
    expect(stepTime({ hour: 23, minute: 30, second: 15 }, { unit: 'hour', delta: 1 })).toEqual({ hour: 0, minute: 30, second: 15 })
    expect(stepTime({ hour: 0, minute: 30 }, { unit: 'hour', delta: -1 })).toEqual({ hour: 23, minute: 30, second: 0 })
    expect(stepTime({ hour: 3, minute: 30 }, { unit: 'hour', delta: 1, step: 2 })).toEqual({ hour: 4, minute: 30, second: 0 })
    expect(stepTime({ hour: 3, minute: 30 }, { unit: 'hour', delta: -1, step: 2 })).toEqual({ hour: 2, minute: 30, second: 0 })
    expect(stepTime({ hour: 22, minute: 0 }, { unit: 'hour', delta: 1, step: 5 })).toEqual({ hour: 0, minute: 0, second: 0 })
  })

  it('reads the end of the day as midnight of the next', () => {
    expect(stepTime({ hour: 24, minute: 0 }, { unit: 'minute', delta: 1 })).toEqual({ hour: 0, minute: 1, second: 0 })
    expect(stepTime({ hour: 24, minute: 0 }, { unit: 'minute', delta: -1 })).toEqual({ hour: 23, minute: 59, second: 0 })
    expect(stepTime({ hour: 24, minute: 0 }, { unit: 'minute', delta: 1, wrap: false })).toEqual({ hour: 23, minute: 59, second: 0 })
  })

  it('treats bad steps and deltas as defaults instead of throwing', () => {
    expect(stepTime({ hour: 10, minute: 0 }, { unit: 'minute', delta: 1, step: 0 })).toEqual({ hour: 10, minute: 1, second: 0 })
    expect(stepTime({ hour: 10, minute: 0 }, { unit: 'minute', delta: 1, step: -5 })).toEqual({ hour: 10, minute: 1, second: 0 })
    expect(stepTime({ hour: 10, minute: 0 }, { unit: 'minute', delta: 1, step: Number.NaN })).toEqual({ hour: 10, minute: 1, second: 0 })
    expect(stepTime({ hour: 10, minute: 0 }, { unit: 'minute', delta: 1, step: 5000 })).toEqual({ hour: 0, minute: 0, second: 0 })
    expect(stepTime({ hour: 10, minute: 0 }, { unit: 'minute', delta: 1.9 })).toEqual({ hour: 10, minute: 1, second: 0 })
    expect(stepTime({ hour: 10, minute: 0 }, { unit: 'minute', delta: Number.NaN })).toEqual({ hour: 10, minute: 0, second: 0 })
    expect(stepTime({ hour: Number.NaN, minute: 0 } as never, { unit: 'minute', delta: 1 })).toEqual({ hour: 0, minute: 1, second: 0 })
  })
})

/**
 * The documentation is executable: every `parseTimeInput(...) // result`,
 * `formatTimeOfDay(...)` and `stepTime(...)` line in the README, the API
 * reference (both languages) and llms-full.txt is run against the real
 * functions.
 */
describe('time input documented examples', () => {
  const DOCUMENTS = ['README.md', 'site/api.md', 'site/ar/api.md', 'site/public/llms-full.txt']
  const EXAMPLE = /^((?:parseTimeInput|formatTimeOfDay|stepTime)\(.+?)\s+\/\/\s+(.+)$/

  // Vitest runs from the repository root.
  async function documented(path: string): Promise<[source: string, actual: unknown, expected: unknown][]> {
    const markdown = await readFile(resolve(process.cwd(), path), 'utf8')
    const results: [string, unknown, unknown][] = []
    for (const [, block] of markdown.matchAll(/```ts\n([\s\S]*?)```/g)) {
      if (!/parseTimeInput\(|formatTimeOfDay\(|stepTime\(/.test(block!)) continue
      const body = block!.split('\n').map((line) => {
        const example = EXAMPLE.exec(line)
        return example ? `results.push([${JSON.stringify(example[1])}, (${example[1]}), (${example[2]})])` : ''
      }).join('\n')
      new Function('parseTimeInput', 'formatTimeOfDay', 'stepTime', 'results', body)(
        parseTimeInput, formatTimeOfDay, stepTime, results,
      )
    }
    return results
  }

  it.each(DOCUMENTS)('%s matches the implementation', async (path) => {
    const results = await documented(path)
    expect(results.length, path).toBeGreaterThanOrEqual(6)
    for (const [source, actual, expected] of results) {
      expect({ source, value: actual }).toEqual({ source, value: expected })
    }
  })
})
