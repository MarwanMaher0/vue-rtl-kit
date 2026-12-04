import type { CompareOptions } from './collate'
import { transliterateDigits } from './format'

const ARABIC_DECORATION = /[\u064B-\u0652]|\u0640|\u0670/g
const HIJAI = 'ابتثجحخدذرزسشصضطظعغفقكلمنهويABCDEFGHIJKLMNOPQRSTUVWXYZ#'
const ABJADI = 'ابجدهوزحطيكلمنسعفصقرشتثخذضظغ'

export type AlphabetOrder = 'hijai' | 'abjadi'

export interface InitialOptions {
  /** Ignore a written initial ال or ٱل. Off by default: the prefix can be part of a name. */
  stripArticle?: boolean
}

export interface AlphabetIndexOptions<T> extends InitialOptions {
  /** Read the display label. Strings can be passed without a key. */
  key?: (item: T) => string
  /** Collation locale within each section, not the order of the sections. */
  locale?: CompareOptions['locale']
  order?: AlphabetOrder
}

export interface AlphabetSection<T> {
  letter: string
  items: T[]
}

function alphabet(order?: AlphabetOrder): string {
  return order === 'abjadi' ? ABJADI + HIJAI.slice(28) : HIJAI
}

/** All the jump-bar labels, including Latin A–Z and the final # bucket. */
export function alphabetLetters(order?: AlphabetOrder): string[] {
  return [...alphabet(order)]
}

/** Get the index label without changing the original text. */
export function getInitial(text: string, options: InitialOptions = {}): string {
  // NFKD exposes the seat of hamza. Keep any decomposed hamza/madda marks
  // until after the prefix check so آل and إل are not mistaken for ال.
  const clean = text.normalize('NFKD').replace(ARABIC_DECORATION, '').trimStart()
  const offset = options.stripArticle && /^[اٱ]ل[ء-يٱ-ٳ]/.test(clean) ? 2 : 0
  const first = (clean[offset] || '#').toUpperCase()[0]!
  return 'ااااهي'['ٱٲٳءةى'.indexOf(first)] || (HIJAI.includes(first) ? first : '#')
}

// Only the default sortByLocale settings apply to alphabet sections. Use one
// collator per index instead of bundling the general-purpose sort options and cache.
function indexCollator(locale: string | string[]): Intl.Collator {
  const tags = [locale].flat().map(tag => tag.replace(/_/g, '-'))
  const options = { numeric: true, caseFirst: 'false' } as const
  try {
    return new Intl.Collator([...tags, 'en'], options)
  }
  catch (error) {
    if (!(error instanceof RangeError)) throw error
    const valid = tags.flatMap((tag) => {
      for (const candidate of [tag, tag.split('-')[0]!]) {
        try {
          return Intl.getCanonicalLocales(candidate)
        }
        catch { continue }
      }
      return []
    })
    return new Intl.Collator([...valid, 'en'], options)
  }
}

/** Build all buckets once so the composable can also show the empty letters. */
export function indexSections<T>(items: readonly T[], options: AlphabetIndexOptions<T>): AlphabetSection<T>[] {
  const { key = String, order, locale = 'en' } = options
  const letters = alphabet(order)
  const compare = indexCollator(locale).compare
  const buckets = [...letters].map(() => [] as { item: T, key: string | null }[])
  for (const item of items) {
    const text = key(item)
    const bucket = buckets[letters.indexOf(getInitial(text, options))]!
    // As in sortByLocale, truly empty labels precede those that merely fold to empty.
    bucket.push({ item, key: text ? transliterateDigits(text.replace(ARABIC_DECORATION, ''), 'latn') : null })
  }
  return buckets.map((bucket, index) => ({
    letter: letters[index]!,
    items: bucket.sort((a, b) => a.key === b.key ? 0 : a.key === null ? -1 : b.key === null ? 1 : compare(a.key, b.key))
      .map(({ item }) => item),
  }))
}

/** Group by letter, keeping the stable locale order of the original labels. */
export function groupByInitial<T>(items: readonly T[], options: AlphabetIndexOptions<T> = {}): AlphabetSection<T>[] {
  return indexSections(items, options).filter(section => section.items.length)
}
