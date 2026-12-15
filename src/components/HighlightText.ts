import type { PropType, VNode } from 'vue'
import { computed, defineComponent, h } from 'vue'
import type { SearchOptions } from '../search'
import { buildSnippet } from '../snippet'

/**
 * Render a search-result excerpt of `text` with the matches of `query` in
 * `<mark>` elements and everything else as plain text nodes (see
 * {@link buildSnippet}). Nothing is parsed as HTML, so text and queries from
 * users are safe to pass.
 *
 * The root element carries the `dir` of the text, so the leading ellipsis is
 * on the start side and the trailing one on the end side in an RTL result
 * list and in an LTR one. Pass `:radius="Infinity"` to highlight inside the
 * whole text without cutting it.
 *
 * @example
 * <HighlightText :text="article.body" :query="search" :radius="40" />
 */
export const HighlightText = /*#__PURE__*/ defineComponent({
  name: 'HighlightText',
  inheritAttrs: false,
  props: {
    /** The full text to take the excerpt from. */
    text: { type: String, default: '' },
    /** One search query, or several. */
    query: { type: [String, Array] as PropType<string | readonly string[]>, default: '' },
    /** Element to render. Default `'span'`. */
    as: { type: String, default: 'span' },
    /** Characters of context on each side of a match. Default `60`. */
    radius: { type: Number, default: undefined },
    /** Most matches to highlight. Default `3`. */
    maxMatches: { type: Number, default: undefined },
    /** Marker written where text was left out. Default `'\u2026'`. */
    ellipsis: { type: String, default: undefined },
    /** Widen cuts to whole words. Default `true`. */
    wordBoundary: { type: Boolean, default: true },
    /** Folding switches for the search. */
    search: { type: Object as PropType<SearchOptions>, default: undefined },
    /** `class` for each `<mark>`. */
    markClass: { type: String, default: undefined },
  },
  setup(props, { attrs }) {
    const snippet = computed(() => buildSnippet(props.text, props.query, {
      radius: props.radius,
      maxMatches: props.maxMatches,
      ellipsis: props.ellipsis,
      wordBoundary: props.wordBoundary,
      search: props.search,
    }))

    return () => {
      // Neighbouring plain segments (an ellipsis and its context) share one
      // text node, which is also what the browser builds from server HTML.
      const children: (string | VNode)[] = []
      let plain = ''
      for (const segment of snippet.value.segments) {
        if (!segment.match) {
          plain += segment.text
          continue
        }
        if (plain) children.push(plain)
        plain = ''
        children.push(h('mark', props.markClass ? { class: props.markClass } : null, segment.text))
      }
      if (plain) children.push(plain)
      return h(props.as, { dir: snippet.value.dir, ...attrs }, children)
    }
  },
})

export default HighlightText
