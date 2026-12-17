import { describe, expect, it } from 'vitest'
import {
  hasHarakat,
  inspectHarakat,
  normalizeHarakat,
  stripHarakat,
} from '../src/harakat'

// 40-word realistic Arabic fixture mixing fully vowelled, partly vowelled,
// bare, sun-letter, tanwin-on-alef, reversed shadda+kasra, duplicate vowels,
// dagger alef, tatweel, Quranic marks, and ZWJ/ZWNJ.
const FORTY_WORD_FIXTURE = [
  'بِسْمِ', // 1
  'اللّٰهِ', // 2 (shadda + dagger alef)
  'الرَّحْمٰنِ', // 3 (sun letter + dagger alef)
  'الرَّحِيمِ', // 4
  'الْحَمْدُ', // 5 (moon letter)
  'لِلّٰهِ', // 6
  'رَبِ\u0651', // 7 (kasra before shadda — non-canonical)
  'الْعَالَمِينَ', // 8
  'كَتَبَ', // 9
  'الطَّالِبُ', // 10
  'دَرْسَهُ', // 11
  'جَيِّداً', // 12 (tanwin fath on alef)
  'شُكْرًا', // 13 (tanwin fath before alef)
  'وَعَلَّمَ', // 14
  'الْمُعَلِ\u0651مُ', // 15 (kasra before shadda)
  'التَّلَامِيذَ', // 16
  'قِرَاءَةَ', // 17
  'الْكُتُبِ', // 18
  'الْعَرَبِيَّةِ', // 19
  'بِوُضُوحٍ', // 20
  'مُـحَمَّدٌ', // 21 (medial tatweel)
  'يَقْرَأُ', // 22 (partly/fully vowelled with hamza)
  'كِتاباً', // 23 (partly vowelled + tanwin on alef)
  'جديداً', // 24 (tanwin on alef only)
  'في', // 25 (bare)
  'المكتبة', // 26 (bare)
  'الكبيرة', // 27 (bare)
  'صباح', // 28 (bare)
  'الشَمسِ', // 29 (sun letter missing shadda)
  'وَالنُّورِ', // 30 (clitic + sun letter with shadda)
  'هٰذَا', // 31 (dagger alef)
  'ذٰلِكَ', // 32 (dagger alef)
  'كُ\u200Cتُبٌ', // 33 (ZWNJ between letters)
  'مُ\u200Dعَلِّمٌ', // 34 (ZWJ between letters)
  'قَالَ\u06D6', // 35 (Quranic waqf mark)
  'سَلَامٌ\u06DA', // 36 (Quranic jeem stop)
  'عِلْمَ\u064Eاً', // 37 (duplicate fatha)
  'أَكْبَرُ', // 38 (hamza above alef)
  'إِسْلَامٌ', // 39 (hamza below alef)
  'آيَةٌ', // 40 (alef madda + ta marbuta)
] as const

describe('hasHarakat', () => {
  it('detects standard harakat and dagger alef', () => {
    expect(hasHarakat('مُحَمَّد')).toBe(true)
    expect(hasHarakat('هٰذا')).toBe(true)
    expect(hasHarakat('\u064B')).toBe(true)
    expect(hasHarakat('\u0652')).toBe(true)
  })

  it('returns false for bare Arabic, tatweel, Quranic stop signs, Latin, emoji and empty text', () => {
    expect(hasHarakat('')).toBe(false)
    expect(hasHarakat('محمد')).toBe(false)
    expect(hasHarakat('مـحمد')).toBe(false)
    expect(hasHarakat('قال\u06D6')).toBe(false)
    expect(hasHarakat('Hello world 123')).toBe(false)
    expect(hasHarakat('📚 👨‍👩‍👧‍👦')).toBe(false)
    expect(hasHarakat(null as unknown as string)).toBe(false)
    expect(hasHarakat(undefined as unknown as string)).toBe(false)
  })
})

describe('stripHarakat', () => {
  it('removes fatha, damma, kasra, sukun, shadda, tanwin and dagger alef by default', () => {
    expect(stripHarakat('مُحَمَّدٌ')).toBe('محمد')
    expect(stripHarakat('بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ')).toBe('بسم الله الرحمن الرحيم')
    expect(stripHarakat('شُكْرًا جَزِيلًا وَعِلْمٍ نَافِعٍ')).toBe('شكرا جزيلا وعلم نافع')
    expect(stripHarakat('هٰذَا ذٰلِكَ')).toBe('هذا ذلك')
  })

  it('keeps dagger alef when daggerAlef is false or listed in keep', () => {
    expect(stripHarakat('هٰذَا', { daggerAlef: false })).toBe('هٰذا')
    expect(stripHarakat('هٰذَا', { keep: ['\u0670'] })).toBe('هٰذا')
  })

  it('respects the keep list for shadda or specific vowels', () => {
    expect(stripHarakat('مُحَمَّدٌ', { keep: ['\u0651'] })).toBe('محمّد')
    expect(stripHarakat('شُكْرًا', { keep: ['\u064B'] })).toBe('شكرًا')
    expect(stripHarakat('مُـحَمَّد', { tatweel: true, keep: ['\u0640'] })).toBe('مـحمد')
  })

  it('keeps Quranic annotation marks by default and removes them when quranic is true', () => {
    const verse = 'قَالَ\u06D6 سُو\u0653ءَ \u06DE الرَّحْمٰنِ\u0615\u06E1'
    expect(stripHarakat(verse)).toBe('قال\u06D6 سو\u0653ء \u06DE الرحمن\u0615\u06E1')
    expect(stripHarakat(verse, { quranic: true })).toBe('قال سوء  الرحمن')
    expect(stripHarakat('قَالَ\u06D6', { quranic: true, keep: ['\u06D6'] })).toBe('قال\u06D6')
  })

  it('keeps tatweel by default and removes it when tatweel is true', () => {
    expect(stripHarakat('مُـحَــمَّد')).toBe('مـحــمد')
    expect(stripHarakat('مُـحَــمَّد', { tatweel: true })).toBe('محمد')
  })

  it('preserves base letters, ZWJ, ZWNJ, bidi controls, Latin text and emoji', () => {
    expect(stripHarakat('أَحْمَد إِسْلَام آيَة ة ى')).toBe('أحمد إسلام آية ة ى')
    expect(stripHarakat('كُ\u200Cتُ\u200Dب')).toBe('ك\u200Cت\u200Dب')
    expect(stripHarakat('\u2067مُحَمَّد\u2069 \u2066Vue 3\u2069')).toBe('\u2067محمد\u2069 \u2066Vue 3\u2069')
    expect(stripHarakat('Hello café 123 📚 👨‍👩‍👧‍👦')).toBe('Hello café 123 📚 👨‍👩‍👧‍👦')
    expect(stripHarakat('كتاباً')).toBe('كتابا')
    expect(stripHarakat('')).toBe('')
    expect(stripHarakat('\u064E\u0651\u0650')).toBe('')
    expect(stripHarakat(null as unknown as string)).toBe('')
  })
})

describe('inspectHarakat', () => {
  it('computes letter count, marked count, coverage and per-word stats', () => {
    const muhammad = 'مُحَم\u0651\u064Eدٌ'
    const result = inspectHarakat(`${muhammad} يقرأ كِتاباً`)
    expect(result.letters).toBe(13) // 4 + 4 + 5
    expect(result.marked).toBe(6) // 4 + 0 + 2
    expect(result.coverage).toBeCloseTo(6 / 13, 10)
    expect(result.issues).toEqual([])
    expect(result.words).toEqual([
      { text: muhammad, start: 0, end: 9, marked: 4, missingShadda: false },
      { text: 'يقرأ', start: 10, end: 14, marked: 0, missingShadda: false },
      { text: 'كِتاباً', start: 15, end: 22, marked: 2, missingShadda: false },
    ])
  })

  it('detects missingShadda on vowelled definite sun-letter words but not bare or moon-letter words', () => {
    const alShams = 'الش\u0651\u064Eمسُ'
    const biAlSalam = 'بِالس\u0651\u064Eلامِ'
    const lilNas = 'لِلن\u0651\u064Eاسِ'
    const alladhi = 'ال\u0651\u064Eذِي'
    const text = `الشَمسُ ${alShams} الشمس القَمَرُ وَالسَلامُ ${biAlSalam} لِلنَاسِ ${lilNas} ${alladhi} اِلْتَقَى أَلَمٌ`
    const { words, issues } = inspectHarakat(text)
    expect(issues).toEqual([])
    expect(words.map(w => [w.text, w.missingShadda])).toEqual([
      ['الشَمسُ', true],
      [alShams, false],
      ['الشمس', false],
      ['القَمَرُ', false],
      ['وَالسَلامُ', true],
      [biAlSalam, false],
      ['لِلنَاسِ', true],
      [lilNas, false],
      [alladhi, false],
      ['اِلْتَقَى', false],
      ['أَلَمٌ', false],
    ])
  })

  it('reports all four issue codes with exact UTF-16 code unit offsets', () => {
    // orphan-mark at start and after space
    const orphan = '\u064Eكتاب \u064F'
    expect(inspectHarakat(orphan).issues).toEqual([
      { code: 'orphan-mark', start: 0, end: 1 },
      { code: 'orphan-mark', start: 6, end: 7 },
    ])

    // mark-on-non-letter on digit, emoji (surrogate pair) and tatweel
    const nonLetter = '5\u064E 📚\u064F ـ\u0650'
    const nonLetterIssues = inspectHarakat(nonLetter).issues
    expect(nonLetterIssues).toEqual([
      { code: 'mark-on-non-letter', start: 1, end: 2 },
      { code: 'mark-on-non-letter', start: 5, end: 6 },
      { code: 'mark-on-non-letter', start: 8, end: 9 },
    ])
    for (const issue of nonLetterIssues) {
      expect(nonLetter.slice(issue.start, issue.end)).toMatch(/^[\u064B-\u0652\u0670]+$/)
    }

    // double-vowel (same vowel and conflicting vowels)
    const doubleVowel = 'ب\u064E\u064E ت\u064E\u064F'
    expect(inspectHarakat(doubleVowel).issues).toEqual([
      { code: 'double-vowel', start: 1, end: 3 },
      { code: 'double-vowel', start: 5, end: 7 },
    ])

    // order (kasra before shadda)
    const reversed = 'رَب\u0650\u0651'
    expect(inspectHarakat(reversed).issues).toEqual([
      { code: 'order', start: 3, end: 5 },
    ])
    expect(reversed.slice(3, 5)).toBe('\u0650\u0651')
  })

  it('handles edge cases: empty string, only marks, ZWJ/ZWNJ, Latin, emoji, bidi controls and tanwin on alef', () => {
    expect(inspectHarakat('')).toEqual({
      letters: 0,
      marked: 0,
      coverage: 0,
      words: [],
      issues: [],
    })

    expect(inspectHarakat('\u064E\u0651')).toEqual({
      letters: 0,
      marked: 0,
      coverage: 0,
      words: [],
      issues: [{ code: 'orphan-mark', start: 0, end: 2 }],
    })

    expect(inspectHarakat('Hello world 123 📚')).toEqual({
      letters: 0,
      marked: 0,
      coverage: 0,
      words: [],
      issues: [],
    })

    const withJoiners = 'كُ\u200Cتُ\u200Dب'
    const joinerInfo = inspectHarakat(withJoiners)
    expect(joinerInfo.letters).toBe(3)
    expect(joinerInfo.marked).toBe(2)
    expect(joinerInfo.words).toEqual([
      { text: withJoiners, start: 0, end: withJoiners.length, marked: 2, missingShadda: false },
    ])
    expect(joinerInfo.issues).toEqual([])

    const muhammad = 'مُحَم\u0651\u064Eد'
    const withBidiAndEmoji = `📚 \u2067${muhammad}\u2069 \u2066Vue\u2069`
    const bidiInfo = inspectHarakat(withBidiAndEmoji)
    expect(bidiInfo.words).toHaveLength(1)
    expect(bidiInfo.words[0]).toEqual({
      text: muhammad,
      start: 4,
      end: 12,
      marked: 3,
      missingShadda: false,
    })
    expect(withBidiAndEmoji.slice(bidiInfo.words[0]!.start, bidiInfo.words[0]!.end)).toBe(muhammad)
    expect(bidiInfo.issues).toEqual([])

    const tanwinOnAlef = inspectHarakat('كتاباً')
    expect(tanwinOnAlef.letters).toBe(5)
    expect(tanwinOnAlef.marked).toBe(1)
    expect(tanwinOnAlef.issues).toEqual([])
  })
})

describe('normalizeHarakat', () => {
  it('reorders shadda + kasra in both directions to one canonical order', () => {
    const shaddaFirst = 'رَب\u0651\u0650'
    const kasraFirst = 'رَب\u0650\u0651'
    expect(normalizeHarakat(shaddaFirst)).toBe(shaddaFirst)
    expect(normalizeHarakat(kasraFirst)).toBe(shaddaFirst)
    expect(normalizeHarakat(shaddaFirst)).toBe(normalizeHarakat(kasraFirst))

    expect(normalizeHarakat(shaddaFirst, { order: 'vowel-first' })).toBe(kasraFirst)
    expect(normalizeHarakat(kasraFirst, { order: 'vowel-first' })).toBe(kasraFirst)
  })

  it('deduplicates repeated or conflicting vowels when dedupe is true and keeps them when false', () => {
    expect(normalizeHarakat('ب\u064E\u064E ت\u064E\u064F ث\u0651\u0651\u0650\u064E')).toBe('ب\u064E ت\u064E ث\u0651\u0650')
    expect(normalizeHarakat('ب\u064E\u0651\u064F', { dedupe: false })).toBe('ب\u0651\u064E\u064F')
  })

  it('drops orphan marks and marks after spaces or digits by default, and keeps them when dropOrphans is false', () => {
    expect(normalizeHarakat('\u064Eكتاب \u064F 5\u064E ٥\u0650')).toBe('كتاب  5 ٥')
    expect(normalizeHarakat('\u064E\u0651')).toBe('')
    expect(normalizeHarakat('\u064Eكتاب 5\u064E', { dropOrphans: false })).toBe('\u064Eكتاب 5\u064E')
  })

  it('never changes base letters, bidi controls, joiners, tatweel, Quranic marks, Latin or emoji', () => {
    const text = '\u2067أَحْمَد إِسْلَام آيَة ة ى كُ\u200Cتُ\u200Dب مُـحَمِ\u0651د قَالَ\u06D6 كتاباً\u2069 \u2066Vue\u2069 📚 👨‍👩‍👧‍👦'
    const normalized = normalizeHarakat(text)
    expect(normalized).toBe(
      '\u2067أَحْمَد إِسْلَام آيَة ة ى كُ\u200Cتُ\u200Dب مُـحَم\u0651\u0650د قَالَ\u06D6 كتاباً\u2069 \u2066Vue\u2069 📚 👨‍👩‍👧‍👦',
    )
    expect(normalizeHarakat('')).toBe('')
    expect(normalizeHarakat(null as unknown as string)).toBe('')
  })

  it('preserves NFD decomposed hamza letters without dropping their harakat', () => {
    const nfd = 'أَ إِ'.normalize('NFD')
    expect(normalizeHarakat(nfd)).toBe(nfd)
    expect(inspectHarakat(nfd).issues).toEqual([])
  })
})

describe('40-word Arabic fixture property tests', () => {
  it('contains exactly 40 Arabic words and satisfies round-trip, idempotence and offset invariants', () => {
    expect(FORTY_WORD_FIXTURE).toHaveLength(40)
    const sentence = FORTY_WORD_FIXTURE.join(' ')

    // Round-trip: strip(normalize(x)) === strip(x) for every word and the full text
    for (const word of FORTY_WORD_FIXTURE) {
      expect(stripHarakat(normalizeHarakat(word))).toBe(stripHarakat(word))
      expect(stripHarakat(normalizeHarakat(word, { order: 'vowel-first' }))).toBe(stripHarakat(word))
      expect(stripHarakat(normalizeHarakat(word), { quranic: true, tatweel: true }))
        .toBe(stripHarakat(word, { quranic: true, tatweel: true }))

      // Idempotence and zero remaining issues after normalization
      const normalized = normalizeHarakat(word)
      expect(normalizeHarakat(normalized)).toBe(normalized)
      expect(inspectHarakat(normalized).issues).toEqual([])

      // Stripped text has no harakat remaining
      expect(hasHarakat(stripHarakat(word))).toBe(false)
    }

    expect(stripHarakat(normalizeHarakat(sentence))).toBe(stripHarakat(sentence))
    expect(normalizeHarakat(normalizeHarakat(sentence))).toBe(normalizeHarakat(sentence))
    expect(inspectHarakat(normalizeHarakat(sentence)).issues).toEqual([])

    // Inspection word count and exact UTF-16 slices
    const info = inspectHarakat(sentence)
    expect(info.words).toHaveLength(40)
    expect(info.coverage).toBeGreaterThan(0)
    expect(info.coverage).toBeLessThanOrEqual(1)
    expect(info.words.reduce((sum, w) => sum + w.marked, 0)).toBe(info.marked)
    for (const w of info.words) {
      expect(sentence.slice(w.start, w.end)).toBe(w.text)
    }
    for (const issue of info.issues) {
      expect(issue.start).toBeGreaterThanOrEqual(0)
      expect(issue.end).toBeGreaterThan(issue.start)
      expect(issue.end).toBeLessThanOrEqual(sentence.length)
    }
  })
})
