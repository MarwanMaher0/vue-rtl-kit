import type { PropType, SlotsType, VNode } from 'vue'
import { defineComponent, h } from 'vue'
import { schemaToJsonLd } from '../breadcrumb'
import type { BreadcrumbItem, BreadcrumbSeparatorKind } from '../breadcrumb'
import { useBreadcrumbs } from '../composables/useBreadcrumbs'
import type { Direction } from '../types'

export interface BreadcrumbItemSlotProps<T = BreadcrumbItem> {
  item: T
  /** Logical position of the crumb in the complete trail. */
  index: number
  /** `true` for the last crumb, the current page. */
  current: boolean
  /** The isolated (and shortened) label, ready to render. */
  label: string
}

export interface BreadcrumbSeparatorSlotProps {
  /** Separator character for the resolved direction. */
  char: string
  /** `true` when the character was mirrored for RTL. */
  mirrored: boolean
  dir: Direction
  /** Logical position of the crumb that follows the separator. */
  index: number
}

// Logical properties and direction-neutral shorthands only. Every crumb is
// an inline isolate, so its label cannot influence its neighbours.
const listStyle = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', margin: '0', padding: '0', listStyle: 'none' }
const separatorStyle = { unicodeBidi: 'isolate', marginInline: '0.25em' }

/** Direction-aware breadcrumb trail with a collapsible middle, isolated labels and optional JSON-LD. */
export const BreadcrumbNav = /*#__PURE__*/ defineComponent({
  name: 'BreadcrumbNav',
  props: {
    /** The trail in logical order. The last item is the current page. */
    items: { type: Array as PropType<BreadcrumbItem[]>, required: true },
    dir: { type: String as PropType<Direction>, default: undefined },
    /** Separator glyph. Default `'chevron'`. */
    separator: { type: String as PropType<BreadcrumbSeparatorKind>, default: undefined },
    /** Maximum number of rendered entries, the reveal button included. Default `4`. */
    maxVisible: { type: Number, default: undefined },
    /** Maximum label length in grapheme clusters. Default `32`. Longer labels get an ellipsis. */
    maxChars: { type: Number, default: undefined },
    /**
     * Accessible name of the reveal button. A string is used as is; a function gets the hidden count and
     * whether they are shown. Default: `Show 3 hidden items` / `Hide 3 items`.
     */
    toggleLabel: { type: [String, Function] as PropType<string | ((count: number, expanded: boolean) => string)>, default: undefined },
    /** Absolute URL used to resolve relative `href` values for the JSON-LD. */
    baseUrl: { type: String, default: undefined },
    /** Render a `<script type="application/ld+json">` with the schema.org `BreadcrumbList`. */
    jsonLd: Boolean,
  },
  slots: Object as SlotsType<{
    item: BreadcrumbItemSlotProps
    separator: BreadcrumbSeparatorSlotProps
  }>,
  setup(props, { slots }) {
    const breadcrumbs = useBreadcrumbs({
      items: () => props.items,
      dir: () => props.dir,
      separator: () => props.separator,
      maxVisible: () => props.maxVisible,
      maxChars: () => props.maxChars,
      baseUrl: () => props.baseUrl,
    })
    const { visible, hiddenAt, hiddenCount, separator, isExpanded, toggleLabel, aria, label, dir } = breadcrumbs

    return () => {
      const all = props.items
      const shown = visible.value
      const at = hiddenAt.value
      const direction = dir.value
      const { char, mirrored } = separator.value
      const { navProps, itemProps } = aria
      const custom = props.toggleLabel
      const toggle = (): VNode => h('li', { key: 'toggle', class: 'rtl-breadcrumb-overflow', style: separatorStyle }, [
        h('button', {
          class: 'rtl-breadcrumb-toggle',
          type: 'button',
          'data-crumb-toggle': '',
          'aria-expanded': String(isExpanded.value),
          'aria-label': typeof custom === 'function' ? custom(hiddenCount.value, isExpanded.value) : custom ?? toggleLabel.value,
          // The button only exists while the trail is collapsible, so flipping is expand() / collapse().
          onClick: () => (isExpanded.value = !isExpanded.value),
        }, '\u2026'),
      ])

      const children: VNode[] = []
      if (at === 0 && hiddenCount.value > 0) children.push(toggle())
      shown.forEach((item, position) => {
        const index = position < at ? position : all.length - shown.length + position
        const current = index === all.length - 1
        const text = label(item)
        const parts: VNode[] = []
        if (index > 0) {
          parts.push(h('span', {
            class: 'rtl-breadcrumb-separator',
            style: separatorStyle,
            'data-crumb-separator': '',
            'aria-hidden': 'true',
            // Paired punctuation such as ‹ is mirrored by the bidi
            // algorithm inside RTL text; an LTR isolate keeps the glyph.
            dir: mirrored ? 'ltr' : undefined,
          }, slots.separator?.({ char, mirrored, dir: direction, index }) ?? char))
        }
        const custom = slots.item?.({ item, index, current, label: text })
        parts.push(...(custom ?? [h(item.href !== undefined && !current ? 'a' : 'span', {
          class: current ? 'rtl-breadcrumb-current' : item.href === undefined ? undefined : 'rtl-breadcrumb-link',
          href: current ? undefined : item.href,
        }, text)]))
        children.push(h('li', {
          key: index,
          class: 'rtl-breadcrumb-item',
          style: separatorStyle,
          'data-crumb': '',
          ...itemProps(current),
        }, parts))
        if (position + 1 === at && hiddenCount.value > 0) children.push(toggle())
      })

      const content: VNode[] = [h('ol', { class: 'rtl-breadcrumb-list', style: listStyle }, children)]
      if (props.jsonLd) {
        content.push(h('script', { type: 'application/ld+json', innerHTML: schemaToJsonLd(breadcrumbs.schema.value) }))
      }
      return h('nav', { class: 'rtl-breadcrumb', dir: direction, ...navProps }, content)
    }
  },
})
