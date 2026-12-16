/**
 * Arabic harakat (diacritics / tashkeel) stripping, inspection and canonical
 * normalization.
 *
 * Pure, Vue-free and DOM-free: safe during SSR and tree-shakeable on its own.
 */

const TATWEEL = 0x0640
const FATHATAN = 0x064B
const KASRA = 0x0650
const SHADDA = 0x0651
const SUKUN = 0x0652
const DAGGER_ALEF = 0x0670
const ZWJ = 0x200D
const ZWNJ = 0x200C

const ARABIC_LETTER = /^(?=\p{Script=Arabic})\p{Lo}$/u
const COMBINING_MARK = /^\p{M}$/u
const WHITESPACE = /^\s$/u
const SUN_LETTERS = 'تثدذرزسشصضطظلن'

/** Canonical mark ordering for {@link normalizeHarakat}. */
export type HarakatOrder = 'shadda-first' | 'vowel-first'

/** Options for {@link stripHarakat}. */
export interface StripHarakatOptions {
  /**
   * Characters to keep even if they would otherwise be removed (for example,
   * `['\u0651']` to retain shadda).
   * @default []
   */
  keep?: readonly string[]
  /**
   * Also remove Quranic annotation marks (`U+0610–U+061A`, `U+0653`,
   * `U+0656–U+065F`, `U+06D6–U+06ED`).
   * @default false
   */
  quranic?: boolean
  /**
   * Also remove tatweel / kashida (`U+0640`).
   * @default false
   */
  tatweel?: boolean
  /**
   * Remove superscript / dagger alef (`U+0670`).
   * @default true
   */
  daggerAlef?: boolean
}

/** Options for {@link normalizeHarakat}. */
export interface NormalizeHarakatOptions {
  /**
   * Canonical order for shadda relative to short vowels, tanwin and sukun.
   * @default 'shadda-first'
   */
  order?: HarakatOrder
  /**
   * Drop duplicate or conflicting harakat in the same slot on one letter,
   * keeping the first mark in each slot.
   * @default true
   */
  dedupe?: boolean
  /**
   * Drop orphan harakat (at start of text or after whitespace/controls) and
   * harakat attached to non-letter characters (such as digits or punctuation).
   * @default true
   */
  dropOrphans?: boolean
}

/** Stable issue codes reported by {@link inspectHarakat}. */
export type HarakatIssueCode = 'orphan-mark' | 'double-vowel' | 'order' | 'mark-on-non-letter'

/** One harakat problem at the half-open UTF-16 code unit range `[start, end)`. */
export interface HarakatIssue {
  code: HarakatIssueCode
  /** Inclusive start offset in UTF-16 code units of the original string. */
  start: number
  /** Exclusive end offset in UTF-16 code units of the original string. */
  end: number
}

/** Per-word marking summary returned by {@link inspectHarakat}. */
export interface HarakatWordInfo {
  /** Word slice from the original string (`input.slice(start, end)`). */
  text: string
  /** Inclusive start offset in UTF-16 code units of the original string. */
  start: number
  /** Exclusive end offset in UTF-16 code units of the original string. */
  end: number
  /** Count of Arabic base letters in this word carrying at least one haraka. */
  marked: number
  /**
   * `true` when a vowelled word begins with an assimilated definite article
   * (`ال`, optionally preceded by `و`/`ب`/`ف`/`ك`, or `لِل`) before a sun
   * letter whose shadda (`ّ`) is missing.
   */
  missingShadda: boolean
}

/** Result of {@link inspectHarakat}. */
export interface HarakatInspection {
  /** Total count of Arabic base letters in the input. */
  letters: number
  /** Count of Arabic base letters carrying at least one haraka mark. */
  marked: number
  /** Ratio `marked / letters` in `[0, 1]`, or `0` when `letters === 0`. */
  coverage: number
  /** Arabic words found in the input, in source order with UTF-16 offsets. */
  words: HarakatWordInfo[]
  /** Harakat issues found in the input, in source order with UTF-16 offsets. */
  issues: HarakatIssue[]
}

function isCoreHaraka(cp: number): boolean {
  return cp >= FATHATAN && cp <= SUKUN
}

function isHaraka(cp: number): boolean {
  return (cp >= FATHATAN && cp <= SUKUN) || cp === DAGGER_ALEF
}

function isVowelSlot(cp: number): boolean {
  return (cp >= FATHATAN && cp <= KASRA) || cp === SUKUN
}

function isQuranicMark(cp: number): boolean {
  return (cp >= 0x0610 && cp <= 0x061A)
    || cp === 0x0653
    || (cp >= 0x0656 && cp <= 0x065F)
    || (cp >= 0x06D6 && cp <= 0x06ED)
}

function isArabicLetter(cp: number, ch: string): boolean {
  if ((cp < 0x0621 || cp > 0x06FF) && (cp < 0x0750 || cp > 0x077F) && (cp < 0x08A0 || cp > 0x08FF)) {
    return false
  }
  return ARABIC_LETTER.test(ch)
}

function isBidiOrZeroWidth(cp: number): boolean {
  return cp === 0x061C
    || (cp >= 0x200B && cp <= 0x200F)
    || (cp >= 0x202A && cp <= 0x202E)
    || cp === 0x2060
    || (cp >= 0x2066 && cp <= 0x2069)
    || cp === 0xFEFF
}

function isWordJoiner(cp: number): boolean {
  return cp === TATWEEL || cp === ZWJ || cp === ZWNJ
}

function markRank(cp: number, order: HarakatOrder): number {
  if (cp === DAGGER_ALEF) return 2
  if (cp === SHADDA) return order === 'shadda-first' ? 0 : 1
  return order === 'shadda-first' ? 1 : 0
}

/**
 * Return `true` when `text` contains at least one Arabic haraka mark
 * (`U+064B–U+0652` or dagger alef `U+0670`). Non-string input returns `false`.
 */
export function hasHarakat(text: string): boolean {
  if (typeof text !== 'string' || !text) return false
  for (let i = 0; i < text.length; i++) {
    if (isHaraka(text.charCodeAt(i))) return true
  }
  return false
}

/**
 * Remove Arabic harakat from `text`, keeping base letters, bidi controls,
 * joiners, tatweel (unless `tatweel: true`), Quranic annotation marks (unless
 * `quranic: true`), and any character listed in `keep`.
 */
export function stripHarakat(text: string, options?: StripHarakatOptions): string {
  if (typeof text !== 'string' || !text) return ''
  const keepList = options?.keep
  const keep = keepList && keepList.length > 0 ? new Set(keepList) : undefined
  const quranic = options?.quranic === true
  const tatweel = options?.tatweel === true
  const daggerAlef = options?.daggerAlef !== false

  let result = ''
  let last = 0
  for (let i = 0; i < text.length;) {
    const cp = text.codePointAt(i)!
    const step = cp > 0xFFFF ? 2 : 1
    const removable = isCoreHaraka(cp)
      || (daggerAlef && cp === DAGGER_ALEF)
      || (quranic && isQuranicMark(cp))
      || (tatweel && cp === TATWEEL)
    if (removable && !(keep && keep.has(text.slice(i, i + step)))) {
      if (i > last) result += text.slice(last, i)
      last = i + step
    }
    i += step
  }
  if (last === 0) return text
  return last < text.length ? result + text.slice(last) : result
}

interface WordLetter {
  ch: string
  hasShadda: boolean
  hasHaraka: boolean
  hasFathaOnlyOrNone: boolean
}

function checkMissingShadda(letters: readonly WordLetter[], markedCount: number): boolean {
  if (markedCount === 0 || letters.length < 4) return false

  // Check `ال` + sun letter, or `[وبفك]ال` + sun letter.
  let offset = 0
  if (letters.length >= 5 && 'وبفك'.includes(letters[0]!.ch)) {
    const second = letters[1]!
    if (second.ch === 'ا' || second.ch === 'ٱ') offset = 1
  }

  const alef = letters[offset]
  const lam = letters[offset + 1]
  const target = letters[offset + 2]
  if (
    alef
    && lam
    && target
    && (alef.ch === 'ا' || alef.ch === 'ٱ')
    && alef.hasFathaOnlyOrNone
    && lam.ch === 'ل'
    && !lam.hasHaraka
    && SUN_LETTERS.includes(target.ch)
  ) {
    return !target.hasShadda
  }

  // Check `لِل` (preposition `لِ` + definite article `ال` with elided alef) + sun letter.
  if (
    letters[0]!.ch === 'ل'
    && letters[1]!.ch === 'ل'
    && !letters[1]!.hasHaraka
    && SUN_LETTERS.includes(letters[2]!.ch)
  ) {
    return !letters[2]!.hasShadda
  }

  return false
}

/**
 * Inspect Arabic harakat coverage, per-word vowelling and mark issues using
 * UTF-16 code unit offsets into `text`.
 */
export function inspectHarakat(text: string): HarakatInspection {
  if (typeof text !== 'string' || !text) {
    return { letters: 0, marked: 0, coverage: 0, words: [], issues: [] }
  }

  let totalLetters = 0
  let totalMarked = 0
  const words: HarakatWordInfo[] = []
  const issues: HarakatIssue[] = []

  // Current word accumulator. Word-internal joiners (tatweel, ZWJ, ZWNJ) are
  // buffered and only kept inside the word when another Arabic letter follows.
  let inWord = false
  let wordStart = 0
  let wordEnd = 0
  let wordMarked = 0
  let wordLetters: WordLetter[] = []
  let pendingJoiner = false

  function flushWord(): void {
    if (!inWord) return
    words.push({
      text: text.slice(wordStart, wordEnd),
      start: wordStart,
      end: wordEnd,
      marked: wordMarked,
      missingShadda: checkMissingShadda(wordLetters, wordMarked),
    })
    inWord = false
    wordMarked = 0
    wordLetters = []
    pendingJoiner = false
  }

  let baseKind: 'none' | 'arabic' | 'non-letter' = 'none'
  let currentLetter: WordLetter | undefined

  for (let i = 0; i < text.length;) {
    const cp = text.codePointAt(i)!
    const step = cp > 0xFFFF ? 2 : 1
    const ch = text.slice(i, i + step)

    if (isHaraka(cp)) {
      const runStart = i
      const marks: number[] = []
      while (i < text.length) {
        const nextCp = text.codePointAt(i)!
        if (!isHaraka(nextCp)) break
        marks.push(nextCp)
        i += 1
      }
      const runEnd = i

      if (baseKind === 'none') {
        flushWord()
        issues.push({ code: 'orphan-mark', start: runStart, end: runEnd })
      }
      else if (baseKind === 'non-letter') {
        flushWord()
        issues.push({ code: 'mark-on-non-letter', start: runStart, end: runEnd })
      }
      else {
        // Attached to an Arabic base letter.
        wordEnd = runEnd
        if (currentLetter) {
          if (!currentLetter.hasHaraka) {
            currentLetter.hasHaraka = true
            totalMarked++
            wordMarked++
          }
          for (const m of marks) {
            if (m === SHADDA) currentLetter.hasShadda = true
            if (m !== 0x064E) currentLetter.hasFathaOnlyOrNone = false
          }
        }

        let shaddaCount = 0
        let vowelCount = 0
        let daggerCount = 0
        let maxRank = -1
        let outOfOrder = false
        for (const m of marks) {
          if (m === SHADDA) shaddaCount++
          else if (m === DAGGER_ALEF) daggerCount++
          else if (isVowelSlot(m)) vowelCount++

          const rank = markRank(m, 'shadda-first')
          if (rank < maxRank) outOfOrder = true
          else maxRank = rank
        }
        if (vowelCount > 1 || shaddaCount > 1 || daggerCount > 1) {
          issues.push({ code: 'double-vowel', start: runStart, end: runEnd })
        }
        if (outOfOrder) {
          issues.push({ code: 'order', start: runStart, end: runEnd })
        }
      }
      continue
    }

    if (isArabicLetter(cp, ch)) {
      totalLetters++
      const letter: WordLetter = {
        ch,
        hasShadda: false,
        hasHaraka: false,
        hasFathaOnlyOrNone: true,
      }
      if (!inWord) {
        inWord = true
        wordStart = i
      }
      pendingJoiner = false
      wordEnd = i + step
      wordLetters.push(letter)
      currentLetter = letter
      baseKind = 'arabic'
      i += step
      continue
    }

    if (COMBINING_MARK.test(ch)) {
      // Non-haraka combining marks (e.g. NFD hamza U+0654/U+0655, Quranic marks,
      // Latin accents) stay attached to their current base without changing baseKind.
      if (inWord && baseKind === 'arabic' && !pendingJoiner) {
        wordEnd = i + step
      }
      i += step
      continue
    }

    if (isWordJoiner(cp)) {
      currentLetter = undefined
      if (inWord) pendingJoiner = true
      baseKind = cp === TATWEEL ? 'non-letter' : 'none'
      i += step
      continue
    }

    flushWord()
    currentLetter = undefined
    if (WHITESPACE.test(ch) || isBidiOrZeroWidth(cp)) {
      baseKind = 'none'
    }
    else {
      baseKind = 'non-letter'
    }
    i += step
  }

  flushWord()

  return {
    letters: totalLetters,
    marked: totalMarked,
    coverage: totalLetters === 0 ? 0 : totalMarked / totalLetters,
    words,
    issues,
  }
}

function normalizeMarkRun(marks: readonly number[], order: HarakatOrder, dedupe: boolean): string {
  const shaddas: number[] = []
  const vowels: number[] = []
  const daggers: number[] = []
  for (const m of marks) {
    if (m === SHADDA) {
      if (!dedupe || shaddas.length === 0) shaddas.push(m)
    }
    else if (m === DAGGER_ALEF) {
      if (!dedupe || daggers.length === 0) daggers.push(m)
    }
    else if (isVowelSlot(m)) {
      if (!dedupe || vowels.length === 0) vowels.push(m)
    }
  }
  const ordered = order === 'shadda-first'
    ? [...shaddas, ...vowels, ...daggers]
    : [...vowels, ...shaddas, ...daggers]
  return String.fromCharCode(...ordered)
}

/**
 * Reorder combining harakat into one canonical order, optionally deduplicating
 * vowels and dropping orphan or non-letter marks, without altering base
 * letters, tatweel, joiners, bidi controls or Quranic marks.
 */
export function normalizeHarakat(text: string, options?: NormalizeHarakatOptions): string {
  if (typeof text !== 'string' || !text) return ''
  const order: HarakatOrder = options?.order === 'vowel-first' ? 'vowel-first' : 'shadda-first'
  const dedupe = options?.dedupe !== false
  const dropOrphans = options?.dropOrphans !== false

  let result = ''
  let last = 0
  let baseKind: 'none' | 'arabic' | 'non-letter' = 'none'

  for (let i = 0; i < text.length;) {
    const cp = text.codePointAt(i)!
    const step = cp > 0xFFFF ? 2 : 1
    const ch = text.slice(i, i + step)

    if (isHaraka(cp)) {
      const runStart = i
      const marks: number[] = []
      while (i < text.length) {
        const nextCp = text.codePointAt(i)!
        if (!isHaraka(nextCp)) break
        marks.push(nextCp)
        i += 1
      }
      const runEnd = i
      const raw = text.slice(runStart, runEnd)
      const replacement = baseKind !== 'arabic'
        ? (dropOrphans ? '' : normalizeMarkRun(marks, order, dedupe))
        : normalizeMarkRun(marks, order, dedupe)
      if (replacement !== raw) {
        result += text.slice(last, runStart) + replacement
        last = runEnd
      }
      continue
    }

    if (isArabicLetter(cp, ch)) {
      baseKind = 'arabic'
    }
    else if (!COMBINING_MARK.test(ch)) {
      if (WHITESPACE.test(ch) || isBidiOrZeroWidth(cp) || cp === ZWJ || cp === ZWNJ) {
        baseKind = 'none'
      }
      else {
        baseKind = 'non-letter'
      }
    }

    i += step
  }

  if (last === 0) return text
  return last < text.length ? result + text.slice(last) : result
}
