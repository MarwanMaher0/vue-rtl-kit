/**
 * Split and rebuild Arabic full names: given name, father, grandfather and
 * family name, with the particles that link them.
 *
 * A form that keeps the whole name in one field cannot sort by family name,
 * greet by given name or print a short badge. Splitting on spaces is wrong in
 * Arabic: `عبد الرحمن` is one name in two words, `بن سلمان` is the father,
 * `أبو أحمد` is a kunya (a teknonym, not the given name), `آل سعود` and
 * `Al Harbi` are one family name, and the same name is typed with and without
 * harakat, tatweel, hamza on the alef or a Persian keyboard's `ی` and `ک`.
 *
 * `parseArabicName` groups the words into units first, then assigns roles:
 * the first unit is the given name, the last is the family name and the
 * units between are the father, grandfather and further ancestors.
 * `formatArabicName` rebuilds the parts in a chosen order, and `nameSortKey`
 * gives a string that sorts by family then given name and is equal for
 * variant spellings.
 *
 * Pure: no Vue, no DOM, no runtime import from another module, never throws.
 * The fold helper is a local copy so this file tree-shakes on its own.
 */

/** Regional naming conventions {@link parseArabicName} can expect. */
export type ArabicNameStyle = 'auto' | 'gulf' | 'levant' | 'egypt' | 'maghreb'

/**
 * What a particle does: `nasab` links a parent (`بن`, `ibn`, `bint`),
 * `kunya` starts a teknonym (`أبو`, `أم`, `Abu`, `Umm`), `prefix` is glued to
 * the next word (`آل`, `al`, `el`, `Ait`, and `Ben` in a Maghreb family
 * name), and `compound` joins two words into one name (`عبد`, `الدين`).
 */
export type ArabicNameParticleKind = 'nasab' | 'kunya' | 'prefix' | 'compound'

/** A particle found in the name, as written. */
export interface ArabicNameParticle {
  text: string
  kind: ArabicNameParticleKind
}

/** Options for {@link parseArabicName}. */
export interface ParseArabicNameOptions {
  /** Regional rules to apply. Defaults to `'auto'`. */
  style?: ArabicNameStyle
}

/** What {@link parseArabicName} returns. */
export interface ParsedArabicName {
  /** The given name; a compound such as `عبد الرحمن` stays whole. `''` for an empty name. */
  given: string
  /** Father, grandfather and further ancestors in order, with their `بن` when written. */
  middle: string[]
  /** The family name with its `آل`, `al-` or `Abu`, or `''` when none can be told apart. */
  family: string
  /** Every particle in reading order. */
  particles: ArabicNameParticle[]
  /** The kunya (`أبو أحمد`, `Umm Khalid`) when one leads the name, else `''`. */
  kunya: string
  /** 0 to 1: how sure the split is. 0 for an empty name, 0.5 for a lone word. */
  confidence: number
  /** Every unit in the order written, cleaned: the input for `order: 'full'`. */
  parts: string[]
}

/** Orders {@link formatArabicName} can write. */
export type ArabicNameOrder = 'given-family' | 'family-given' | 'full'

/** Options for {@link formatArabicName}. */
export interface FormatArabicNameOptions {
  /** Defaults to `'given-family'`. */
  order?: ArabicNameOrder
  /** Only the given and the family name. Defaults to `false`. */
  short?: boolean
  /** Given and middle names as initials (`م.`, `A.`), the family name whole. Defaults to `false`. */
  initials?: boolean
}

/** Options for {@link nameSortKey}. */
export interface NameSortKeyOptions {
  /**
   * Arabic family names sort before Latin ones for `ar*`, after them otherwise;
   * Latin letters are lower-cased with this locale's rules. Defaults to `'ar'`,
   * which is also used for a malformed tag.
   */
  locale?: string
}

/** One unit of the name: a word, or words that belong together. */
interface Unit {
  text: string
  role: 'name' | 'kunya' | 'nasab'
  particle?: ArabicNameParticle
}

const FSI = '\u2068'
const PDI = '\u2069'
const ARABIC = /\p{Script=Arabic}/u
const LATIN = /\p{Script=Latin}/u
/** Bidi controls, zero width space, word joiner, BOM, soft hyphen and tatweel: removed. */
const INVISIBLE = /[\u200B\u200E\u200F\u061C\u202A-\u202E\u2060\u2066-\u2069\uFEFF\u00AD\u0640]/g
/** Text in round, square or full-width brackets, or an unclosed bracket to the end. */
const BRACKETED = /[([（［][^)\]）］]*(?:[)\]）］]|$)/g
/** Punctuation that separates words; the hyphen, apostrophe and period stay in a word. */
const SEPARATOR = /[\s,،;؛:/|_"«»“”!?؟*+=<>{}]+/u
const HYPHEN = /\s*[-‐‑–—]\s*/g
const ZWNJ_EDGE = /^\u200C+|\u200C+$/g

const ABD = new Set(['عبد', 'abd', 'abdul', 'abdel', 'abdal', 'abdil', 'abdur', 'abdar'])
const KUNYA = new Set(['ابو', 'ابي', 'ابا', 'ام', 'abu', 'abou', 'abo', 'umm', 'um', 'om', 'omm'])
const NASAB = new Set(['بن', 'ابن', 'بنت', 'bin', 'ibn', 'bint', 'bn', 'ben', 'ould'])
const PREFIX = new Set(['ال', 'al', 'el', 'ait', 'ايت'])
/** Second halves that make one name with the word before: `نور الدين`, `زين العابدين`. */
const DIN = new Set(['الدين', 'aldin', 'addin', 'eldin', 'eddin', 'uddin', 'eddine', 'العابدين', 'alabidin', 'elabidin', 'elabidine', 'alabidine'])

/**
 * Fold for comparison: compatibility forms, case, every combining mark
 * (harakat and the hamza on alef, waw and ya, decomposed first), tatweel,
 * ZWNJ, ZWJ, spaces, hyphens, apostrophes and periods removed; `ٱ`, `ى`,
 * Persian `ی` and `ک` and ta marbuta folded to `ا`, `ي`, `ي`, `ك`, `ه`.
 */
function fold(text: string, locale?: string): string {
  let lower: string
  try {
    lower = text.toLocaleLowerCase(locale)
  }
  catch {
    lower = text.toLowerCase()
  }
  return lower
    .normalize('NFKD')
    .replace(/[\p{M}\u0640\u200C\u200D\s'’ʼ`.-]/gu, '')
    .replace(/ٱ/g, 'ا')
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/ة/g, 'ه')
}

/** The words of a name: brackets, bidi controls and tatweel removed, hyphens closed up. */
function wordsOf(full: unknown): string[] {
  if (typeof full !== 'string') return []
  return full
    .normalize('NFKC')
    .replace(INVISIBLE, '')
    .replace(BRACKETED, ' ')
    .replace(HYPHEN, '-')
    .split(SEPARATOR)
    .map(word => word.replace(ZWNJ_EDGE, '').replace(/^-+|-+$/g, ''))
    .filter(word => /\p{L}/u.test(word))
}

function empty(): ParsedArabicName {
  return { given: '', middle: [], family: '', particles: [], kunya: '', confidence: 0, parts: [] }
}

/**
 * Split a full name into given name, middle names (father, grandfather, …),
 * family name, kunya and particles.
 *
 * - `عبد` / `Abd` / `Abdul` / `Abdel` plus the next word is one name
 *   (`عبد الرحمن`, `Abd Allah`), and so is a name plus `الدين` / `ad-Din`.
 * - `بن`, `ابن`, `بنت`, `bin`, `ibn`, `bint` link the next name as nasab.
 * - `أبو`, `أم`, `Abu`, `Umm` start a kunya; a kunya that is not last is
 *   the `kunya`, a last one (`محمد أبو زيد`) is the family name.
 * - `ال`, `آل` (folded to `ال`), `al`, `el` and `Ait` written apart glue to
 *   the next word (`آل سعود`, `Al Harbi`).
 * - `style: 'gulf'` and `'maghreb'` also read `بو` / `Bu` / `Bou` as a kunya;
 *   `'maghreb'` reads `بن`, `ben`, `ould` and `ولد` before the last word as part
 *   of the family name (`Ben Ali`), and so does `'auto'` for the Latin `Ben`
 *   and `Ould`. `'levant'` and `'egypt'` use the shared rules and only raise
 *   the confidence of their usual shapes (three plain parts, four plain parts).
 *
 * Text in brackets, bidi controls, tatweel and ZWNJ at word edges are dropped;
 * harakat and the letters as typed are kept in the parts. Never throws.
 *
 * @example
 * parseArabicName('محمد بن سلمان آل سعود').family // 'آل سعود'
 * parseArabicName('عبد الرحمن خالد العتيبي').given // 'عبد الرحمن'
 */
export function parseArabicName(full: string, options: ParseArabicNameOptions = {}): ParsedArabicName {
  try {
    const style = options?.style ?? 'auto'
    const maghreb = style === 'maghreb'
    const bu = maghreb || style === 'gulf'
    const words = wordsOf(full)
    if (!words.length) return empty()

    const particles: ArabicNameParticle[] = []
    const add = (text: string, kind: ArabicNameParticleKind): ArabicNameParticle => {
      const particle = { text, kind }
      particles.push(particle)
      return particle
    }

    // Pass 1: glue a prefix written apart to the word after it.
    const glued: string[] = []
    for (let index = 0; index < words.length; index++) {
      const word = words[index]!
      const key = fold(word)
      const next = words[index + 1]
      if (next !== undefined && (PREFIX.has(key) || (maghreb && (key === 'بو' || key === 'bou')))) {
        // `El Din` is left to the `الدين` compound below.
        if (!DIN.has(fold(word + next))) add(word, 'prefix')
        glued.push(/^[اأإٱ]ل$/u.test(word) ? word + next : `${word} ${next}`)
        index++
      }
      else glued.push(word)
    }

    // Pass 2: compounds, kunyas and nasab, each taking the unit after it.
    let index = 0
    const take = (): Unit => {
      const word = glued[index++]!
      const key = fold(word)
      const hasNext = index < glued.length
      if (hasNext && ABD.has(key)) {
        const particle = add(word, 'compound')
        return { text: `${word} ${glued[index++]}`, role: 'name', particle }
      }
      if (hasNext && (KUNYA.has(key) || (bu && (key === 'بو' || key === 'bu' || key === 'bou')))) {
        const particle = add(word, 'kunya')
        return { text: `${word} ${take().text}`, role: 'kunya', particle }
      }
      if (hasNext && (NASAB.has(key) || (maghreb && key === 'ولد'))) {
        const particle = add(word, 'nasab')
        return { text: `${word} ${take().text}`, role: 'nasab', particle }
      }
      const next = glued[index]
      if (next !== undefined && DIN.has(fold(next))) {
        add(next, 'compound')
        index++
        return { text: `${word} ${next}`, role: 'name' }
      }
      return { text: word, role: 'name' }
    }
    const units: Unit[] = []
    while (index < glued.length) units.push(take())

    // Roles: a kunya that is not last is the kunya; the rest is given … family.
    let kunya = ''
    const rest: Unit[] = []
    units.forEach((unit, position) => {
      if (!kunya && unit.role === 'kunya' && position < units.length - 1) kunya = unit.text
      else rest.push(unit)
    })

    const given = rest[0]!.text
    let family = ''
    let middle: string[] = []
    if (rest.length > 1) {
      const last = rest[rest.length - 1]!
      const linker = last.particle ? fold(last.particle.text) : ''
      const familyNasab = last.role === 'nasab'
        && (maghreb || ((style === 'auto') && (linker === 'ben' || linker === 'ould')))
      if (last.role !== 'nasab' || familyNasab) {
        if (familyNasab) last.particle!.kind = 'prefix'
        family = last.text
        middle = rest.slice(1, -1).map(unit => unit.text)
      }
      else middle = rest.slice(1).map(unit => unit.text)
    }

    const plain = rest.length
    let confidence = plain === 1 ? 0.5 : plain === 2 ? 0.8 : plain <= 6 ? 0.9 : 0.7
    if (rest.length > 1 && particles.length) confidence += 0.1
    if ((style === 'levant' && plain === 3) || (style === 'egypt' && plain === 4 && !particles.length)) confidence += 0.05
    if (units.some(unit => ARABIC.test(unit.text)) && units.some(unit => LATIN.test(unit.text))) confidence -= 0.2
    confidence = Math.round(Math.min(1, Math.max(0, confidence)) * 100) / 100

    return { given, middle, family, particles, kunya, confidence, parts: units.map(unit => unit.text) }
  }
  catch {
    return empty()
  }
}

/** The first letter of a unit after its particles and article, as an initial. */
function initialOf(unit: string): string {
  const words = unit.split(' ')
  let word = words.find(part => !NASAB.has(fold(part)) && !PREFIX.has(fold(part))) ?? unit
  word = word.replace(/^(?:[اأإآٱ]ل(?=\p{L}{2})|(?:al|el)-)/iu, '')
  const letter = (/\p{L}/u.exec(word) ?? [''])[0]
  return letter ? `${letter.toUpperCase()}.` : ''
}

/**
 * Rebuild a parsed name.
 *
 * - `'given-family'` (default): given, middle names, family.
 * - `'family-given'`: family, a comma (`،` when the family name is Arabic),
 *   then given and middle names.
 * - `'full'`: every part in the order written, the kunya included.
 *
 * `short` keeps only the given and the family name; `initials` writes the
 * given and middle names as `م.` / `A.` and drops the kunya. When Arabic and
 * Latin parts are mixed, each part is wrapped in FSI … PDI so the parts keep
 * their order in both directions; otherwise the text has no controls.
 *
 * @example
 * formatArabicName(parseArabicName('محمد بن سلمان آل سعود'), { short: true }) // 'محمد آل سعود'
 */
export function formatArabicName(parsed: ParsedArabicName, options: FormatArabicNameOptions = {}): string {
  try {
    if (!parsed) return ''
    const order = options?.order ?? 'given-family'
    const given = parsed.given || ''
    const family = parsed.family || ''
    const middle = Array.isArray(parsed.middle) ? parsed.middle : []
    const short = Boolean(options?.short)
    const initials = Boolean(options?.initials)
    const lead = initials ? [given, ...(short ? [] : middle)].map(initialOf) : [given, ...(short ? [] : middle)]

    let units: string[]
    let comma = false
    if (order === 'family-given') {
      units = [family, ...lead]
      comma = Boolean(family) && lead.some(Boolean)
    }
    else if (order === 'full' && !short && !initials && Array.isArray(parsed.parts) && parsed.parts.length) units = [...parsed.parts]
    else units = [...lead, family]
    units = units.filter(Boolean)

    const mixed = units.some(unit => ARABIC.test(unit)) && units.some(unit => LATIN.test(unit))
    const shown = mixed ? units.map(unit => FSI + unit + PDI) : units
    if (comma) {
      const mark = ARABIC.test(family) ? '،' : ','
      return `${shown[0]}${mark} ${shown.slice(1).join(' ')}`
    }
    return shown.join(' ')
  }
  catch {
    return ''
  }
}

/** A name part as the sort key reads it: a leading `بن`, the article and the `Abd` spelling folded away. */
function keyOf(text: string, locale: string): string {
  const words = text.split(' ')
  if (words.length > 1 && NASAB.has(fold(words[0]!))) words.shift()
  const bare = words.join(' ').replace(/^(?:(?:al|el)[-\s]+|(?:a[dnrstz]|ash|ath|adh|e[dnrstz])-|[اأإآٱ]ل\s+)/iu, '')
  return fold(bare, locale)
    .replace(/^ال(?=\p{L}{2})/u, '')
    .replace(/^abd(?:ul|el|al|il|ur|ar|un|an|us|as|ud|ad|uz|az|ush|ash)?/u, 'abd')
}

/**
 * A string that sorts parsed names by family name, then given name, then
 * middle names, with plain `<` / `localeCompare`-free comparison.
 *
 * The parts are folded: case, harakat, tatweel, hamza and alef forms, `ى`,
 * Persian `ی` and `ک`, ta marbuta, spaces, hyphens and the article (`ال`,
 * `آل`, `al-`, `el-`, `ad-` …) are ignored, and the Latin `Abdul` / `Abdel` /
 * `Abd al-` spellings share one key, so `عبدالله الحربي` and
 * `عَبْدُ اللّٰه الْحَرْبِي` get the same key. A name with no family name
 * sorts by its given name. With an `ar*` locale (the default) Arabic family
 * names come before Latin ones; with any other locale after them.
 *
 * @example
 * nameSortKey(parseArabicName('أحمد الحربي')) === nameSortKey(parseArabicName('احمد حربي')) // true
 */
export function nameSortKey(parsed: ParsedArabicName, options: NameSortKeyOptions = {}): string {
  try {
    if (!parsed) return ''
    let locale = 'ar'
    try {
      if (options?.locale) locale = Intl.getCanonicalLocales(options.locale)[0] ?? locale
    }
    catch {
      // A malformed tag falls back to 'ar'.
    }
    const primary = parsed.family || parsed.given || ''
    if (!primary) return ''
    const arabicFirst = /^ar(?:-|$)/i.test(locale)
    const bucket = ARABIC.test(primary) === arabicFirst ? '0' : '1'
    const middle = (Array.isArray(parsed.middle) ? parsed.middle : []).map(part => keyOf(part, locale))
    const rest = parsed.family ? [keyOf(parsed.given || '', locale), ...middle] : middle
    return [bucket + keyOf(primary, locale), ...rest].join(' ').trimEnd()
  }
  catch {
    return ''
  }
}
