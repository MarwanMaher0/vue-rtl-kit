import type { PropType, SlotsType } from 'vue'
import { computed, defineComponent, h, hasInjectionContext, inject, ref } from 'vue'
import { useImageCompare } from '../composables/useImageCompare'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { Direction } from '../types'

/**
 * Before/after image comparison slider that follows the reading direction.
 *
 * The `before` slot stays anchored at the inline start (left in LTR, right in
 * RTL) and `after` fills the remainder from the inline end. Dragging toward
 * the inline end (left in RTL) raises `v-model`; arrow keys mirror the same
 * way. Import locally; `createRtl()` does not register it globally.
 */
export const ImageCompare = /*#__PURE__*/ defineComponent({
  name: 'ImageCompare',
  inheritAttrs: false,
  props: {
    /** Split position as a percentage from `0` to `100` (`v-model`). Omit to manage from `50`. */
    modelValue: { type: Number, default: undefined },
    /** Writing direction; defaults to the nearest `<RtlProvider>` or `createRtl()` scope, then `'ltr'`. */
    dir: { type: String as PropType<Direction>, default: undefined },
    /** Arrow-key step in percentage points. Default `5`. */
    step: { type: Number, default: 5 },
    /** Accessible name for the comparison handle. */
    label: { type: String, default: undefined },
  },
  emits: { 'update:modelValue': (value: number) => Number.isFinite(value) },
  slots: Object as SlotsType<{ before: {}, after: {} }>,
  setup(props, { attrs, emit, slots }) {
    const context = hasInjectionContext()
      ? inject(directionScopeKey, null) || inject(rtlInstanceKey, null)
      : null
    const dir = computed<Direction>(() => (props.dir || (context && context.dir.value)) === 'rtl' ? 'rtl' : 'ltr')
    const container = ref<HTMLElement | null>(null)
    const local = ref(props.modelValue ?? 50)
    const position = computed<number>({
      get: () => props.modelValue ?? local.value,
      set: (next) => {
        if (props.modelValue === undefined) local.value = next
        emit('update:modelValue', next)
      },
    })
    const { handleStyle, clipStyles, handleProps } = useImageCompare({
      position,
      dir: () => props.dir,
      step: () => props.step,
      label: () => props.label,
      container,
    })

    return () => {
      const { 'aria-label': ariaLabel, ...rootAttrs } = attrs
      return h('div', {
        ...rootAttrs,
        ref: container,
        class: ['rtl-compare', attrs.class],
        dir: dir.value,
        style: [
          { position: 'relative', overflow: 'hidden', userSelect: 'none', touchAction: 'pan-y' },
          attrs.style,
        ],
      }, [
        h('div', {
          class: 'rtl-compare-after',
          style: [{ position: 'relative', inlineSize: '100%', blockSize: '100%' }, clipStyles.value.after],
        }, slots.after?.({})),
        h('div', {
          class: 'rtl-compare-before',
          style: [{ position: 'absolute', inset: '0' }, clipStyles.value.before],
        }, slots.before?.({})),
        h('div', {
          class: 'rtl-compare-handle',
          ...handleProps.value,
          'aria-label': typeof ariaLabel === 'string' ? ariaLabel : handleProps.value['aria-label'],
          style: [
            handleStyle.value,
            { inlineSize: '20px', marginInlineStart: '-10px', zIndex: 2 },
          ],
        }),
      ])
    }
  },
})

export default ImageCompare
