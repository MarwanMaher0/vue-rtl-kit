import { fromHijri, toHijri } from './hijri'
import type { Weekday } from './workweek'

export type ArabicDateDialect = 'msa' | 'eg' | 'gulf'
export type ArabicDatePhrasePrecision = 'day' | 'time' | 'range'

export interface ArabicDatePhraseOptions {
  /** Reference instant. Defaults to the current time. */
  now?: Date
  /** First day of the week, Sunday = 0. Defaults to Monday (1). */
  weekStart?: Weekday
  /** IANA time zone. Defaults to the runtime's zone. */
  timeZone?: string
  /** Enable these word lists in addition to shared vocabulary. Defaults to all three. */
  dialects?: readonly ArabicDateDialect[]
  /** Recognize Umm al-Qura month names and dates. Defaults to false. */
  hijri?: boolean
}

export type ArabicDatePhraseResult = { ok: false } | {
  ok: true
  date: Date
  /** Exclusive range end, or null for a day or time. */
  end: Date | null
  precision: ArabicDatePhrasePrecision
  matched: string
  rest: string
}

const DAY = 86_400_000
const MINUTE = 60_000

/** Semicolon separates values; a pipe groups aliases of the same value. */
function dictionary(entries: string): Map<string, number> {
  const words = new Map<string, number>()
  entries.split(';').forEach((entry, value) => {
    for (const word of entry.split('|')) words.set(word, value)
  })
  return words
}

const DAYS = /*#__PURE__*/ dictionary('اليوم;غدا;امس;النهارده;بكره|بكرا;امبارح;باكر|باجر;البارحه')
const DAY_OFFSETS = [0, 1, -1, 0, 1, -1, 1, -1]
const DAY_DIALECTS = [5, 1, 5, 2, 6, 2, 4, 5]
const WEEKDAYS = /*#__PURE__*/ dictionary('الاحد;الاثنين;الثلاثاء;الاربعاء;الخميس;الجمعه;السبت')
const QUALIFIERS = /*#__PURE__*/ dictionary('الحالي|هذا الاسبوع;القادم|المقبل;الجاي;الياي;الماضي|السابق;اللي فات;اللي طاف')
const EDGES = /*#__PURE__*/ dictionary('اول|بدايه;اخر|نهايه')
const UNITS = /*#__PURE__*/ dictionary('يوم;اسبوع;شهر;ايام|يوما;اسابيع|اسبوعا;شهور|اشهر|شهرا;يومان|يومين;اسبوعان|اسبوعين;شهران|شهرين')
const SMALL = /*#__PURE__*/ dictionary('صفر;واحد|احد|احدي;اثنان|اثنين|اثنتان|اثنتين|اثنا|اثني|اثنتا|اثنتي;ثلاث;اربع;خمس;ست;سبع;ثمان|ثماني;تسع;عشر')
const MONTHS = /*#__PURE__*/ dictionary('محرم;صفر;ربيع الاول;ربيع الاخر|ربيع الثاني;جمادي الاولي;جمادي الاخره|جمادي الثانيه;رجب;شعبان;رمضان;شوال;ذو القعده|ذي القعده;ذو الحجه|ذي الحجه')
const PERIODS = /*#__PURE__*/ dictionary('الصباح|صباحا|صباح|الصبح;الظهر|ظهرا;بعد الظهر|العصر|عصرا|عصر;المساء|مساء|مساءا;الليل|ليلا|بالليل|الليله')
const HOURS = [6, 12, 15, 18, 21, 30]
const ORDINALS = /*#__PURE__*/ dictionary('الاولي;الثانيه;الثالثه;الرابعه;الخامسه;السادسه;السابعه;الثامنه;التاسعه;العاشره;الحاديه عشره;الثانيه عشره')

function fold(word: string): string {
  return word.replace(/\u0640|[\u0610-\u061a\u064b-\u065f\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/[ىیئ]/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
}

function cardinal(word: string, dialects: number): number {
  if (word === 'تلات' && (dialects & 2)) return 3
  if (((dialects & 2) && /^(?:اتنين|تنين)$/.test(word)) || ((dialects & 4) && word === 'ثنتين')) return 2
  return SMALL.get(word) ?? NaN
}

const DIGIT_CLOCK = /^(\d+)([صم])?$/

function number(word: string, dialects: number): number {
  if (/^\d+$/.test(word)) return +word
  const teen = /^(\S+) عشره?$/.exec(word)
  if (teen) {
    const unit = cardinal(teen[1]!.replace(/ه$/, ''), dialects)
    return unit > 0 && unit < 10 ? 10 + unit : NaN
  }
  const tens = /^(?:(\S+) ?و ?)?(عشر|ثلاث|اربع|خمس|ست|سبع|ثمان|تسع)(?:ون|ين)$/.exec(word)
  if (tens) return (tens[2] === 'عشر' ? 2 : cardinal(tens[2]!, dialects)) * 10 + (tens[1] ? cardinal(tens[1], dialects) : 0)
  return cardinal(word.replace(/ه$/, ''), dialects)
}

/** Keep civil time as a UTC timestamp until it is resolved in the selected zone. */
function civil(year: number, month: number, day: number): number {
  return new Date(0).setUTCFullYear(year, month, day)
}

function offsets(timeZone: string | undefined) {
  const format = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
  return (epoch: number) => {
    const match = /GMT([+-])(\d+):(\d+)(?::(\d+))?/.exec(format.format(epoch))
    return match ? (match[1] === '-' ? -1 : 1) * (+match[2]! * 3600 + +match[3]! * 60 + +(match[4] ?? 0)) * 1000 : 0
  }
}

// Next token index, civil start, optional exclusive civil end.
type Hit = [next: number, start: number, end?: number]

function grammar(words: string[], dialects: number, today: number, weekStart: number, hijri: boolean | undefined) {
  const at = (i: number) => words[i] ?? ''
  const greg = new Date(today)
  const year = greg.getUTCFullYear()
  const month = greg.getUTCMonth()
  const weekday = greg.getUTCDay()
  const distance = (day: number, from: number) => (day - from + 7) % 7
  const week = today - distance(weekday, weekStart) * DAY

  function look(table: Map<string, number>, i: number): [value: number, next: number] {
    const first = at(i)
    const pair = table.get(`${first} ${at(i + 1)}`)
    return pair === undefined ? [table.get(first) ?? -1, i + 1] : [pair, i + 2]
  }

  function relativeDay(word: string): number | undefined {
    const key = DAYS.get(word) ?? -1
    return (DAY_DIALECTS[key]! & dialects) ? DAY_OFFSETS[key] : undefined
  }

  function calendar(i: number): Hit | undefined {
    const first = at(i)
    const second = at(i + 1)
    const after = first === 'بعد' || (first === 'عقب' && Boolean(dialects & 4))
    if (after && (relativeDay(second) === 1 || (second === 'غد' && (dialects & 1)))) return [i + 2, today + 2 * DAY]
    if ((first === 'اول' || first === 'قبل') && relativeDay(second) === -1) return [i + 2, today - 2 * DAY]
    const delta = relativeDay(first)
    if (delta !== undefined) return [i + 1, today + delta * DAY]

    let j = i + Number(first === 'هذا')
    if (at(j) === 'يوم') j++
    const day = WEEKDAYS.get(at(j))
    if (day !== undefined) {
      const [q, next] = look(QUALIFIERS, j + 1)
      if (first === 'هذا' || q === 0) return [first === 'هذا' ? j + 1 : next, week + distance(day, weekStart) * DAY]
      if (q > 0 && (dialects & (1 << ((q - 1) % 3)))) return [next, week + (distance(day, weekStart) + (q < 4 ? 7 : -7)) * DAY]
      return [j + 1, today + distance(day, weekday) * DAY]
    }

    const edge = EDGES.get(first)
    if (edge !== undefined) {
      if (second === 'الاسبوع') return [i + 2, week + edge * 6 * DAY]
      if (second === 'الشهر') return [i + 2, civil(year, month + edge, 1 - edge)]
    }

    if (after || first === 'خلال' || first === 'في') {
      for (let j = i + 1; j <= i + 4; j++) {
        const unit = UNITS.get(at(j))
        if (unit === undefined) continue
        let n: number
        let end = j + 1
        if (j === i + 1 && unit >= 6) n = 2
        else if (j === i + 1 && unit < 3 && first !== 'في') {
          n = 1
          if (at(end) === 'واحد') end++
        }
        else if (j > i + 1 && unit < 6) n = number(words.slice(i + 1, j).join(' '), dialects)
        else continue
        if (!Number.isSafeInteger(n) || n < 0) continue
        const kind = unit % 3
        return [end, kind === 2
          ? civil(year, month + n, Math.min(greg.getUTCDate(), new Date(civil(year, month + n + 1, 0)).getUTCDate()))
          : today + n * (kind === 1 ? 7 : 1) * DAY]
      }
    }

    if (hijri) {
      const explicitDay = /^\d+$/.test(first)
      j = i + Number(explicitDay)
      if (at(j) === 'شهر') j++
      const [m, next] = look(MONTHS, j)
      if (m !== -1) {
        const explicitYear = /^\d{4}$/.test(at(next))
        // The helpers accept/return host-local dates. Transfer calendar fields, not instants.
        const y = explicitYear ? +at(next) : toHijri(new Date(year, month, greg.getUTCDate(), 12))?.year
        if (!y) return
        const convert = (y: number, m: number, day: number) => {
          const date = fromHijri(y, m, day)
          return civil(date.getFullYear(), date.getMonth(), date.getDate())
        }
        return [next + Number(explicitYear), convert(y, m + 1, explicitDay ? +first : 1),
          explicitDay ? undefined : convert(y + Number(m === 11), (m + 1) % 12 + 1, 1)]
      }
    }
  }

  function period(i: number): [value: number, next: number] {
    return look(PERIODS, i + Number(/^(?:هذا|هذه|في)$/.test(at(i))))
  }

  function clock(i: number, day: number): Hit | undefined {
    const [leading, endOfPeriod] = period(i)
    let j = leading < 0 ? i : endOfPeriod
    const prefix = /^(?:عند|في)$/.test(at(j))
    j += Number(prefix)
    const hourWord = at(j) === 'الساعه'
    j += Number(hourWord)
    const [ordinal, endOfOrdinal] = hourWord ? look(ORDINALS, j) : [-1, j] as const
    const numeric = DIGIT_CLOCK.exec(at(j))
    let h = numeric ? +numeric[1]! : ordinal >= 0 ? ordinal + 1 : hourWord ? number(at(j), dialects) : NaN
    if (Number.isFinite(h)) {
      j = ordinal >= 0 ? endOfOrdinal : j + 1
      let minutes: number | undefined
      let shorthand = numeric?.[2]
      if (at(j) === ':') {
        const parts = DIGIT_CLOCK.exec(at(j + 1))
        if (!parts || shorthand) return [j + 1, NaN]
        minutes = +parts[1]!
        shorthand = parts[2]
        j += 2
      }
      else if (at(j).startsWith('و') || at(j) === 'الا') {
        const except = at(j) === 'الا'
        const joined = !except && at(j) !== 'و'
        const k = j + Number(!joined)
        const word = joined ? at(k).slice(1) : at(k)
        if (word === 'ربع' || (!except && /^(?:نص|نصف)$/.test(word))) {
          minutes = except ? -15 : word === 'ربع' ? 15 : 30
          j = k + 1
        }
        else if (!except && /^(?:دقيقه|دقايق)$/.test(at(k + 1))) {
          const n = number(word, dialects)
          if (Number.isFinite(n)) {
            minutes = n
            j = k + 2
          }
        }
      }
      const [trailing, afterTrailing] = period(j)
      const letter = shorthand ?? (/^[صم]$/.test(at(j)) ? at(j++) : undefined)
      const meridiem = leading >= 0 ? leading : letter ? (letter === 'ص' ? 0 : 3) : trailing
      if (leading < 0 && !letter && trailing >= 0) j = afterTrailing
      if (prefix || hourWord || minutes !== undefined || meridiem >= 0) {
        if (h > 23 || (minutes ?? 0) > 59 || (meridiem >= 0 && (h < 1 || h > 12))) return [j, NaN]
        if (meridiem >= 0) h = h % 12 + (meridiem > 0 && (meridiem < 4 || h >= 6 && h < 12) ? 12 : 0)
        return [j, day + (h * 60 + (minutes ?? 0)) * MINUTE]
      }
    }
    if (leading >= 0) return [endOfPeriod, day + HOURS[leading]! * 60 * MINUTE, day + HOURS[leading + 1]! * 60 * MINUTE]
  }

  return { calendar, clock }
}

/** Find the first supported Arabic date phrase, preserving the original text. */
export function parseArabicDatePhrase(text: string, options: ArabicDatePhraseOptions = {}): ArabicDatePhraseResult {
  try {
    const { now = new Date(), weekStart = 1, timeZone, dialects, hijri } = options
    if (!Number.isInteger(weekStart) || weekStart < 0 || weekStart > 6) return { ok: false }
    const tokens = Array.from(text.matchAll(/[\p{L}\p{N}\p{M}_]+|\S/gu), token => ({
      text: fold(token[0]), index: token.index!, end: token.index! + token[0].length,
    })).filter(token => token.text)
    if (!tokens.length) return { ok: false }
    const offset = offsets(timeZone)
    const today = Math.floor((+now + offset(+now)) / DAY) * DAY
    const mask = dialects ? Number(dialects.includes('msa')) + 2 * Number(dialects.includes('eg')) + 4 * Number(dialects.includes('gulf')) : 7
    const { calendar, clock } = grammar(tokens.map(token => token.text), mask, today, weekStart, hijri)
    // Before/after offsets handle both transitions: choose the earlier instant
    // for a repeated wall time, or move forward by the gap for a skipped time.
    function instant(wall: number): Date {
      const a = wall - offset(wall - DAY)
      const b = wall - offset(wall + DAY)
      const earlier = Math.min(a, b)
      return new Date(earlier + offset(earlier) === wall ? earlier : Math.max(a, b))
    }
    for (let i = 0; i < tokens.length; i++) {
      const day = calendar(i)
      const time = day?.[2] === undefined ? clock(day?.[0] ?? i, day?.[1] ?? today) : undefined
      const hit = time ?? day
      if (!hit) continue
      const [next, start, finish] = hit
      const begin = tokens[i]!.index
      const end = tokens[next - 1]!.end
      return {
        ok: true, date: instant(start), end: finish === undefined ? null : instant(finish),
        precision: finish !== undefined ? 'range' : time ? 'time' : 'day',
        matched: text.slice(begin, end), rest: [text.slice(0, begin).trim(), text.slice(end).trim()].filter(Boolean).join(' '),
      }
    }
  }
  catch {
    // Includes invalid time zones, impossible Hijri dates, and Date overflow.
  }
  return { ok: false }
}
