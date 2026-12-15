import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { ArabicToken, ExtractKeywordsOptions, Keyword } from '../keywords'
import { extractKeywords, tokenizeArabic } from '../keywords'

/** Reactive result returned by {@link useKeywords}. */
export interface UseKeywordsReturn {
  /** Word tokens of the current source (see {@link tokenizeArabic}). */
  tokens: ComputedRef<ArabicToken[]>
  /** Ranked keywords of the current source (see {@link extractKeywords}). */
  keywords: ComputedRef<Keyword[]>
}

/**
 * Reactive tokens and keywords for Arabic (or mixed Arabic / Latin) text.
 *
 * Accepts a plain string, ref or getter for both `source` and `options`.
 * `tokens` is `tokenizeArabic(source)` and `keywords` is
 * `extractKeywords(source, options)`, so editing the text or changing `limit`,
 * `locale`, `ngrams` or `stopwords` updates both.
 *
 * Holds only computed refs (no watchers, no lifecycle hooks, no DOM access), so
 * it is safe during SSR and produces identical server and client output.
 *
 * @example
 * const article = ref('الكتاب كتاب الكتاب')
 * const { tokens, keywords } = useKeywords(article, { limit: 5 })
 */
export function useKeywords(
  source: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<ExtractKeywordsOptions | undefined>,
): UseKeywordsReturn {
  const tokens = computed<ArabicToken[]>(() => tokenizeArabic(toValue(source)))
  const keywords = computed<Keyword[]>(() => extractKeywords(toValue(source), toValue(options)))
  return { tokens, keywords }
}