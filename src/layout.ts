/**
 * Keyboard-layout mistakes: Arabic typed with the US layout active, English
 * typed with the Arabic layout active.
 *
 * The bug this file exists for: an Arabic user means `كتاب` but the operating
 * system sits on the US layout, so the search box receives `;jhf`. The other
 * way round a user means `hello` with the Arabic (101) layout active and the
 * field receives `اثمخ`. Neither string matches anything, and the user is not
 * told why the search found nothing.
 *
 * Three exports fix that:
 *
 * - {@link convertLayout} maps a string key by key between the two layouts.
 * - {@link guessLayoutMistake} guesses, with plain documented heuristics and a
 *   tiny built-in word list, whether a string is one of these mistakes and
 *   what it was meant to be.
 * - `useLayoutFix` (in `./composables/useLayoutFix`) is the reactive wrapper
 *   that drives a "did you mean …?" hint in a search box.
 *
 * The table is Microsoft's Arabic (101) layout (KLID `00000401`,
 * `KBDA1.DLL`) — the layout Windows installs for Saudi Arabia, Egypt, the
 * Levant, Iraq and the Gulf — read key for key against a US QWERTY keyboard in
 * both layers. Every key of the main block is in the table, shifted layer
 * included: the Arabic letters, the hamza forms (`أ` `إ` `آ` `ؤ` `ئ`), the
 * lam-alef key (`b` types the two characters `لا`), the short vowels and
 * tanwin on Shift (`Q` types `َ`, `W` types `ً`, …), the tatweel and the
 * Arabic punctuation (`،` `؛` `؟`). Digits are left unchanged — both layouts
 * type `1` to `0` — and a character the two layouts do not share (a newline,
 * an emoji, a Cyrillic letter, an Arabic-Indic digit) passes through untouched.
 *
 * The layout differs from US beyond the letters, and {@link convertLayout}
 * follows it exactly, so the swap of `(` and `)`, `,` and `<`, `.` and `>`
 * comes out of the table rather than being special-cased: on Arabic (101)
 * Shift+9 types `)`, Shift+0 types `(`, and the period is Shift+`.`.
 *
 * No DOM access, no Vue import, no network: safe in SSR and tree-shakeable.
 */

/** The keyboard layouts {@link convertLayout} converts between. */
export type KeyboardLayout = 'us' | 'ar'

/** Options for {@link convertLayout}. */
export interface ConvertLayoutOptions {
  /** Layout the text was typed with: `'us'` (US QWERTY) or `'ar'` (Arabic 101). */
  from: KeyboardLayout
  /** Layout the text was meant for: `'us'` or `'ar'`. */
  to: KeyboardLayout
}

/** Options for {@link guessLayoutMistake}. */
export interface GuessLayoutMistakeOptions {
  /**
   * Fewest letters the text needs before it is examined at all. Strings
   * below it are always returned with `mistaken: false` and `score: 0`,
   * so a two-letter abbreviation is never "corrected".
   * @default 3
   */
  minLength?: number
  /**
   * The application's own vocabulary — product names, categories, a search
   * index. Entries are matched as whole words, case-insensitively, against
   * the converted text (evidence of a mistake) and against the text as typed
   * (evidence that it is already right). A phrase contributes each of its
   * words.
   */
  words?: readonly string[]
}

/** What {@link guessLayoutMistake} returns. */
export interface LayoutMistake {
  /** Whether the text looks like it was typed on the wrong layout. */
  mistaken: boolean
  /** Layout the text appears to have been typed with. */
  from: KeyboardLayout
  /** Layout the text appears to have been meant for. */
  to: KeyboardLayout
  /**
   * The text to use: the conversion when `mistaken` is `true`, the original
   * text unchanged when it is `false`, so it can be applied without checking
   * the flag first.
   */
  converted: string
  /** Confidence in `[0, 1]`; a mistake needs `0.6` or more. */
  score: number
}

/**
 * The primary mistake, used when {@link convertLayout} is called without
 * options: text typed with the US layout that was meant for Arabic, which is
 * the reason this file exists.
 */
const DEFAULT_LAYOUT: ConvertLayoutOptions = { from: 'us', to: 'ar' }

/**
 * One row per physical key the two layouts disagree about: `US base, US
 * shift, Arabic base, Arabic shift`, four entries separated by spaces. Keys
 * that type the same character on both layouts — the digits and their Shift
 * layer, `-`, `_`, `=`, `+`, `\` and `|` — are not listed: they pass through
 * {@link convertLayout} unchanged, which is what these layouts do with them
 * anyway. (`9` and `0` are listed because their Shift layers are swapped:
 * `(` and `)`.)
 *
 * Both sides are unique across the table, which is what makes both
 * directions a bijection and the round trips exact.
 */
const KEYS = [
  '` ~ ذ ّ',
  '9 ( 9 )',
  '0 ) 0 (',
  'q Q ض َ',
  'w W ص ً',
  'e E ث ُ',
  'r R ق ٌ',
  't T ف لإ',
  'y Y غ إ',
  'u U ع ‘',
  'i I ه ÷',
  'o O خ ×',
  'p P ح ؛',
  '[ { ج <',
  '] } د >',
  'a A ش ِ',
  's S س ٍ',
  'd D ي ]',
  'f F ب [',
  'g G ل لأ',
  'h H ا أ',
  'j J ت ـ',
  'k K ن ،',
  'l L م /',
  '; : ك :',
  '\' " ط "',
  'z Z ئ ~',
  'x X ء ْ',
  'c C ؤ }',
  'v V ر {',
  'b B لا لآ',
  'n N ى آ',
  'm M ة ’',
  ', < و ,',
  '. > ز .',
  '/ ? ظ ؟',
]

/** One direction of the table: the lookup and the longest key it reads. */
interface LayoutTable {
  map: Map<string, string>
  longest: number
}

// Built on first use, inside a function rather than at module scope: a table
// constructed at module scope would ride along into every bundle that imports
// any helper from this file, whatever it is.
let tables: readonly [LayoutTable, LayoutTable] | undefined

/** The table that produces `to` from the layout that is not `to`. */
function table(to: KeyboardLayout): LayoutTable {
  tables ??= buildTables()
  return to === 'ar' ? tables[0] : tables[1]
}

function buildTables(): [LayoutTable, LayoutTable] {
  const toArabic: LayoutTable = { map: new Map(), longest: 1 }
  const toUs: LayoutTable = { map: new Map(), longest: 1 }
  for (const row of KEYS) {
    const [us, usShift, arabic, arabicShift] = row.split(' ')
    toArabic.map.set(us!, arabic!)
    toArabic.map.set(usShift!, arabicShift!)
    toUs.map.set(arabic!, us!)
    toUs.map.set(arabicShift!, usShift!)
    // Only the Arabic side holds a key longer than one character: lam-alef.
    toUs.longest = Math.max(toUs.longest, arabic!.length, arabicShift!.length)
  }
  return [toArabic, toUs]
}

/**
 * Re-map every character through one direction of the table, matching the
 * longest key first so `لا` is read as the lam-alef key and not as `ل` + `ا`.
 */
function mapText(text: string, layout: LayoutTable): string {
  let out = ''
  for (let index = 0; index < text.length; index++) {
    let mapped: string | undefined
    for (let size = layout.longest; size > 1 && mapped === undefined; size--) {
      mapped = layout.map.get(text.slice(index, index + size))
      if (mapped !== undefined) index += size - 1
    }
    out += mapped ?? layout.map.get(text[index]!) ?? text[index]!
  }
  return out
}

/**
 * Convert text between the US QWERTY and Arabic (101) keyboard layouts.
 *
 * Every character is looked up in the layout table, both layers included:
 * `q` becomes `ض`, `Q` becomes the fatha `َ`, `b` becomes the two characters
 * `لا`, and the Arabic punctuation `؟` comes back as `?`. Digits are the same
 * on both layouts and stay as they are; a character with no counterpart (a
 * space, a newline, an emoji, a Hebrew or Cyrillic letter, an Arabic-Indic
 * digit) passes through unchanged.
 *
 * The table is a bijection in both directions, so converting back returns the
 * original string. The one exception is the literal US sequence `gh`: it
 * converts to `لا` and comes back as the single key `b`.
 *
 * `options` may be omitted: both layouts then default to the primary mistake,
 * `from: 'us'` and `to: 'ar'`, so `convertLayout(';jhf')` is the same as
 * `convertLayout(';jhf', { from: 'us', to: 'ar' })`.
 *
 * Pure, SSR-safe, no DOM access.
 *
 * @example
 * convertLayout(';jhf', { from: 'us', to: 'ar' }) // 'كتاب'
 * convertLayout('كتاب', { from: 'ar', to: 'us' }) // ';jhf'
 * convertLayout('hello 2024!', { from: 'us', to: 'ar' }) // 'اثممخ 2024!'
 * convertLayout(';jhf') // 'كتاب' — options default to { from: 'us', to: 'ar' }
 */
export function convertLayout(text: string, options: ConvertLayoutOptions = DEFAULT_LAYOUT): string {
  if (typeof text !== 'string' || text === '' || options.from === options.to) return text
  return mapText(text, table(options.to))
}

/**
 * Very common Arabic words, padded on both sides with a space so a word can
 * be looked up as `' word '`. A handful is enough: the list only has to say
 * "this is a real Arabic word", never "this is the only word it could be".
 */
const ARABIC_WORDS = ' كتاب مرحبا سلام السلام عليكم مدرسة مدينة بيت عمل يوم كيف حال هذا كان رقم '

/**
 * Very common English words and everyday technical tokens, lower case and
 * padded with a space on both sides. The short words are the ones the
 * heuristics need to recognise — the words the documented conversions land on
 * (`hello`, `world`, `book`, `react`) — and the technical tokens are here for
 * the reason in reverse: `html`, `http` and `scss` are what a developer types
 * into a search box, not a key-mash, so they must count as known English.
 * Words that an Arabic word of the layout maps onto by accident (`id`, `hi`,
 * `fi`) are left out on purpose: they would flag correct Arabic text.
 */
const ENGLISH_WORDS = ' the hello world book react search user html css http https url api rtl pdf npm src sql php ssh ftp dns cdn ctrl alt tab scss json yaml psst '

const ARABIC_LETTER = /\p{Script=Arabic}/gu
const NOT_LETTER = /[^\p{L}]+/u
// `y` counts: it separates `crypt` and `rhythm` from a key-mash, and no real
// key-mash of four Latin letters contains one.
const VOWEL = /[aeiouy]/iu
const LOWERCASE = /[a-z]/

/**
 * `text` split into whole words, with the number of letters it holds and how
 * many of them belong to the Arabic script — the three numbers every
 * heuristic below is made of, computed in one pass.
 */
function analyse(text: string): [string[], number, number] {
  const tokens = text.split(NOT_LETTER).filter(Boolean)
  let letters = 0
  let arabic = 0
  for (const word of tokens) {
    letters += word.length
    arabic += word.match(ARABIC_LETTER)?.length ?? 0
  }
  return [tokens, letters, arabic]
}

/**
 * Guess whether `text` was typed with the wrong keyboard layout.
 *
 * Two layouts, two mistakes: Arabic meant but the US layout active (the field
 * holds Latin letters), and English meant but the Arabic layout active (the
 * field holds Arabic letters). Text that already mixes both scripts is left
 * alone — a bilingual query is intentional.
 *
 * The heuristics, in full. No network, no dictionary, no model:
 *
 * 1. **Short strings are not examined.** Fewer than `minLength` letters
 *    (default `3`) returns `mistaken: false` with `score: 0`.
 * 2. **Pick the direction from the script.** Letters that are mostly Arabic
 *    mean `from: 'ar', to: 'us'`; anything else means `from: 'us',
 *    to: 'ar'`. Text mixing Arabic and Latin letters is returned untouched
 *    with `score: 0` before anything else happens.
 * 3. **Convert and measure the script.** The share of the converted text's
 *    letters that belong to the target script — Arabic letters when the
 *    target is Arabic, the remaining Latin letters when it is English —
 *    carries `0.4`.
 * 4. **Look for a known word after the conversion.** One word from the small
 *    built-in list of very common Arabic or English short words, or from
 *    `options.words`, carries `0.35`. `;jhf` converts to `كتاب`, which is in
 *    the Arabic list.
 * 5. **Subtract a known word before the conversion.** If the text as typed
 *    already contains a word of its own language, it is probably correct, so
 *    `0.35` comes off. This is what keeps `hello world`, `السلام عليكم` and
 *    an application's own vocabulary from being flagged.
 * 6. **Latin letters that cannot be English.** A Latin string of at least
 *    `4` letters with no vowel at all (`y` included), not written all in
 *    capitals, and no known English word in it (`hgjv`) carries `0.25`.
 *    Vowels are what separate `hello` from a key-mash — which is also why
 *    `crypt`, `rhythm` and `psst` stay unflagged — capitals are what separate
 *    `HTTP` from one, and a technical token such as `html` or `http` is a
 *    known English word rather than a mash. This is why URLs and e-mail
 *    addresses are safe: they always contain a vowel.
 *
 * The sum, rounded to two decimals and clamped at zero, is `score`, and a
 * mistake needs `0.6` or more. At that threshold a known
 * word alone is enough (`0.4 + 0.35 = 0.75`), key-mash alone is enough
 * (`0.4 + 0.25 = 0.65`), and correct text that only scores the script share
 * (`0.4`, less `0.35` when it holds a known word) stays below it.
 *
 * `converted` is the converted text when `mistaken` is `true` and the
 * original text when it is `false`, so it can be applied unconditionally.
 *
 * A `text` that is not a string — `null`, `undefined`, a value a field has
 * not bound yet — is treated as an empty string and returns the neutral
 * answer: `mistaken: false`, `converted: ''`, `score: 0`. Nothing here
 * throws on the value a live search box can hold.
 *
 * Pure, SSR-safe, no DOM access.
 *
 * @example
 * guessLayoutMistake(';jhf').mistaken // true
 * guessLayoutMistake(';jhf').converted // 'كتاب'
 * guessLayoutMistake('hello world').mistaken // false
 * guessLayoutMistake('html').mistaken // false — a known technical token
 * guessLayoutMistake('oqhv').mistaken // false — not in the built-in list
 * guessLayoutMistake('oqhv', { words: ['خضار'] }).mistaken // true
 */
export function guessLayoutMistake(
  text: string | null | undefined,
  options?: GuessLayoutMistakeOptions,
): LayoutMistake {
  const source = typeof text === 'string' ? text : ''
  const [typed, letters, arabic] = analyse(source)
  const from: KeyboardLayout = arabic * 2 > letters ? 'ar' : 'us'
  const to: KeyboardLayout = from === 'ar' ? 'us' : 'ar'
  const untouched: LayoutMistake = { mistaken: false, from, to, converted: source, score: 0 }
  if (letters < (options?.minLength ?? 3) || (arabic > 0 && arabic < letters)) return untouched

  const converted = convertLayout(source, { from, to })
  const [tokens, targetLetters, targetArabic] = analyse(converted)
  const share = targetLetters === 0
    ? 0
    : (to === 'ar' ? targetArabic : targetLetters - targetArabic) / targetLetters
  const supplied = analyse((options?.words ?? []).join(' ').toLowerCase())[0]
  const holds = (list: string, candidates: readonly string[]): boolean =>
    candidates.some(word => list.includes(` ${word.toLowerCase()} `) || supplied.includes(word.toLowerCase()))
  const found = holds(to === 'ar' ? ARABIC_WORDS : ENGLISH_WORDS, tokens) ? 1 : 0
  const known = holds(from === 'ar' ? ARABIC_WORDS : ENGLISH_WORDS, typed) ? 1 : 0
  const mash = from === 'us' && letters >= 4 && !known && LOWERCASE.test(source) && !VOWEL.test(source) ? 1 : 0
  const score = +Math.max(0, 0.4 * share + 0.35 * found - 0.35 * known + 0.25 * mash).toFixed(2)
  const mistaken = score >= 0.6
  return { mistaken, from, to, converted: mistaken ? converted : source, score }
}
