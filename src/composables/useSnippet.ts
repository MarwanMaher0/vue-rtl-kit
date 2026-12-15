import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { SnippetOptions, SnippetResult } from '../snippet'
import { buildSnippet } from '../snippet'

/**
 * Follow a text and a search query with a reactive snippet: the excerpt
 * around the matches as segments, plus `truncatedStart`, `truncatedEnd`,
 * `matchCount` and `dir` (see {@link buildSnippet}).
 *
 * `text`, `query` and `options` each accept a value, a ref or a getter, and
 * the snippet is rebuilt only when one of them changes. Holds only a computed
 * ref (no watchers, no lifecycle hooks, no DOM access), so it is safe during
 * SSR and outside `setup()`, and renders the same on the server and the client.
 *
 * @example
 * const query = ref('محمد')
 * const snippet = useSnippet(() => props.article.body, query, { radius: 40 })
 * // snippet.value.segments, snippet.value.dir
 */
export function useSnippet(
  text: MaybeRefOrGetter<string | null | undefined>,
  query: MaybeRefOrGetter<string | readonly string[] | null | undefined>,
  options?: MaybeRefOrGetter<SnippetOptions | undefined>,
): ComputedRef<SnippetResult> {
  return computed(() => buildSnippet(toValue(text), toValue(query), toValue(options)))
}
