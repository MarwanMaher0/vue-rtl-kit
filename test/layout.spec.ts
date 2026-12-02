// @vitest-environment node
/**
 * The layout module is pure: this file runs with no `window` and no
 * `document`, so every assertion below doubles as proof that `convertLayout`,
 * `guessLayoutMistake`, `useLayoutFix` and the index that exports them import
 * and run on a server.
 *
 * The key table is written out again here from Microsoft's Arabic (101)
 * chart (KLID 00000401) instead of importing the implementation's one, so a
 * typo in `src/layout.ts` fails this file rather than being agreed with.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { convertLayout, guessLayoutMistake, useLayoutFix } from '../src'
import type { ConvertLayoutOptions, GuessLayoutMistakeOptions, KeyboardLayout, LayoutMistake } from '../src'

type Row = readonly [us: string, usShift: string, ar: string, arShift: string]

/** `[US key, US Shift+key, Arabic key, Arabic Shift+key]` for all 47 keys. */
const TABLE: readonly Row[] = [
  ['`', '~', 'ذ', 'ّ'],
  ['1', '!', '1', '!'],
  ['2', '@', '2', '@'],
  ['3', '#', '3', '#'],
  ['4', '$', '4', '$'],
  ['5', '%', '5', '%'],
  ['6', '^', '6', '^'],
  ['7', '&', '7', '&'],
  ['8', '*', '8', '*'],
  ['9', '(', '9', ')'],
  ['0', ')', '0', '('],
  ['-', '_', '-', '_'],
  ['=', '+', '=', '+'],
  ['q', 'Q', 'ض', 'َ'],
  ['w', 'W', 'ص', 'ً'],
  ['e', 'E', 'ث', 'ُ'],
  ['r', 'R', 'ق', 'ٌ'],
  ['t', 'T', 'ف', 'لإ'],
  ['y', 'Y', 'غ', 'إ'],
  ['u', 'U', 'ع', '‘'],
  ['i', 'I', 'ه', '÷'],
  ['o', 'O', 'خ', '×'],
  ['p', 'P', 'ح', '؛'],
  ['[', '{', 'ج', '<'],
  [']', '}', 'د', '>'],
  ['\\', '|', '\\', '|'],
  ['a', 'A', 'ش', 'ِ'],
  ['s', 'S', 'س', 'ٍ'],
  ['d', 'D', 'ي', ']'],
  ['f', 'F', 'ب', '['],
  ['g', 'G', 'ل', 'لأ'],
  ['h', 'H', 'ا', 'أ'],
  ['j', 'J', 'ت', 'ـ'],
  ['k', 'K', 'ن', '،'],
  ['l', 'L', 'م', '/'],
  [';', ':', 'ك', ':'],
  ["'", '"', 'ط', '"'],
  ['z', 'Z', 'ئ', '~'],
  ['x', 'X', 'ء', 'ْ'],
  ['c', 'C', 'ؤ', '}'],
  ['v', 'V', 'ر', '{'],
  ['b', 'B', 'لا', 'لآ'],
  ['n', 'N', 'ى', 'آ'],
  ['m', 'M', 'ة', '’'],
  [',', '<', 'و', ','],
  ['.', '>', 'ز', '.'],
  ['/', '?', 'ظ', '؟'],
]

const US_BASE = '`1234567890-=' + 'qwertyuiop[]\\' + "asdfghjkl;'" + 'zxcvbnm,./'
const US_SHIFT = '~!@#$%^&*()_+' + 'QWERTYUIOP{}|' + 'ASDFGHJKL:"' + 'ZXCVBNM<>?'

/** Every character of the main block of a US keyboard, both layers. */
const US_MAIN_BLOCK = US_BASE + US_SHIFT

/** Every Arabic (101) base-layer letter, hamza forms included. */
const ARABIC_BASE_LETTERS = [...'ذضصثقفغعهخحجدشسيبلاتنمكطئءؤرتىةوزظ']

const us = (text: string): string => convertLayout(text, { from: 'us', to: 'ar' })
const ar = (text: string): string => convertLayout(text, { from: 'ar', to: 'us' })

describe('convertLayout: the key table', () => {
  it('maps every US key, shifted and unshifted, to Arabic (101)', () => {
    const results = TABLE.map(([key, shifted]) => [key, us(key), shifted, us(shifted)])
    expect(results).toEqual(TABLE.map(([key, shifted, arKey, arShifted]) => [key, arKey, shifted, arShifted]))
  })

  it('maps every Arabic (101) output back to the US key that types it', () => {
    const results = TABLE.map(([, , arKey, arShifted]) => [arKey, ar(arKey), arShifted, ar(arShifted)])
    expect(results).toEqual(TABLE.map(([key, shifted, arKey, arShifted]) => [arKey, key, arShifted, shifted]))
  })

  it('covers every key of the main block exactly once on both sides', () => {
    const usSide = TABLE.flatMap(([key, shifted]) => [key, shifted])
    const arSide = TABLE.flatMap(([, , arKey, arShifted]) => [arKey, arShifted])

    expect(TABLE).toHaveLength(47)
    expect(usSide).toHaveLength(US_MAIN_BLOCK.length)
    expect(new Set(usSide).size).toBe(usSide.length)
    expect([...usSide].sort().join('')).toBe([...US_MAIN_BLOCK].sort().join(''))
    expect(new Set(arSide).size).toBe(arSide.length)
    for (const letter of ARABIC_BASE_LETTERS) expect(arSide).toContain(letter)
  })

  it('leaves digits unchanged in both directions', () => {
    for (const digit of '0123456789') {
      expect(us(digit)).toBe(digit)
      expect(ar(digit)).toBe(digit)
    }
    expect(us('1234567890')).toBe('1234567890')
    expect(us('q 101 / 2024')).toBe('ض 101 ظ 2024')
    expect(ar('ض 101 ظ 2024')).toBe('q 101 / 2024')
    // Arabic-Indic and Persian digits are on neither layout.
    expect(us('٢٠٢۴')).toBe('٢٠٢۴')
    expect(ar('٢٠٢۴')).toBe('٢٠٢۴')
  })

  it('maps the lam-alef key in both directions', () => {
    expect(us('b')).toBe('لا')
    expect(us('B')).toBe('لآ')
    expect(us('g')).toBe('ل')
    expect(us('G')).toBe('لأ')
    expect(us('t')).toBe('ف')
    expect(us('T')).toBe('لإ')

    expect(ar('لا')).toBe('b')
    expect(ar('لآ')).toBe('B')
    expect(ar('لأ')).toBe('G')
    expect(ar('لإ')).toBe('T')
  })

  it('reads a lam-alef inside a word as the one key that types it', () => {
    expect(ar('سلام')).toBe('sbl')
    expect(us('sbl')).toBe('سلام')
    expect(ar('السلام عليكم')).toBe('hgsbl ugd;l')
    expect(us('hgsbl ugd;l')).toBe('السلام عليكم')
  })

  it('converts the shifted Arabic layer: harakat, hamza forms and punctuation', () => {
    expect(us('Q')).toBe('َ')
    expect(us('X')).toBe('ْ')
    expect(us('J')).toBe('ـ')
    expect(us('H')).toBe('أ')
    expect(us('Y')).toBe('إ')
    expect(us('N')).toBe('آ')
    expect(us('P')).toBe('؛')
    expect(us('K')).toBe('،')
    expect(us('?')).toBe('؟')

    expect(ar('؛')).toBe('P')
    expect(ar('،')).toBe('K')
    expect(ar('؟')).toBe('?')
    expect(ar('ـ')).toBe('J')
  })

  it('follows the layout for the punctuation the two layouts disagree on', () => {
    expect(us('(')).toBe(')')
    expect(us(')')).toBe('(')
    expect(us(',')).toBe('و')
    expect(us('<')).toBe(',')
    expect(us('.')).toBe('ز')
    expect(us('>')).toBe('.')
    expect(us('/')).toBe('ظ')

    expect(ar(',')).toBe('<')
    expect(ar('.')).toBe('>')
    expect(ar('و')).toBe(',')
    expect(ar('ز')).toBe('.')
    expect(ar('ظ')).toBe('/')
  })

  it('passes characters with no counterpart through untouched', () => {
    const noCounterpart = ' \n\t—…👋 שלום Ж ٢٠٢۴ ﷺ'
    expect(us(noCounterpart)).toBe(noCounterpart)
    expect(ar(noCounterpart)).toBe(noCounterpart)
    expect(us('👋\n')).toBe('👋\n')
    expect(us('')).toBe('')
  })

  it('returns the text unchanged when from and to are the same layout', () => {
    const options = { from: 'us', to: 'us' } as const satisfies ConvertLayoutOptions
    expect(convertLayout('مرحبا hello', options)).toBe('مرحبا hello')
    expect(convertLayout('', { from: 'ar', to: 'ar' })).toBe('')
  })

  it('accepts both directions through the public options type', () => {
    const layouts: [KeyboardLayout, KeyboardLayout][] = [['us', 'ar'], ['ar', 'us']]
    expect(layouts.map(([from, to]) => convertLayout('qQ', { from, to }))).toEqual(['ضَ', 'qQ'])
  })
})

describe('convertLayout round trips', () => {
  it('round-trips every key of the table in both directions', () => {
    for (const [key, shifted, arKey, arShifted] of TABLE) {
      expect({ key, back: ar(us(key)) }).toEqual({ key, back: key })
      expect({ key: shifted, back: ar(us(shifted)) }).toEqual({ key: shifted, back: shifted })
      expect({ key: arKey, back: us(ar(arKey)) }).toEqual({ key: arKey, back: arKey })
      expect({ key: arShifted, back: us(ar(arShifted)) }).toEqual({ key: arShifted, back: arShifted })
    }
  })

  it('round-trips Latin text with digits, spaces and punctuation', () => {
    const samples = [
      'Hello, world! (2024) 100%',
      'The quick brown fox jumps over the lazy dog.',
      'name: test?q=1&lang=ar',
      'vue-rtl-kit 0.1.1 (MIT)',
      '24/7 support, e.g. via mail@example.org',
    ]
    for (const sample of samples) {
      expect({ sample, back: ar(us(sample)) }).toEqual({ sample, back: sample })
    }
  })

  it('round-trips Arabic text with digits, spaces and punctuation', () => {
    const samples = [
      'أهلاً وسهلاً — كيف حالك؟',
      'السلام عليكم ورحمة الله وبركاته',
      'مرحبا بالعالم 👋 منتجات ٢٠٢٤ / 2024',
      'سؤال: هل الخدمة متاحة 24/7؟',
      'القرية، الطريق الخامس؛ نعم!',
    ]
    for (const sample of samples) {
      expect({ sample, back: us(ar(sample)) }).toEqual({ sample, back: sample })
    }
  })

  it('documents the single US sequence that is not its own way back', () => {
    // `g` then `h` types لا on the Arabic layout, and لا is the `b` key.
    expect(us('gh')).toBe('لا')
    expect(ar('لا')).toBe('b')
    expect(ar(us('gh'))).toBe('b')
    // Every other pair of US letters round-trips, `g` and `h` apart included.
    expect(ar(us('g h'))).toBe('g h')
    expect(ar(us('hg'))).toBe('hg')
  })
})

describe('guessLayoutMistake: real mistakes', () => {
  it('flags Arabic meant but typed on the US layout', () => {
    const cases: [typed: string, meant: string][] = [
      [';jhf', 'كتاب'],
      ['lvpfh', 'مرحبا'],
      ['sbl', 'سلام'],
      ['hgsbl', 'السلام'],
    ]
    for (const [typed, meant] of cases) {
      const guess: LayoutMistake = guessLayoutMistake(typed)
      expect({ typed, ...guess }).toEqual({
        typed,
        mistaken: true,
        from: 'us',
        to: 'ar',
        converted: meant,
        score: expect.any(Number),
      })
      expect(guess.score).toBeGreaterThanOrEqual(0.6)
    }
    expect(guessLayoutMistake(';jhf').converted).toBe('كتاب')
  })

  it('flags English meant but typed on the Arabic layout', () => {
    const cases: [typed: string, meant: string][] = [
      ['اثممخ', 'hello'],
      ['لاخخن', 'book'],
      ['قثشؤف', 'react'],
      ['فاث', 'the'],
      ['صخقمي', 'world'],
    ]
    for (const [typed, meant] of cases) {
      const guess = guessLayoutMistake(typed)
      expect({ typed, mistaken: guess.mistaken, from: guess.from, to: guess.to, converted: guess.converted })
        .toEqual({ typed, mistaken: true, from: 'ar', to: 'us', converted: meant })
      expect(guess.score).toBeGreaterThanOrEqual(0.6)
    }
  })

  it('flags Latin key-mash that is not an English word, however it converts', () => {
    expect(guessLayoutMistake('hgjv')).toEqual({
      mistaken: true, from: 'us', to: 'ar', converted: 'التر', score: 0.65,
    })
    expect(guessLayoutMistake('hgjvs').mistaken).toBe(true)
    expect(guessLayoutMistake('ghjkl').mistaken).toBe(true)
  })

  it('keeps flagging every key-mash it is documented to flag, `ugd;l` included', () => {
    const flagged: [typed: string, meant: string, score: number][] = [
      ['lvpfh', 'مرحبا', 1],
      ['hgsbl', 'السلام', 1],
      ['ugd;l', 'عليكم', 0.75],
      ['hgjv', 'التر', 0.65],
    ]
    for (const [typed, meant, score] of flagged) {
      const guess = guessLayoutMistake(typed)
      expect({ typed, ...guess }).toEqual({
        typed, mistaken: true, from: 'us', to: 'ar', converted: meant, score,
      })
    }
  })

  it('returns the score in [0, 1] and the converted text only when mistaken', () => {
    const mistaken = guessLayoutMistake('lvpfh')
    expect(mistaken.score).toBeGreaterThan(0.6)
    expect(mistaken.converted).toBe('مرحبا')

    const fine = guessLayoutMistake('مرحبا بالعالم')
    expect(fine.converted).toBe('مرحبا بالعالم')
    expect(fine.score).toBeGreaterThanOrEqual(0)
    expect(fine.score).toBeLessThan(0.6)
  })
})

describe('guessLayoutMistake: text that must not be flagged', () => {
  it('does not flag correct Arabic text', () => {
    const correct = [
      'مرحبا بالعالم',
      'السلام عليكم ورحمة الله',
      'كتاب مدرسة ولد وبنت',
      'كيف حالك اليوم',
      'القاهرة الجديدة',
      'البحث عن المنتجات',
      'مُحَمَّد',
      'لا شيء هنا',
    ]
    for (const text of correct) {
      const guess = guessLayoutMistake(text)
      expect({ text, mistaken: guess.mistaken }).toEqual({ text, mistaken: false })
      expect(guess.score).toBeLessThan(0.6)
    }
  })

  it('does not flag correct English text', () => {
    const correct = [
      'hello world',
      'The quick brown fox jumps over the lazy dog',
      'search for a product',
      'React hooks documentation',
      'HTML and CSS',
      'npm install vue-rtl-kit',
      'iPhone 15',
      'JSON data',
      'vue',
      'xyz',
    ]
    for (const text of correct) {
      const guess = guessLayoutMistake(text)
      expect({ text, mistaken: guess.mistaken, converted: guess.converted })
        .toEqual({ text, mistaken: false, converted: text })
      expect(guess.score).toBeLessThan(0.6)
    }
  })

  it('does not flag URLs, e-mail addresses, numbers or punctuation', () => {
    const untouched = [
      'https://example.com/docs?q=1',
      'https://github.com/MarwanMaher0/vue-rtl-kit',
      'name@example.org',
      'user+tag@sub.example.co',
      '2024',
      '٢٠٢٤',
      '2024-12-02 10:30',
      '١٢٣٤٥',
      '?!',
      '👋',
    ]
    for (const text of untouched) {
      const guess = guessLayoutMistake(text)
      expect({ text, mistaken: guess.mistaken, converted: guess.converted })
        .toEqual({ text, mistaken: false, converted: text })
      expect(guess.score).toBeLessThan(0.6)
    }
  })

  it('examines nothing below the default minimum of three letters', () => {
    for (const text of ['', '👋', '42', 'ab', 'hi', 'ok', '?!', '١٢']) {
      expect(guessLayoutMistake(text)).toEqual({
        mistaken: false, from: 'us', to: 'ar', converted: text, score: 0,
      })
    }
    expect(guessLayoutMistake('مرحبا').from).toBe('ar')
    expect(guessLayoutMistake('مرحبا').mistaken).toBe(false)
  })

  it('does not flag text that already mixes Arabic and Latin letters', () => {
    expect(guessLayoutMistake('كتاب book')).toEqual({
      mistaken: false, from: 'us', to: 'ar', converted: 'كتاب book', score: 0,
    })
    expect(guessLayoutMistake('مرحبا hello').mistaken).toBe(false)
    expect(guessLayoutMistake('مرحبا hello').converted).toBe('مرحبا hello')
    expect(guessLayoutMistake('Vue عربي').mistaken).toBe(false)
  })

  it('does not flag all-caps abbreviations', () => {
    expect(guessLayoutMistake('HTTP').mistaken).toBe(false)
    expect(guessLayoutMistake('HTML').mistaken).toBe(false)
    expect(guessLayoutMistake('JPEG').mistaken).toBe(false)
  })

  it('does not flag a technical token or a vowel-less word typed in a search box', () => {
    // Each of these used to be read as a key-mash: four or more lowercase
    // letters and no `aeiou` in `html`, `crypt` or `psst`.
    const reported = ['html', 'http', 'ctrl', 'scss', 'crypt', 'rhythm', 'psst']
    const tokens = [
      'css', 'https', 'url', 'api', 'rtl', 'pdf', 'npm', 'src', 'sql', 'php', 'ssh', 'ftp',
      'dns', 'cdn', 'alt', 'tab', 'json', 'yaml',
    ]
    for (const text of [...reported, ...tokens]) {
      const guess = guessLayoutMistake(text)
      expect({ text, mistaken: guess.mistaken, converted: guess.converted })
        .toEqual({ text, mistaken: false, converted: text })
      expect(guess.score).toBeLessThan(0.6)
    }

    // `y` is a vowel, so these two are not key-mash either.
    expect(guessLayoutMistake('crypt').score).toBe(0.4)
    expect(guessLayoutMistake('rhythm').score).toBe(0.4)

    // The bonus itself is untouched: real key-mash is still flagged.
    expect(guessLayoutMistake('hgjv').mistaken).toBe(true)
    expect(guessLayoutMistake('ghjkl').mistaken).toBe(true)
  })
})

describe('guessLayoutMistake options', () => {
  it('examines nothing below minLength, which defaults to 3 letters', () => {
    expect(guessLayoutMistake('hg')).toEqual({
      mistaken: false, from: 'us', to: 'ar', converted: 'hg', score: 0,
    })
    expect(guessLayoutMistake('hgjvs').mistaken).toBe(true)
    expect(guessLayoutMistake('hgjvs', { minLength: 6 })).toEqual({
      mistaken: false, from: 'us', to: 'ar', converted: 'hgjvs', score: 0,
    })
    expect(guessLayoutMistake('hello', { minLength: 6 }).mistaken).toBe(false)
    expect(guessLayoutMistake('ab', { minLength: 2 }).mistaken).toBe(false)
  })

  it('uses an application vocabulary as evidence in both directions', () => {
    expect(guessLayoutMistake('oqhv').mistaken).toBe(false)
    expect(guessLayoutMistake('oqhv', { words: ['خضار'] })).toEqual({
      mistaken: true, from: 'us', to: 'ar', converted: 'خضار', score: 0.75,
    })

    const english: GuessLayoutMistakeOptions = { words: ['canvas'] }
    expect(guessLayoutMistake('ؤشىرشس').mistaken).toBe(false)
    expect(guessLayoutMistake('ؤشىرشس', english)).toEqual({
      mistaken: true, from: 'ar', to: 'us', converted: 'canvas', score: 0.75,
    })

    // The same vocabulary keeps the correct text out of the hint.
    expect(guessLayoutMistake('canvas', english)).toEqual({
      mistaken: false, from: 'us', to: 'ar', converted: 'canvas', score: 0.05,
    })
    expect(guessLayoutMistake('خضار').mistaken).toBe(false)
  })

  it('matches application words case-insensitively and as whole words', () => {
    expect(guessLayoutMistake('ؤشىرشس', { words: ['Canvas'] }).mistaken).toBe(true)
    expect(guessLayoutMistake('ؤشىرشس', { words: ['canvases'] }).mistaken).toBe(false)
    expect(guessLayoutMistake('oqhv', { words: ['خضار طازج'] }).converted).toBe('خضار')
  })

  it('treats empty options like no options', () => {
    expect(guessLayoutMistake('lvpfh', {})).toEqual(guessLayoutMistake('lvpfh'))
    expect(guessLayoutMistake('lvpfh', { words: [] })).toEqual(guessLayoutMistake('lvpfh'))
  })
})

describe('the value a live field can hold', () => {
  const NEUTRAL: LayoutMistake = { mistaken: false, from: 'us', to: 'ar', converted: '', score: 0 }

  it('answers null and undefined with the neutral result instead of throwing', () => {
    expect(guessLayoutMistake(null)).toEqual(NEUTRAL)
    expect(guessLayoutMistake(undefined)).toEqual(NEUTRAL)
    expect(guessLayoutMistake(null, { minLength: 6 })).toEqual(NEUTRAL)
    expect(guessLayoutMistake(undefined, { words: ['كتاب'] })).toEqual(NEUTRAL)
  })

  it('treats any non-string as an empty string', () => {
    for (const value of [null, undefined, 42, true, {}, []] as unknown[]) {
      const guess = guessLayoutMistake(value as string)
      expect({ value, mistaken: guess.mistaken, converted: guess.converted, score: guess.score })
        .toEqual({ value, mistaken: false, converted: '', score: 0 })
      expect(['us', 'ar']).toContain(guess.from)
    }
  })

  it('never throws on a non-string handed to convertLayout', () => {
    expect(convertLayout(null as unknown as string, { from: 'us', to: 'ar' })).toBe(null)
    expect(convertLayout(undefined as unknown as string, { from: 'ar', to: 'us' })).toBe(undefined)
    expect(convertLayout('')).toBe('')
  })

  it('converts with the default layouts when options is omitted', () => {
    expect(convertLayout(';jhf')).toBe('كتاب')
    expect(convertLayout('hello', undefined)).toBe('اثممخ')
    expect(convertLayout('b')).toBe('لا')
    expect(convertLayout('42')).toBe('42')
    expect(convertLayout('')).toBe('')
    // An explicit pair still wins over the default.
    expect(convertLayout(';jhf', { from: 'us', to: 'ar' })).toBe('كتاب')
    expect(convertLayout('كتاب', { from: 'ar', to: 'us' })).toBe(';jhf')
    expect(convertLayout('lvpfh', { from: 'us', to: 'us' })).toBe('lvpfh')
  })

  it('gives the same answer through the composable and through the function', () => {
    expect(useLayoutFix(null).apply()).toBe('')
    expect(useLayoutFix(null).mistaken.value).toBe(false)
    expect(useLayoutFix(undefined).suggestion.value).toBe('')
    expect(useLayoutFix(() => null).mistaken.value).toBe(false)
  })
})

describe('the composable exported from the index', () => {
  it('needs no DOM to read a result', () => {
    expect(typeof document).toBe('undefined')
    expect(typeof useLayoutFix).toBe('function')
    const { mistaken, suggestion, apply } = useLayoutFix(';jhf')
    expect(mistaken.value).toBe(true)
    expect(suggestion.value).toBe('كتاب')
    expect(apply()).toBe('كتاب')
  })
})
/**
 * The documentation is executable: every `convertLayout(...) // 'result'`,
 * `guessLayoutMistake(...) // {...}` and `useLayoutFix` result written in the
 * README, the API reference and llms-full.txt is run against the real
 * functions.
 */
describe('layout documented examples', () => {
  const DOCUMENTS = ['README.md', 'site/api.md', 'site/ar/api.md', 'site/public/llms-full.txt']
  const EXAMPLE = /^((?:convertLayout|guessLayoutMistake)\(.+?|(?:mistaken|suggestion|query)\.value)\s+\/\/\s+(.+)$/
  const NAMES = ['convertLayout', 'guessLayoutMistake', 'useLayoutFix', 'ref']

  // Vitest runs from the repository root.
  const readRepositoryFile = (path: string): Promise<string> => readFile(resolve(process.cwd(), path), 'utf8')

  interface Documented {
    results: [source: string, actual: unknown, expected: unknown][]
    evaluated: number
  }

  async function documented(path: string): Promise<Documented> {
    const markdown = await readRepositoryFile(path)
    const output: Documented = { results: [], evaluated: 0 }
    for (const [, block] of markdown.matchAll(/```ts\n([\s\S]*?)```/g)) {
      if (!/convertLayout\(|guessLayoutMistake\(|useLayoutFix\(/.test(block!)) continue
      output.evaluated++
      const body = block!.split('\n').map((line) => {
        const example = EXAMPLE.exec(line)
        if (example) return `results.push([${JSON.stringify(example[1])}, (${example[1]}), (${example[2]})])`
        return /^import /.test(line) ? '' : line
      }).join('\n')
      new Function(...NAMES, 'results', body)(
        convertLayout, guessLayoutMistake, useLayoutFix, ref, output.results,
      )
    }
    return output
  }

  it.each(DOCUMENTS)('%s matches the implementation', async (path) => {
    const { results, evaluated } = await documented(path)
    expect(evaluated).toBeGreaterThanOrEqual(path.includes('/api.md') ? 1 : 2)
    expect(results.length).toBeGreaterThanOrEqual(8)
    for (const [source, actual, expected] of results) expect({ source, value: actual }).toEqual({ source, value: expected })
  })

  it('documents the composable driving a search box in every surface', async () => {
    for (const path of ['README.md', 'site/public/llms-full.txt']) {
      const { results } = await documented(path)
      expect(results.some(([source]) => source === 'suggestion.value'), path).toBe(true)
      expect(results.filter(([source]) => source === 'mistaken.value'), path).toHaveLength(2)
    }
  })
})
