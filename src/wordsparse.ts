import type { ArabicCurrencyCode } from './words'

export type ArabicNumberWordsDialect = 'egyptian' | 'gulf'
export type ArabicNumberWordsParseReason =
  | 'empty'
  | 'no-match'
  | 'invalid-sequence'
  | 'out-of-range'
  | 'unknown-currency'

export interface ParseArabicNumberWordsOptions {
  /** Spoken forms to accept alongside MSA. Defaults to all dialects. */
  dialects?: readonly ArabicNumberWordsDialect[]
}

export type ParseArabicNumberWordsResult =
  | { ok: true, value: number, matched: string, rest: string }
  | { ok: false, reason: ArabicNumberWordsParseReason }

export interface ParseArabicAmountOptions extends ParseArabicNumberWordsOptions {
  /** Currency hint used when the unit names alone are ambiguous. */
  currency?: ArabicCurrencyCode
}

export type ParseArabicAmountResult =
  | { ok: true, value: number, currency: ArabicCurrencyCode, minor: number, matched: string, rest: string }
  | { ok: false, reason: ArabicNumberWordsParseReason }

const MAX = 999_999_999_999_999
type Dict = Record<string, number>
const STEMS = ['ثلاث', 'اربع', 'خمس', 'ست', 'سبع', 'ثمان', 'تسع']
const SUF = ['ان', 'ين', 'ا']
const cachedMaps: (Dict | undefined)[] = []
function maps(dial: number): Dict {
  if (cachedMaps[dial]) return cachedMaps[dial]!
  const w: Dict = {
    صفر: 0, واحد: 1, واحده: 1, احد: 1, احدي: 1,
    عشره: 10, عشر: 10,
    نصف: 0.5, ربع: 0.25, ثلث: 1 / 3,
  }
  w.عشرون = w.عشرين = 20
  w.ميه = 100
  for (const suf of SUF) {
    w[`اثن${suf}`] = 2
    w[`اثنت${suf}`] = 2
  }
  for (const suf of ['تان', 'تين', 'تا']) w[`مي${suf}`] = 200
  STEMS.forEach((stem, i) => {
    const v = i + 3
    w[stem] = v
    w[`${stem}ه`] = v
    if (v === 8) { w.ثماني = 8; w.ثمانيه = 8 }
    w[`${stem}ون`] = v * 10
    w[`${stem}ين`] = v * 10
    w[`${stem}ميه`] = v * 100
  })
  const scales = 'الف,مليون,مليار,تريليون'.split(',')
  for (let i = 0; i < scales.length; i++) {
    const mult = 10 ** (i * 3 + 3)
    w[scales[i]!] = mult
    w[i === 0 ? 'الاف' : i === 1 ? 'ملايين' : `${scales[i]}ات`] = mult
    for (const suffix of SUF) w[`${scales[i]}${suffix}`] = mult
  }
  if (dial & 1) w.تلتميه = 300
  if (dial & 2) {
    w.اتنين = 2
    w.ثنتين = 2
    w.تنتين = 2
    w.ثمنميه = 800
  }
  cachedMaps[dial] = w
  return w
}
// Most Egyptian forms are the MSA word with ت for ث (تلات = ثلاث); wordVal
// retries with that substitution; تلتميه above is the irregular exception.

interface Tok { t: string, s: number, e: number }
type Core = { ok: true, value: number, end: number } | { ok: false, reason: ArabicNumberWordsParseReason }

function dialectsOf(options?: ParseArabicNumberWordsOptions): number {
  const list = options && options.dialects
  if (!list) return 3
  // Exact names only: 'egyptian' and 'gulf'; anything else enables nothing.
  return (list.includes('egyptian') ? 1 : 0) | (list.includes('gulf') ? 2 : 0)
}

function norm(raw: string): string {
  return raw
    .replace(/[ً-ٰٕـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىیئ]/g, 'ي')
    .replace(/ة/g, 'ه')
    // Minus sign and en dash read as a hyphen-minus.
    .replace(/[\u2212\u2013]/g, '-')
}

function numText(t: string): string | undefined {
  const x = t.replace(/[٠-٩۰-۹]/g, ch => String(ch.codePointAt(0)! & 15)).replace(/[٬,]/g, '').replace(/٫/g, '.')
  return /^[-+]?\d+(?:\.\d+)?$/.test(x) ? x : undefined
}

function wordVal(t: string, dial: number): number | undefined {
  if (t in {}) return undefined
  if (t === 'نص' && dial) return 0.5
  const w = maps(dial)
  // مائة spellings (مايه, ثلاثمايه, مايتان) fold onto the مئة forms.
  const direct = w[t] ?? w[t.replace('اي', 'ي')]
  if (direct !== undefined || !(dial & 1)) return direct
  // Egyptian teens are unit + اشر/تاشر: حداشر، تلتاشر، خمستاشر، تمنتاشر, ...
  if (t.endsWith('اشر')) {
    for (const base of [t.slice(0, -3), t.slice(0, -4)]) {
      const u = ({ حد: 1, اتن: 2, تلت: 3, تمن: 8 } as Dict)[base] || w[base] || w[base.replace(/ت/g, 'ث')]
      if (u && u < 10) return u + 10
    }
  }
  const sub = t.replace(/ت/g, 'ث')
  return w[sub] ?? w[sub.replace('اي', 'ي')]
}

function tokenize(text: string, dial: number): Tok[] {
  const out: Tok[] = []
  for (const m of text.matchAll(/\S+/g)) {
    const raw = m[0]
    const s = m.index
    const e = s + raw.length
    let t = norm(raw)
    // A lone minus sign is a sign token, not punctuation to trim away.
    if (t !== '-') t = t.replace(/^[^\p{L}\p{N}.-]+|[^\p{L}\p{N}]+$/gu, '')
    if (!t) continue
    if (t.length > 1 && t.startsWith('و') && wordVal(t, dial) === undefined) {
      const rest = t.slice(1)
      if (wordVal(rest, dial) !== undefined || numText(rest) !== undefined || rest === 'فاصله') {
        out.push({ t: 'و', s, e })
        t = rest
      }
    }
    out.push({ t, s, e })
  }
  return out
}

// `start > 0` only for the digits after فاصلة: they take no sign and no
// second فاصلة.
function parseCore(tokens: readonly Tok[], start: number, dial: number): Core {
  let i = start
  let sign = 1
  const fail = (reason: ArabicNumberWordsParseReason): Core => ({ ok: false, reason })
  if (i < tokens.length && ['سالب', 'ناقص', '-'].includes(tokens[i]!.t)) {
    // The digits after فاصلة carry no sign of their own.
    if (start) return fail('invalid-sequence')
    sign = -1
    i++
  }

  // Collect the value/category of each number token, skipping conjunctions.
  const vs: number[] = []
  let cats = ''
  let end = i
  let decFrac: number | undefined
  let sawWa = false
  let prevScale = false
  for (let k = i; k < tokens.length; k++) {
    const tok = tokens[k]!
    if (tok.t === 'و') { sawWa = true; continue }
    if (tok.t === 'فاصله') {
      // A second فاصلة (inside the digits) is malformed, not a nested decimal.
      const sub = start ? undefined : parseCore(tokens, k + 1, dial)
      if (!sub || !sub.ok || sub.end === k + 1) return fail('invalid-sequence')
      decFrac = Number.isInteger(sub.value) ? sub.value / 10 ** String(sub.value).length : sub.value
      end = sub.end
      break
    }
    const text = numText(tok.t)
    if (text !== undefined) {
      vs.push(Number(text))
      cats += 'd'
      end = k + 1
      prevScale = false
      sawWa = false
      continue
    }
    const v = wordVal(tok.t, dial)
    if (v === undefined) break
    // Bare adjacent scale words (مليون ألف) are not one phrase: the second
    // scale is left in `rest`. Joined with و they form descending groups.
    if (v >= 1000 && prevScale && !sawWa) break
    let stored = v
    if (v >= 1000) {
      // Plural scales store negative (a bare plural needs a coefficient),
      // dual/construct forms store +.5 (coefficient 2 in the evaluator).
      stored = tok.t.endsWith('ات') || tok.t === 'الاف' || tok.t === 'ملايين' ? -v
        : /(?:ان|ين|ا)$/.test(tok.t) ? v + 0.5 : v
      cats += 's'
    }
    else cats += v < 1 ? (v === 0 ? 'u' : 'f') : v < 10 ? 'u' : v >= 100 ? 'h' : v > 10 && v < 20 ? 'n' : 't'
    vs.push(stored)
    end = k + 1
    prevScale = v >= 1000
    sawWa = false
  }
  if (!vs.length && decFrac === undefined) return fail(i > start ? 'invalid-sequence' : 'no-match')

  let total = 0
  let group = 0
  let st = 0
  let lastScale = Infinity
  let lastCoeff = 0
  let lastWasScale = false
  for (let k = 0; k < vs.length; k++) {
    const v = vs[k]!
    const c = cats[k]!
    if (c === 's') {
      const base = Math.trunc(Math.abs(v))
      const coeff = group === 0 ? (v % 1 ? 2 : 1) : group
      // A scale may repeat only as the bare cheque remainder after a hundred
      // coefficient (مئة ألف وألف = 101000, as numberToArabicWords writes it);
      // ألف ألف or مليار مليار وألف is malformed repetition, not a sum.
      if (base > lastScale || (v < 0 && group === 0)
        || (base === lastScale && !(lastCoeff >= 100 && group === 0))) return fail('invalid-sequence')
      total += coeff * base
      group = 0
      st = 0
      lastScale = base
      lastCoeff = coeff
      lastWasScale = true
    }
    else if (c === 'f') {
      if (lastWasScale && group === 0) total += v * lastScale
      else group += v
      lastWasScale = false
    }
    else if (c === 'h') {
      if (st & 4) return fail('invalid-sequence')
      st |= 4
      group = group > 0 && group < 10 && v === 100 ? group * 100 : group + v
      lastWasScale = false
    }
    else {
      // Category bits (1 unit, 2 tens, 3 teen) reject repeated group parts.
      const bit = c === 'u' ? 1 : c === 't' ? 2 : c === 'n' ? 3 : 0
      if (st & bit) return fail('invalid-sequence')
      st |= bit
      group += v
      lastWasScale = false
    }
  }
  const value = sign * (total + group + (decFrac || 0))
  return Math.abs(value) > MAX ? fail('out-of-range') : { ok: true, value, end }
}

/**
 * Parse Arabic number words (MSA, plus Egyptian/Gulf spoken forms by default)
 * at the start of `text`. Never throws.
 *
 * Grammar (see the number-words-parse guide for the full table):
 * `[سالب|ناقص] group (و group)* [فاصلة decimals]`, where a group is a
 * 0–999 phrase optionally multiplied by a descending scale
 * (`ألف`, `مليون`, `مليار`, `تريليون`), and fractions (`نصف`, `ربع`, `ثلث`)
 * may stand alone, follow a group, or precede a scale (`نصف مليون`).
 */
export function parseArabicNumberWords(
  text: string,
  options: ParseArabicNumberWordsOptions = {},
): ParseArabicNumberWordsResult {
  try {
    if (typeof text !== 'string' || !text.trim()) return { ok: false, reason: 'empty' }
    const dial = dialectsOf(options)
    const tokens = tokenize(text, dial)
    if (!tokens.length) return { ok: false, reason: 'empty' }
    const parsed = parseCore(tokens, 0, dial)
    if (!parsed.ok) return parsed
    const first = tokens[0]!
    const last = tokens[parsed.end - 1]!
    return {
      ok: true,
      value: parsed.value,
      matched: text.slice(first.s, last.e),
      rest: text.slice(last.e).trim(),
    }
  }
  catch {
    return { ok: false, reason: 'invalid-sequence' }
  }
}

// Currency names shared with words.ts, in its table order. A bare unit
// resolves to the first row that uses it (ريال→SAR, درهم→AED, جنيه→EGP, دينار→KWD, هللة→SAR, قرش→EGP, فلس→AED, بيسة→OMR, سنت→USD).
// Unit stems without the final ه (a taa marbuta after norm()).
const UNITS = ['ريال', 'هلل', 'درهم', 'فلس', 'جني', 'قرش', 'دينار', 'بيس', 'سنت', 'دولار', 'يورو']
// Rows: code, major unit and minor unit (indexes into UNITS), country
// adjective prefix (~ = none), minor digits.
const CURS: readonly (readonly [ArabicCurrencyCode, number, number, string, number])[] = [
  ['SAR', 0, 1, 'سعودي', 100],
  ['AED', 2, 3, 'اماراتي', 100],
  ['EGP', 4, 5, 'مصري', 100],
  ['KWD', 6, 3, 'كويتي', 1000],
  ['BHD', 6, 3, 'بحريني', 1000],
  ['OMR', 0, 7, 'عماني', 1000],
  ['QAR', 0, 2, 'قطري', 100],
  ['JOD', 6, 3, 'اردني', 1000],
  ['USD', 9, 8, 'امريكي', 100],
  ['EUR', 10, 8, '~', 100],
]
function unitOf(t: string): { i: number, dual: boolean } | undefined {
  // The word itself, its stem, and its broken plural (دراهم→درهم, فلوس→فلس).
  const forms = [t, t.replace(/(?:تان|تين|ان|ين|ات|ا)$/, ''), t.slice(0, 2) + t.slice(3), t === 'دنانير' ? 'دينار' : '']
    .map(x => x.replace(/ه$/, ''))
  const i = UNITS.findIndex(u => forms.includes(u))
  return i < 0 ? undefined : { i, dual: /[اي]ن$/.test(t) }
}

/**
 * Parse an Arabic monetary amount such as
 * `فقط ألف ومئتان وخمسون ريالًا سعوديًا وخمس وسبعون هللةً لا غير`
 * into `{ value, currency, minor }`, where `minor` is the minor-unit count
 * (halalas, piastres, fils, …). Never throws.
 */
export function parseArabicAmount(
  text: string,
  options: ParseArabicAmountOptions = {},
): ParseArabicAmountResult {
  try {
    if (typeof text !== 'string' || !text.trim()) return { ok: false, reason: 'empty' }
    const dial = dialectsOf(options)
    let tokens = tokenize(text, dial)
    if (!tokens.length) return { ok: false, reason: 'empty' }
    const firstTok = tokens[0]!
    const lastTok = tokens.at(-1)
    const wrapped = tokens.slice(-2).map(x => x.t).join(' ') === 'لا غير'
    if (firstTok.t === 'فقط') tokens = tokens.slice(1)
    if (wrapped) tokens = tokens.slice(0, -2)
    if (!tokens.length) return { ok: false, reason: 'empty' }
    const UC: ParseArabicAmountResult = { ok: false, reason: 'unknown-currency' }
    const unitOfTok = (tok: Tok) => unitOf(tok.t.replace(/^و/, ''))
    const adjOf = (x: string) => CURS.findIndex(c => x.startsWith(c[3]))
    // options.currency first, then a country adjective, otherwise the first
    // currency in the table that uses the unit.
    let si = CURS.findIndex(c => c[0] === options.currency)
    if (options.currency && si < 0) return UC
    if (si < 0) {
      const ai = tokens.map(tok => adjOf(tok.t)).find(i => i >= 0)
      const u = tokens.map(unitOfTok).find(Boolean)
      si = ai ?? (u ? CURS.findIndex(c => c[1] === u.i || c[2] === u.i) : -1)
    }
    if (si < 0) return UC
    const [code, majorI, minorI, , pow] = CURS[si]!
    let major = 0
    let minor = 0
    let pending: Tok[] = []
    let endIdx = -1
    let lastMajor = false
    const skipAdj = (i: number) => {
      while (tokens[i + 1] && adjOf(tokens[i + 1]!.t) >= 0) i++
      return i
    }
    for (let idx = 0; idx < tokens.length; idx++) {
      const tok = tokens[idx]!
      if (adjOf(tok.t) >= 0) continue
      const unit = unitOfTok(tok)
      if (!unit) {
        pending.push(tok)
        continue
      }
      if (unit.i !== majorI && unit.i !== minorI) return UC
      let value = unit.dual ? 2 : 1
      const counted = pending.some(x => x.t !== 'و')
      if (counted) {
        const parsed = parseCore(pending, 0, dial)
        if (!parsed.ok) return parsed
        if (parsed.end !== pending.length) return { ok: false, reason: 'invalid-sequence' }
        value = parsed.value
      }
      // A country adjective after the unit belongs to the amount, as does
      // a bare "one" (ريال واحد).
      idx = skipAdj(idx)
      if (!counted && tokens[idx + 1] && wordVal(tokens[idx + 1]!.t, dial) === 1) {
        value = 1
        idx = skipAdj(idx + 1)
      }
      lastMajor = unit.i === majorI
      if (lastMajor) major += value
      else minor += value
      endIdx = idx
      pending = []
    }
    if (endIdx < 0) return UC
    let end = tokens[endIdx]!
    // A bare fraction after a major unit is part of the amount
    // (خمسة ريال ونص = 5.5); anything else is left in `rest`.
    const last = pending.at(-1)
    const fv = last && wordVal(last.t, dial)
    if (fv && fv < 1 && lastMajor && pending.length < 3) {
      major += fv
      end = last!
    }
    if (wrapped) end = lastTok!
    return {
      ok: true,
      value: major + ((major < 0 ? -minor : minor) / pow),
      currency: code,
      minor: minor || Math.round((major % 1) * pow),
      matched: text.slice(firstTok.s, end.e),
      rest: text.slice(end.e).trim(),
    }
  }
  catch {
    return { ok: false, reason: 'invalid-sequence' }
  }
}
