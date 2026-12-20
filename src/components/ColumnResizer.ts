import type { PropType } from 'vue'
import { computed, defineComponent, h, ref } from 'vue'
import { useTableColumns } from '../composables/useTableColumns'
import { COLUMN_BIG_STEP, COLUMN_MAX, COLUMN_MIN, COLUMN_STEP } from '../tablecolumns'
import type { Direction } from '../types'

/**
 * The resize handle of one table column.
 *
 * Drop it inside the column's header cell and bind `v-model` to the column
 * width in pixels. A drag toward the inline end grows the column — right in
 * LTR, left in RTL — and the arrow keys follow the same rule, so one handle
 * serves both directions. The handle is a focusable `role="separator"` with
 * `aria-orientation="vertical"` and the width as its ARIA value; a
 * double-click restores the width the handle was created with. The header
 * cell needs a position of its own (`relative`, or `sticky` for a pinned
 * column) for the handle to sit on its inline-end edge. Import locally;
 * `createRtl()` does not register it globally.
 */
export const ColumnResizer = /*#__PURE__*/ defineComponent({
  name: 'ColumnResizer',
  inheritAttrs: false,
  props: {
    /** Column width in pixels (`v-model`). Omit to let the handle manage it from `120`. */
    modelValue: { type: Number, default: undefined },
    /** Smallest allowed width. Default `48`. */
    min: { type: Number, default: COLUMN_MIN },
    /** Largest allowed width. Default `600`. */
    max: { type: Number, default: COLUMN_MAX },
    /** Arrow-key step in pixels. Default `8`. */
    step: { type: Number, default: COLUMN_STEP },
    /** PageUp/PageDown step in pixels. Default `32`. */
    bigStep: { type: Number, default: COLUMN_BIG_STEP },
    /** Writing direction; defaults to the nearest `<RtlProvider>` / `createRtl()` scope. */
    dir: { type: String as PropType<Direction>, default: undefined },
    /** Accessible name of the handle, usually the column's header text. Default `Resize column`. */
    label: { type: String, default: undefined },
  },
  emits: { 'update:modelValue': (width: number) => Number.isFinite(width) },
  setup(props, { attrs, emit }) {
    const local = ref(props.modelValue ?? 120)
    const widths = computed<number[]>({
      get: () => [props.modelValue ?? local.value],
      set: ([next]) => {
        if (props.modelValue === undefined) local.value = next!
        emit('update:modelValue', next!)
      },
    })
    const { handleProps, dragging } = useTableColumns({
      widths,
      min: () => props.min,
      max: () => props.max,
      step: () => props.step,
      bigStep: () => props.bigStep,
      dir: () => props.dir,
      label: () => props.label ?? 'Resize column',
    })

    return () => {
      const { style: handleStyle, ...rest } = handleProps(0)
      return h('span', {
        ...attrs,
        class: ['rtl-col-resizer', attrs.class],
        'data-dragging': dragging.value === 0 ? '' : undefined,
        ...rest,
        // A label the user passes as an attribute wins over `label` and the default.
        'aria-label': attrs['aria-label'] ?? rest['aria-label'],
        style: [
          // Straddles the header cell's inline-end edge so the hit area covers the border.
          { position: 'absolute', insetBlock: '0', insetInlineEnd: '-5px', inlineSize: '10px', zIndex: 1 },
          handleStyle,
          attrs.style,
        ],
      })
    }
  },
})

export default ColumnResizer
