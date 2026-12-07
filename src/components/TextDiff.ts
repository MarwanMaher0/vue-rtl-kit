import type { PropType } from 'vue'
import { computed, defineComponent, h } from 'vue'
import type { DiffSegment, TextDiffGranularity } from '../textdiff'
import { diffText } from '../textdiff'

const visuallyHidden = {
  position: 'absolute',
  inlineSize: '1px',
  blockSize: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const

/** Direction-neutral isolation: each segment resolves its own bidi context. */
const isolated = { unicodeBidi: 'isolate' } as const

function joinTrimmed(segments: readonly DiffSegment[], type: DiffSegment['type']): string {
  let text = ''
  for (const segment of segments) {
    if (segment.type === type) text += segment.text
  }
  return text.trim()
}

/**
 * Render a readable diff of two texts with `<ins>` and `<del>` inside a
 * `dir="auto"` container. Every segment - equal text in a `<span>`, insertions
 * and deletions in `<ins>` and `<del>` - is isolated (`unicode-bidi: isolate`)
 * so mixed Arabic and English segments keep their logical order inside RTL
 * paragraphs instead of being reordered by the bidi algorithm. Only logical,
 * direction-neutral CSS is used.
 *
 * The visual diff is `aria-hidden`; a visually hidden text alternative reads
 * the revised (`after`) text followed by the inserted and deleted words
 * announced in Arabic and English.
 *
 * @example
 * <TextDiff before="مرحبا بالعالم" after="مرحبا يا بالعالم" />
 */
export const TextDiff = /*#__PURE__*/ defineComponent({
  name: 'TextDiff',
  inheritAttrs: false,
  props: {
    /** The original text. */
    before: { type: String, required: true },
    /** The revised text. */
    after: { type: String, required: true },
    /** Element to render. Default `'span'`. */
    as: { type: String, default: 'span' },
    /** Compare whole words (default) or grapheme clusters. */
    granularity: { type: String as PropType<TextDiffGranularity>, default: 'word' },
    /** Treat added or removed tashkeel as equal. */
    ignoreTashkeel: { type: Boolean, default: false },
    /** Treat added or removed tatweel as equal. */
    ignoreTatweel: { type: Boolean, default: false },
    /** Treat Arabic-Indic and Persian digits as their ASCII equivalents. */
    normalizeDigits: { type: Boolean, default: false },
    /** Treat `آ`, `أ`, `إ` and `ٱ` as plain `ا`. */
    normalizeAlef: { type: Boolean, default: false },
  },
  setup(props, { attrs }) {
    const segments = computed(() => diffText(props.before, props.after, {
      granularity: props.granularity,
      ignoreTashkeel: props.ignoreTashkeel,
      ignoreTatweel: props.ignoreTatweel,
      normalizeDigits: props.normalizeDigits,
      normalizeAlef: props.normalizeAlef,
    }))

    return () => {
      // Every segment - equal, inserted and deleted - gets its own isolated
      // element so the bidi algorithm cannot reorder any of them.
      const visual = segments.value.map(segment => h(
        segment.type === 'equal' ? 'span' : segment.type === 'insert' ? 'ins' : 'del',
        { style: isolated },
        segment.text,
      ))

      const inserted = joinTrimmed(segments.value, 'insert')
      const deleted = joinTrimmed(segments.value, 'delete')
      const arabicParts: string[] = []
      const englishParts: string[] = []
      if (inserted) {
        arabicParts.push(`أُضيف: «${inserted}»`)
        englishParts.push(`Inserted: “${inserted}”`)
      }
      if (deleted) {
        arabicParts.push(`حُذف: «${deleted}»`)
        englishParts.push(`Deleted: “${deleted}”`)
      }
      const arabic = arabicParts.length ? `${arabicParts.join('، ')}.` : 'لا تغييرات.'
      const english = englishParts.length ? `${englishParts.join('; ')}.` : 'No changes.'

      return h(props.as, { dir: 'auto', ...attrs }, [
        h('span', { 'aria-hidden': 'true', style: isolated }, visual),
        h('span', { style: visuallyHidden }, [
          h('span', { dir: 'auto' }, props.after),
          h('span', { lang: 'ar', dir: 'rtl' }, arabic),
          h('span', { lang: 'en', dir: 'ltr' }, english),
        ]),
      ])
    }
  },
})

export default TextDiff