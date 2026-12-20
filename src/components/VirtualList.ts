import type { PropType, SlotsType } from 'vue'
import { defineComponent, h, shallowRef } from 'vue'
import type { UseVirtualListReturn } from '../composables/useVirtualList'
import { useVirtualList } from '../composables/useVirtualList'
import type { Direction } from '../types'
import type { VirtualAxis, VirtualItemSize } from '../virtuallist'

/** Scope of the default slot: one rendered item. */
export interface VirtualListSlotProps {
  index: number
  /** `true` for the item the keyboard is on; it is also the list's tab stop. */
  active: boolean
  /** Pixels from the start edge of the list (the right edge in RTL). */
  offset: number
  size: number
}

/** What a template ref to `<VirtualList>` exposes. */
export type VirtualListExposed = Pick<UseVirtualListReturn, 'scrollToIndex'>

const component = /*#__PURE__*/ defineComponent({
  name: 'VirtualList',
  props: {
    count: { type: Number, required: true },
    itemSize: { type: [Number, Array, Function] as PropType<VirtualItemSize>, required: true },
    axis: { type: String as PropType<VirtualAxis>, default: undefined },
    dir: { type: String as PropType<Direction>, default: undefined },
    overscan: { type: Number, default: undefined },
    gap: { type: Number, default: undefined },
    label: { type: String, default: undefined },
    viewportSize: { type: Number, default: undefined },
  },
  slots: Object as SlotsType<{ default: VirtualListSlotProps }>,
  setup(props, { expose, slots }) {
    const container = shallowRef<HTMLElement | null>(null)
    const list = useVirtualList({
      count: () => props.count,
      itemSize: () => props.itemSize,
      axis: () => props.axis,
      dir: () => props.dir,
      overscan: () => props.overscan,
      gap: () => props.gap,
      viewportSize: () => props.viewportSize,
      container,
    })
    expose({ scrollToIndex: list.scrollToIndex })

    return () => {
      const inline = props.axis === 'inline'
      const total = `${list.totalSize.value}px`
      const setSize = props.count > 0 ? Math.floor(props.count) : 0
      return h('div', {
        ref: container,
        class: 'rtl-virtual-list',
        dir: list.dir.value,
        role: 'list',
        'aria-label': props.label,
        'data-axis': inline ? 'inline' : 'block',
        // The size along the axis is yours to set; the list only scrolls.
        style: { position: 'relative', overflow: 'auto' },
        onScroll: list.onScroll,
        onKeydown: list.onKeydown,
        onFocusin: list.onFocusin,
      }, [
        h('div', {
          class: 'rtl-virtual-list-spacer',
          role: 'none',
          style: {
            position: 'relative',
            inlineSize: inline ? total : '100%',
            blockSize: inline ? '100%' : total,
          },
        }, list.items.value.map(item => h('div', {
          key: item.index,
          class: 'rtl-virtual-list-item',
          role: 'listitem',
          // Only a window of items exists, so tell assistive tech where each one sits.
          'aria-setsize': setSize,
          'aria-posinset': item.index + 1,
          'data-index': item.index,
          'data-active': item.active ? '' : undefined,
          tabindex: item.active ? 0 : -1,
          style: item.style,
        }, slots.default
          ? slots.default({ index: item.index, active: item.active, offset: item.offset, size: item.size })
          : String(item.index)))),
      ])
    }
  },
})

/**
 * A virtual list that renders only the items in view. Offsets are measured
 * from the start edge, so a horizontal list scrolls from the right in RTL and
 * `scrollToIndex` lands where the reading order expects. Give it a size along
 * its axis and render each item through the default slot.
 */
export const VirtualList = component as typeof component & (new () => InstanceType<typeof component> & VirtualListExposed)

export default VirtualList
