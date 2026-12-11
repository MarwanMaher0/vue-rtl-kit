/**
 * useTags: the hashtags and mentions of a post, comment or search field.
 *
 * Covers a ref or a getter, reactive options, read-only computed refs, keys
 * that follow the options, and use inside and outside a component.
 */
import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import { countTags, findTags, tagSegments } from '../tags'
import type { TagMatch, TagSegment, TagSegmentsOptions } from '../tags'

/** What {@link useTags} returns: three read-only computed refs. */
export interface UseTagsReturn {
  /** Every tag {@link findTags} finds, in order. */
  tags: ComputedRef<TagMatch[]>
  /** {@link tagSegments} of the text, ready to render as plain text. */
  segments: ComputedRef<TagSegment[]>
  /** How many tags share each {@link normalizeTag} key, in order of first appearance. */
  keys: ComputedRef<Map<string, number>>
}

/**
 * Follow the hashtags and mentions in a text.
 *
 * `text` accepts a string, `null` or `undefined`, as a value, a ref or a
 * getter. `options` are the {@link tagSegments} options (`kinds`, `maxLength`,
 * `ignore`, `isolate`), also as a value, ref or getter. The result holds three
 * computed refs: `tags` (what `findTags` returns), `segments` (what
 * `tagSegments` returns) and `keys` (what `countTags` returns with the same
 * text and options: a `Map` of tag key to count).
 *
 * With `null`, `undefined` or an empty text, `tags` and `segments` are `[]`
 * and `keys` is an empty `Map`.
 *
 * It holds only computed refs: no watchers, no lifecycle hooks and no DOM
 * access, so it is safe during SSR and outside `setup()`.
 *
 * @example
 * const draft = ref('مرحبا #vue و #nuxt')
 * const { segments, keys } = useTags(draft, { kinds: ['hashtag'] })
 */
export function useTags(
  text: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<TagSegmentsOptions | null | undefined>,
): UseTagsReturn {
  return {
    tags: computed(() => findTags(toValue(text), toValue(options))),
    segments: computed(() => tagSegments(toValue(text), toValue(options))),
    keys: computed(() => countTags(toValue(text), toValue(options))),
  }
}
