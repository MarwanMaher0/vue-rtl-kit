import type { PropType, SlotsType } from 'vue'
import { computed, defineComponent, h, ref } from 'vue'
import { useSwipeRow } from '../composables/useSwipeRow'
import type { SwipeRowSide, SwipeRowState } from '../swiperow'
import type { Direction } from '../types'

/** Props passed to the default slot of {@link SwipeRow}. */
export interface SwipeRowDefaultSlotProps {
  state: SwipeRowState
  open: (side: SwipeRowSide) => void
  close: () => void
}

/** Props passed to the `start` and `end` action slots of {@link SwipeRow}. */
export interface SwipeRowActionSlotProps {
  state: SwipeRowState
  close: () => void
}

/** Props accepted by {@link SwipeRow}. */
export interface SwipeRowProps {
  /** Current open state (`v-model`). Omit to manage it internally. */
  modelValue?: SwipeRowState
  /** Direction; defaults to the nearest `<RtlProvider>` / `createRtl()` scope, then `'ltr'`. */
  dir?: Direction
  /** Maximum reveal distance in CSS pixels. Default `120`. */
  maxReveal?: number
}

const DEFAULT_MAX_REVEAL = 120

function isValidState(value: unknown): value is SwipeRowState {
  return value === 'closed' || value === 'start' || value === 'end'
}

/**
 * An RTL-aware swipe-to-reveal row.
 *
 * Place row content in the default slot and trailing/leading actions in the
 * `start` and `end` slots. Action panels sit with logical CSS insets
 * (`inset-inline-start` / `inset-inline-end`), so swiping toward the inline
 * end (right in LTR, left in RTL) uncovers the `start` action with no
 * stylesheet required.
 */
export const SwipeRow = /*#__PURE__*/ defineComponent({
  name: 'SwipeRow',
  props: {
    dir: { type: String as PropType<Direction>, default: undefined },
    maxReveal: { type: Number, default: undefined },
    modelValue: { type: String as PropType<SwipeRowState>, default: undefined },
  },
  emits: {
    'update:modelValue': (value: SwipeRowState) => isValidState(value),
  },
  slots: Object as SlotsType<{
    default?: SwipeRowDefaultSlotProps
    start?: SwipeRowActionSlotProps
    end?: SwipeRowActionSlotProps
  }>,
  setup(props, { emit, slots }) {
    const local = ref<SwipeRowState>('closed')
    const model = computed<SwipeRowState>({
      get: () => props.modelValue ?? local.value,
      set(next) {
        if (props.modelValue === undefined) local.value = next
        emit('update:modelValue', next)
      },
    })
    const maxRevealPx = computed(() =>
      Number.isFinite(props.maxReveal) ? Math.max(0, props.maxReveal!) : DEFAULT_MAX_REVEAL,
    )
    const { state, rowStyle, onPointerdown, onKeydown, open, close, dir } = useSwipeRow({
      dir: () => props.dir,
      maxReveal: maxRevealPx,
      modelValue: model,
    })

    return () => h('div', {
      class: 'rtl-swipe-row',
      dir: dir.value,
      'data-state': state.value,
      'data-open': state.value !== 'closed' ? 'true' : undefined,
      style: {
        position: 'relative',
        overflow: 'hidden',
      },
    }, [
      slots.start
        ? h('div', {
            class: 'rtl-swipe-row-action rtl-swipe-row-start',
            'aria-hidden': state.value !== 'start' ? 'true' : undefined,
            inert: state.value !== 'start' ? true : undefined,
            style: {
              position: 'absolute',
              insetBlock: '0',
              insetInlineStart: '0',
              inlineSize: `${maxRevealPx.value}px`,
              display: 'flex',
              alignItems: 'stretch',
            },
          }, slots.start({ state: state.value, close }))
        : null,
      slots.end
        ? h('div', {
            class: 'rtl-swipe-row-action rtl-swipe-row-end',
            'aria-hidden': state.value !== 'end' ? 'true' : undefined,
            inert: state.value !== 'end' ? true : undefined,
            style: {
              position: 'absolute',
              insetBlock: '0',
              insetInlineEnd: '0',
              inlineSize: `${maxRevealPx.value}px`,
              display: 'flex',
              alignItems: 'stretch',
            },
          }, slots.end({ state: state.value, close }))
        : null,
      h('div', {
        class: 'rtl-swipe-row-content',
        tabindex: 0,
        style: {
          position: 'relative',
          zIndex: 1,
          background: 'Canvas',
          ...rowStyle.value,
        },
        onPointerdown,
        onKeydown,
      }, slots.default?.({ state: state.value, open, close })),
    ])
  },
})

export default SwipeRow
