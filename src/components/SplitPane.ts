import type { PropType, SlotsType } from 'vue'
import { computed, defineComponent, h, hasInjectionContext, inject, ref } from 'vue'
import { useSplitter } from '../composables/useSplitter'
import { directionScopeKey } from '../keys'
import type { SplitOrientation } from '../splitter'
import { splitSize } from '../splitter'
import type { Direction } from '../types'

/**
 * Two panes with a draggable, keyboard-accessible separator between them.
 *
 * The `start` slot renders at the inline start — left in LTR, right in RTL,
 * top for a vertical split — and `v-model:size` holds its size in pixels.
 * Layout is a CSS grid placed logically: the first track follows the
 * container's `dir`, so no physical left/right styles are involved. Import
 * locally; `createRtl()` does not register it globally.
 */
export const SplitPane = /*#__PURE__*/ defineComponent({
  name: 'SplitPane',
  inheritAttrs: false,
  props: {
    /** Start pane size in pixels (`v-model:size`). Omit to let the component manage it from `200`. */
    size: { type: Number, default: undefined },
    /** Smallest allowed size. Default `0`. */
    min: { type: Number, default: 0 },
    /** Largest allowed size. Default `Infinity`. */
    max: { type: Number, default: Infinity },
    /** Layout axis. Default `'horizontal'`. */
    orientation: { type: String as PropType<SplitOrientation>, default: 'horizontal' },
    /** Writing direction; defaults to the nearest `<RtlProvider>` / `createRtl()` scope. */
    dir: { type: String as PropType<Direction>, default: undefined },
    /** Accessible name for the separator, usually the start pane's label. */
    label: { type: String, default: undefined },
  },
  emits: { 'update:size': (size: number) => Number.isFinite(size) },
  slots: Object as SlotsType<{ start: {}, end: {} }>,
  setup(props, { attrs, emit, slots }) {
    const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
    const dir = computed<Direction>(() => props.dir ?? context?.dir.value ?? 'ltr')
    const local = ref(props.size ?? 200)
    // Read clamped so an out-of-bounds model renders inside the bounds on
    // mount; the model itself only changes when the user interacts.
    const size = computed<number>({
      get: () => splitSize({ size: props.size ?? local.value, delta: 0, min: props.min, max: props.max }),
      set: (next) => {
        if (props.size === undefined) local.value = next
        emit('update:size', next)
      },
    })
    const { separatorProps, dragging } = useSplitter({
      size,
      min: () => props.min,
      max: () => props.max,
      dir: () => props.dir,
      orientation: () => props.orientation,
      label: () => props.label,
    })

    return () => {
      const horizontal = props.orientation === 'horizontal'
      const track = `${size.value}px 8px 1fr`
      const paneStyle = { overflow: 'auto', minInlineSize: 0, minBlockSize: 0 } as const
      return h('div', {
        ...attrs,
        class: ['rtl-split', attrs.class],
        dir: dir.value,
        'data-orientation': props.orientation,
        'data-dragging': dragging.value ? '' : undefined,
        style: [attrs.style, {
          display: 'grid',
          gridTemplateColumns: horizontal ? track : undefined,
          gridTemplateRows: horizontal ? undefined : track,
        }],
      }, [
        h('div', { class: 'rtl-split-start', style: paneStyle }, slots.start?.({})),
        h('div', {
          ...separatorProps.value,
          class: 'rtl-split-separator',
        }),
        h('div', { class: 'rtl-split-end', style: paneStyle }, slots.end?.({})),
      ])
    }
  },
})

export default SplitPane
