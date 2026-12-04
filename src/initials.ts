/**
 * Initials for avatars and short labels from Arabic, Latin and mixed names.
 *
 * The naive first-letter rule gets Arabic names wrong in three ways at once:
 * it reads the definite article (`الرضا` gives `ا` instead of `ر`), it splits
 * a compound name so the pieces are picked apart (`محمد عبد الرحمن` gives
 * `مر`, because the last word `الرحمن` starts with its article, instead of
 * `مع` from the first name and the head of the compound), and it keeps the
 * marks nobody sees (`مُحَمَّدٌ عَبْدُ الرَّحْمَنِ` should give `مع`).
 *
 * The fix: normalise first (tashkeel, tatweel and bidi marks are removed),
 * split the name into words, drop the definite article from every word, skip
 * the particles of {@link INITIALS_SKIP_WORDS}, fold the documented compounds
 * (`عبد` plus the next word, `أبو` plus the next word, a name plus
 * `الدين` / `ad-Din` / `al-Din`) into one unit, and take at most `max`
 * letters from the first and the last remaining unit.
 *
 * Both functions are pure: no Vue imports, no DOM, no network, no new
 * dependency. `getInitials` never throws, and neither does `initialsColor`
 * for the value a live field can hold.
 */
import { stripBidiControls } from './bidi'

/** What {@link getInitials} returns. */
export interface InitialsResult {
  /** The chosen letters joined with the separator, ready to render. */
  text: string
  /** The chosen initial letters, in reading order, each upper-cased. */
  letters: string[]
  /** `'rtl'` when the first chosen letter is an Arabic-script letter, else `'ltr'`. */
  dir: 'rtl' | 'ltr'
}

/** Options for {@link getInitials}. */
export interface InitialsOptions {
  /**
   * Most letters returned, counted after the units are built. Defaults to
   * `2`: the first unit and the last unit. `1` is the first letter of the
   * first unit; `3` and above also fill from the middle units in reading
   * order, up to the letters the name actually has. A non-finite number or
   * one below `1` falls back to `2`.
   */
  max?: number
  /**
   * Placed between the letters. Defaults to the zero width non-joiner
   * (`'\u200C'`) when an Arabic-script letter is among them, so two Arabic
   * initials render as two separate letters instead of one connected shape,
   * and to `''` otherwise, so Latin initials read `JD`. Whatever the caller
   * passes is used as it is: `'\u2009'` is a thin space between the letters,
   * `' '` a space, and `''` joins them directly.
   */
  separator?: string
  /**
   * Words skipped instead of {@link INITIALS_SKIP_WORDS}. Matched whole-word
   * after normalisation and lower-cased, so a set of Latin spellings also
   * matches `Ibn` and `IBN`. Pass your own set to replace the default; pass
   * `new Set([...INITIALS_SKIP_WORDS, 'الحاج'])` to extend it.
   */
  skipWords?: ReadonlySet<string>
}

/**
 * The honorific and kinship particles {@link getInitials} skips: the Latin
 * spellings `bin`, `ibn`, `bint` and the Arabic-script spellings `بن`,
 * `ابن`, `بنت` they are read from in a name such as `محمد بن سلمان`.
 * Matching is whole-word and case-insensitive, so `Ibn Khalid` skips `Ibn`.
 * The set is exported so it can be read, spread into a larger set, or
 * replaced through `options.skipWords`.
 */
export const INITIALS_SKIP_WORDS: ReadonlySet<string> = new Set<string>([
  'bin',
  'ibn',
  'bint',
  'بن',
  'ابن',
  'بنت',
])

/** How many colour buckets {@link initialsColor} answers an index into. */
export const INITIALS_COLOR_BUCKETS = 8

/**
 * Arabic presentation-form tashkeel (`U+FC5E` to `U+FC63`, `U+FE70` to
 * `U+FE7F` without the tail fragment). NFKC turns each isolated form into a
 * space followed by the mark, which would split the word, so they are removed
 * before NFKC runs.
 */
const PRESENTATION_TASHKEEL = /[\uFC5E-\uFC63\uFE70-\uFE72\uFE74\uFE76-\uFE7F]/g

/**
 * Removed without leaving a separator: every combining mark (tashkeel,
 * tanween, shadda, sukun, the superscript alef and the Quranic annotation
 * marks included), tatweel (`U+0640`), the small waw and small yeh, soft
 * hyphen, zero-width space, word joiner and the byte order mark.
 */
const REMOVED = /[\p{M}\u0640\u06E5\u06E6\u00AD\u200B\u2060\uFEFF]/gu

/** Everything that is not a letter: whitespace, punctuation, digits, emoji. */
const NOT_LETTER = /[^\p{L}]+/u

/**
 * The definite article as written on a word: alef — plain, with hamza above
 * or below, with madda, or wasla — plus lam, and only when a letter follows,
 * so `ال` on its own is never eaten away.
 */
const ARTICLE = /^[اأإآٱ]ل(?=\p{L})/u

/** The article as a whole word: `ال`, `أل`, `إل`, `آل`, `ٱل`. */
const ARTICLE_WORD = /^[اأإآٱ]ل$/u

/** A word written joined to the article after `عبد`: `عبدالرحمن`. */
const ABD_JOINED = /^(عبد)([اأإآٱ]ل\p{L}+)$/u

/** A Latin article word written without its hyphen: `al`, `ad`, `el`, any case. */
const LATIN_ARTICLE_WORD = /^(?:al|ad|el)$/i

/**
 * A Latin word carrying the article inside it: strips `al` from `alRahman`
 * and `AlRahman`, and `el` from `elSayed` and `ElSayed`, but not from
 * `Albert`, `Elena` or `Elias`, because a lower-case letter follows there.
 */
const LATIN_ARTICLE_PREFIX = /^(?:[Aa][Ll]|[Ee][Ll])(?=[A-ZÀ-Þ])/

/** An Arabic-script letter: sets `dir` and the default separator. */
const ARABIC_LETTER = /\p{Script=Arabic}/u

/** The zero width non-joiner (`U+200C`) between Arabic initials. */
const ZWNJ = '\u200C'

/** The empty result, as a fresh object every caller can keep. */
function empty(): InitialsResult {
  return { text: '', letters: [], dir: 'ltr' }
}

/** NFKC, then drop tashkeel (presentation forms included) and bidi marks. */
function normalise(name: unknown): string {
  if (typeof name !== 'string') return ''
  return stripBidiControls(name.replace(PRESENTATION_TASHKEEL, '').normalize('NFKC')).replace(REMOVED, '')
}

/** The word with its definite article removed, or the word itself. */
function coreOf(word: string): string {
  if (LATIN_ARTICLE_PREFIX.test(word)) return word.slice(2)
  const article = ARTICLE.exec(word)
  return article ? word.slice(article[0].length) : word
}

/** A word that is only the article (`ال`, `Al`), so it carries no initial. */
function isArticleOnly(word: string): boolean {
  return ARTICLE_WORD.test(word) || LATIN_ARTICLE_WORD.test(word)
}

/** `عبد` and `Abd`, the first half of a compound unit. */
function isAbd(word: string): boolean {
  return word === 'عبد' || word.toLowerCase() === 'abd'
}

/** `أبو`, `ابو` and `Abu`, the first half of a compound unit. */
function isAbu(word: string): boolean {
  return word === 'أبو' || word === 'ابو' || word.toLowerCase() === 'abu'
}

/** `الدين` and `الدين` after the article is removed, and `Din`. */
function isDin(word: string): boolean {
  return word === 'دين' || word.toLowerCase() === 'din'
}

/** Split a normalised name into its runs of letters, dropping the rest. */
function wordsOf(name: string): string[] {
  const words: string[] = []
  for (const word of name.split(NOT_LETTER)) {
    if (!word) continue
    // `عبدالرحمن` is two name parts written joined; `عبد` keeps its initial
    // and `الرحمن` is article-stripped like any other word.
    const joined = ABD_JOINED.exec(word)
    if (joined) words.push(joined[1]!, joined[2]!)
    else words.push(word)
  }
  return words
}

/** Drop the article-only words and the skipped particles, keep the cores. */
function coresOf(words: string[], skip: ReadonlySet<string>): string[] {
  const cores: string[] = []
  for (const word of words) {
    const core = coreOf(word)
    // A lone `Al` or `ال` is a name; with another word it introduces that
    // word and carries no initial of its own.
    if (words.length > 1 && isArticleOnly(word)) continue
    if (skip.has(core.toLowerCase())) continue
    cores.push(core)
  }
  return cores
}

/** Fold `Abd`/`Abu` with the next word, and a name with `الدين`, into one unit. */
function unitsOf(cores: string[]): string[][] {
  const units: string[][] = []
  for (let index = 0; index < cores.length; index++) {
    const word = cores[index]!
    const next = cores[index + 1]
    if ((isAbd(word) || isAbu(word)) && next !== undefined) {
      units.push([word, next])
      index++
      continue
    }
    const previous = units[units.length - 1]
    if (isDin(word) && previous !== undefined) {
      previous.push(word)
      continue
    }
    units.push([word])
  }
  return units
}

/**
 * The initial letter of every word of a unit, upper-cased as it is chosen, so
 * `john smith` gives `JS` and the case of the input never reaches the avatar.
 * Only the one letter is cased — an Arabic letter is its own upper case, and
 * a mapping that would grow past one character (`ß` to `SS`) is left alone.
 */
function lettersOf(unit: readonly string[]): string[] {
  const letters: string[] = []
  for (const word of unit) {
    const [letter] = [...word]
    if (!letter) continue
    const upper = letter.toUpperCase()
    letters.push(upper.length === 1 ? upper : letter)
  }
  return letters
}

/**
 * Take at most `max` letters: the first unit, then the last unit, with the
 * last unit always keeping one slot, and the middle units in reading order
 * filling whatever a larger `max` still has room for.
 */
function pick(units: string[][], max: number): string[] {
  const first = lettersOf(units[0]!)
  if (units.length === 1) return first.slice(0, max)
  if (max === 1) return first.slice(0, 1)

  const head: string[] = []
  for (let index = 0; index < units.length - 1; index++) head.push(...lettersOf(units[index]!))
  const letters = head.slice(0, max - 1)

  const tail = lettersOf(units[units.length - 1]!)
  letters.push(...tail.slice(0, max - letters.length))
  return letters
}

/**
 * Initials for an avatar or a short label.
 *
 * The name is normalised first: NFKC, then tashkeel and every other
 * combining mark, tatweel (`U+0640`) and bidi marks (LRM, RLM, ALM, the
 * embeddings, overrides and isolates) are removed. The rest is split into
 * runs of letters, so punctuation, digits and emoji separate words and a
 * value that is not a string behaves like `''`.
 *
 * Each word then loses its definite article — `ال`, `أل`, `إل`, `آل`, `ٱل`
 * before a letter, and the Latin `al-`, `ad-` and `el-` with or without its
 * hyphen (`al-Rahman`, `Al-Rahman`, `alRahman`, `el-Sayed`, `ElSayed`), while
 * `Albert`, `Elena` and `Elias` are names — the words of
 * {@link INITIALS_SKIP_WORDS} are skipped, `Abd` and `Abu` take the next
 * word and a name takes `الدين` / `ad-Din` / `al-Din` as one unit, and up
 * to `options.max` letters (default `2`) are taken from the first and the
 * last remaining unit. Every chosen letter is upper-cased as it is picked, so
 * `john smith` gives `JS` and an Arabic letter is unchanged. Arabic letters
 * are joined with the zero width non-joiner by default so they render as
 * separate letters, and `dir` follows the first chosen letter: a name that
 * starts with an Arabic letter reads right to left, one that starts with a
 * Latin letter left to right, whichever letters follow.
 *
 * Never throws.
 *
 * @example
 * getInitials('محمد بن سلمان').text // 'م\u200Cس'
 * getInitials('عبد الرحمن').letters // ['ع', 'ر']
 * getInitials('أحمد علي محمود', { max: 3 }).letters // ['أ', 'ع', 'م']
 * getInitials('john smith').text // 'JS'
 * getInitials('Jane Doe').text // 'JD'
 * getInitials('محمد Ali').dir // 'rtl'
 * getInitials('Ali محمد').dir // 'ltr'
 */
export function getInitials(name: string, options: InitialsOptions = {}): InitialsResult {
  try {
    const settings: InitialsOptions = options ?? {}
    const skip = settings.skipWords ?? INITIALS_SKIP_WORDS
    const max = typeof settings.max === 'number' && Number.isFinite(settings.max) && settings.max >= 1
      ? Math.floor(settings.max)
      : 2

    const units = unitsOf(coresOf(wordsOf(normalise(name)), skip))
    if (!units.length) return empty()

    const letters = pick(units, max)
    if (!letters.length) return empty()

    // The separator keeps Arabic letters apart wherever they sit, while `dir`
    // follows the leading letter: a name that starts Latin reads left to right
    // even when it carries an Arabic name behind it.
    const arabic = letters.some(letter => ARABIC_LETTER.test(letter))
    const separator = typeof settings.separator === 'string' ? settings.separator : arabic ? ZWNJ : ''
    const dir = ARABIC_LETTER.test(letters[0]!) ? 'rtl' : 'ltr'
    return { text: letters.join(separator), letters, dir }
  }
  catch {
    return empty()
  }
}

/** The FNV-1a hash of a value, as an unsigned 32-bit integer. */
function fnv1a(value: string): number {
  let hash = 0x811C9DC5
  for (let index = 0; index < value.length; index++) {
    hash = Math.imul(hash ^ value.charCodeAt(index), 0x01000193)
  }
  return hash >>> 0
}

/** The name as the colour hash reads it: normalised, one space, lower-case. */
function colourKey(name: unknown): string {
  return normalise(name).trim().replace(/\s+/g, ' ').toLowerCase()
}

/**
 * A stable colour for a name, from the FNV-1a hash of the name as
 * {@link getInitials} normalises it: tashkeel, tatweel and bidi marks
 * removed, the whitespace collapsed to one space, and the letters
 * lower-cased. The same normalised name always gives the same answer, so
 * `مُحَمَّد` and `محمد` share a colour and a server render matches the
 * client render.
 *
 * With no palette the answer is a bucket index, `0` to
 * `INITIALS_COLOR_BUCKETS - 1` (8 buckets), for an application palette of
 * its own. With a palette the answer is `palette[hash % palette.length]`, so
 * the same name lands on the same entry of that palette; an empty palette
 * falls back to the bucket index.
 *
 * Never throws: a `name` that is not a string is hashed as `''`.
 *
 * @example
 * initialsColor('محمد') // 3
 * initialsColor('مُحَمَّد') // 3
 * initialsColor('محمد', ['#e', '#d', '#c', '#b']) // '#b'
 */
export function initialsColor(name: string): number
export function initialsColor<T>(name: string, palette: readonly T[]): T
export function initialsColor<T>(name: string, palette?: readonly T[]): T | number {
  const hash = fnv1a(colourKey(name))
  if (palette && palette.length > 0) return palette[hash % palette.length]!
  return hash % INITIALS_COLOR_BUCKETS
}