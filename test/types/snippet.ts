import type { ComputedRef } from 'vue'
import { h, ref } from 'vue'
import { HighlightText, buildSnippet, segmentsToHtml, useSnippet } from 'vue-rtl-kit'
import type { SearchOptions, SegmentsToHtmlOptions, SnippetOptions, SnippetResult, SnippetSegment } from 'vue-rtl-kit'

const search: SearchOptions = { taMarbuta: false }
const options: SnippetOptions = { radius: 60, maxMatches: 3, ellipsis: '\u2026', wordBoundary: true, search }
export const result: SnippetResult = buildSnippet('ذهب مُحَمَّدٌ إلى المدرسة', 'محمد', options)
export const several: SnippetResult = buildSnippet('ذهب مُحَمَّدٌ إلى المدرسة', ['محمد', 'مدرسه'] as const)
export const nullable: SnippetResult = buildSnippet(null, undefined)
export const segments: SnippetSegment[] = result.segments
export const first: SnippetSegment | undefined = segments[0]
export const text: string = segments.map(segment => segment.text).join('')
export const matches: boolean[] = segments.map(segment => segment.match)
export const truncatedStart: boolean = result.truncatedStart
export const truncatedEnd: boolean = result.truncatedEnd
export const matchCount: number = result.matchCount
export const dir: 'ltr' | 'rtl' = result.dir
// @ts-expect-error dir is 'ltr' or 'rtl', never 'auto'.
export const auto: 'auto' = result.dir

const htmlOptions: SegmentsToHtmlOptions = { tag: 'mark', className: 'hit' }
export const html: string = segmentsToHtml(segments, htmlOptions)
export const fromLiteral: string = segmentsToHtml([{ text: 'نص', match: true }])
export const fromNothing: string = segmentsToHtml(null)

// @ts-expect-error radius is a number.
buildSnippet('نص', 'نص', { radius: '60' })
// @ts-expect-error wordBoundary is a boolean.
buildSnippet('نص', 'نص', { wordBoundary: 'yes' })
// @ts-expect-error unknown options are rejected.
buildSnippet('نص', 'نص', { length: 10 })
// @ts-expect-error a query is a string or an array of strings.
buildSnippet('نص', 42)
// @ts-expect-error segments need text and match.
segmentsToHtml([{ text: 'نص' }])
// @ts-expect-error className is a string.
segmentsToHtml(segments, { className: ['hit'] })

const body = ref('ذهب مُحَمَّدٌ إلى المدرسة')
const query = ref<string | string[]>('محمد')
export const snippet: ComputedRef<SnippetResult> = useSnippet(body, query)
export const fromGetters: ComputedRef<SnippetResult> = useSnippet(() => body.value, () => query.value, () => options)
export const fromValues: ComputedRef<SnippetResult> = useSnippet('نص', ['نص'], { radius: 0 })
export const fromNullable: ComputedRef<SnippetResult> = useSnippet(ref<string | null>(null), ref<string | undefined>(undefined))
export const reactiveDir: 'ltr' | 'rtl' = snippet.value.dir
// @ts-expect-error the snippet is a read-only computed ref.
snippet.value = result
// @ts-expect-error a number is not a text.
useSnippet(42, 'نص')

export const vnode = h(HighlightText, {
  text: body.value,
  query: ['محمد', 'مدرسه'],
  as: 'p',
  radius: 40,
  maxMatches: 2,
  ellipsis: '...',
  wordBoundary: false,
  search,
  markClass: 'hit',
})
export const minimal = h(HighlightText, { text: body.value, query: 'محمد' })
// @ts-expect-error radius is a number.
h(HighlightText, { text: body.value, query: 'محمد', radius: '40' })
