import type { ComputedRef, Ref } from 'vue'
import { ref } from 'vue'
import { countTags, findTags, normalizeTag, tagSegments, useTags } from 'vue-rtl-kit'
import type { TagKind, TagMatch, TagOptions, TagRange, TagSegment, TagSegmentsOptions, UseTagsReturn } from 'vue-rtl-kit'

const options: TagOptions = { kinds: ['hashtag', 'mention'], maxLength: 100, ignore: [{ start: 0, end: 10 }] }
const ranges: readonly TagRange[] = options.ignore!
export const tags: TagMatch[] = findTags('مرحبا #vue @nuxt', options)
export const raw: string = tags[0]!.raw
export const value: string = tags[0]!.value
export const start: number = tags[0]!.start
export const end: number = tags[0]!.end
export const kind: TagKind = tags[0]!.kind
export const key: string = normalizeTag('#Vue')
export const counts: Map<string, number> = countTags('#vue #Vue')
export const segments: TagSegment[] = tagSegments('مرحبا #vue', { isolate: false })
export const type: 'text' | 'tag' = segments[0]!.type
export const text: string = segments[0]!.text
export const segmentKind: TagKind | undefined = segments[1]!.kind
export const segmentKey: string | undefined = segments[1]!.key
export const segmentDir: 'rtl' | 'ltr' | undefined = segments[1]!.dir
const segmentOptions: TagSegmentsOptions = { kinds: ['mention'], maxLength: 20, ignore: [{ start: 3, end: 8 }], isolate: true }
export const onlyMentions: TagSegment[] = tagSegments('#vue @nuxt.js', segmentOptions)
export const hashtagOnly: TagMatch[] = findTags('#vue @nuxt', { kinds: ['hashtag'] })
export const noLimit: TagMatch[] = findTags('#vue', { maxLength: Infinity })
// @ts-expect-error kinds accepts only hashtag and mention.
findTags('#vue', { kinds: ['link'] })
// @ts-expect-error A tag kind is not a plain string.
const wrong: TagKind = 'link'
// @ts-expect-error maxLength is a number.
findTags('#vue', { maxLength: '100' })
// @ts-expect-error A segment type is text or tag.
const wrongType: 'text' | 'tag' = 'html'

const draft: Ref<string | null> = ref('#vue')
export const fromRef: UseTagsReturn = useTags(draft)
export const fromGetter: UseTagsReturn = useTags(() => draft.value, () => options)
export const fromString: UseTagsReturn = useTags('#vue', { kinds: ['hashtag'] })
export const withNull: UseTagsReturn = useTags(null)
export const resultTags: ComputedRef<TagMatch[]> = fromRef.tags
export const resultSegments: ComputedRef<TagSegment[]> = fromRef.segments
export const resultKeys: ComputedRef<Map<string, number>> = fromRef.keys
// @ts-expect-error The result is computed and read-only.
fromRef.tags.value = []
// @ts-expect-error A number is not a text.
useTags(42)
export { ranges, wrong, wrongType }
