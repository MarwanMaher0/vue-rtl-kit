import type { PropType, SlotsType } from 'vue'
import { computed, defineComponent, h, ref } from 'vue'
import { useRating } from '../composables/useRating'
import type { StarFill } from '../rating'
import type { Direction } from '../types'

export interface RatingStarSlotProps {
  /** Zero-based position from inline start. */
  index: number
  fill: StarFill
}

/** One focusable slider, or a read-only image. DOM order never reverses. */
export const RatingStars = /*#__PURE__*/ defineComponent({
  name: 'RatingStars',
  props: {
    modelValue: { type: Number, default: undefined },
    max: { type: Number, default: 5 },
    step: { type: Number, default: 1 },
    readonly: Boolean,
    dir: { type: String as PropType<Direction>, default: undefined },
    label: { type: String, default: undefined },
  },
  emits: { 'update:modelValue': (value: number) => Number.isFinite(value) },
  slots: Object as SlotsType<{ star: RatingStarSlotProps }>,
  setup(props, { emit, slots }) {
    const localValue = ref(0)
    const value = computed({
      get: () => props.modelValue ?? localValue.value,
      set(next: number) {
        if (props.modelValue === undefined) localValue.value = next
        emit('update:modelValue', next)
      },
    })
    const { rootProps, starProps } = useRating({
      value,
      max: () => props.max,
      step: () => props.step,
      readonly: () => props.readonly,
      dir: () => props.dir,
      label: () => props.label,
    })

    return () => h('span', {
      ...rootProps.value,
      class: 'rtl-rating',
      style: { display: 'inline-flex', userSelect: 'none', cursor: props.readonly ? 'default' : 'pointer' },
    }, Array.from({ length: rootProps.value['aria-valuemax'] }, (_, index) => {
      const foreground = starProps(index)
      const fill = foreground['data-fill']
      return h('span', {
        key: index,
        class: 'rtl-rating-star',
        'aria-hidden': 'true',
        'data-fill': fill,
        style: { flex: '1 1 0', minInlineSize: '1em', position: 'relative', textAlign: 'center' },
      }, slots.star?.({ index, fill }) ?? [
        h('span', { style: { opacity: 0.25 } }, '★'),
        h('span', { style: { position: 'absolute', inset: 0, ...foreground.style } }, '★'),
      ])
    }))
  },
})
