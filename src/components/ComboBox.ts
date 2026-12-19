import type { PropType, SlotsType } from 'vue'
import { defineComponent, h, ref, toRef } from 'vue'
import type { ComboboxMode } from '../combobox'
import { useCombobox } from '../composables/useCombobox'
import type { Direction } from '../types'

/** Scope of the `#option` slot: one filtered option, ready to render. */
export interface ComboBoxOptionSlotProps {
  /** The original item from `items`. */
  item: unknown
  /** Zero-based index of the item in the source `items` array. */
  index: number
  /** The item's label text, as matched by the filter. */
  label: string
  /** Whether this option is the active (keyboard-highlighted) one. */
  active: boolean
  /** Whether this option is the current `modelValue`. */
  selected: boolean
}

function labelOf(item: unknown): string {
  if (typeof item === 'string') return item
  if (item !== null && typeof item === 'object') {
    const record = item as Record<string, unknown>
    for (const key of ['label', 'name', 'text'] as const) {
      const value = record[key]
      if (typeof value === 'string') return value
    }
  }
  return item == null ? '' : String(item)
}

/**
 * An Arabic-aware autocomplete input with a listbox popup.
 *
 * Bind `v-model` to the selected item; the input text is managed internally
 * and set to the chosen label on commit. `mode` selects contains / prefix /
 * fuzzy matching, `dir` defaults to the nearest direction scope, and the
 * `#option` slot replaces the option content. ArrowLeft and ArrowRight
 * always move the caret — in RTL as in LTR — while ArrowUp / ArrowDown,
 * Home / End, Enter and Escape drive the popup. All layout uses logical
 * properties and option content renders as text, never `v-html`.
 */
export const ComboBox = /*#__PURE__*/ defineComponent({
  name: 'ComboBox',
  props: {
    items: { type: Array as PropType<readonly unknown[]>, required: true },
    modelValue: { type: null, default: null },
    label: { type: String, default: undefined },
    mode: { type: String as PropType<ComboboxMode>, default: 'contains' },
    dir: { type: String as PropType<Direction>, default: undefined },
    placeholder: { type: String, default: undefined },
    locale: { type: String, default: undefined },
  },
  emits: {
    'update:modelValue': (_item: unknown) => true,
    'select': (_item: unknown, _index: number) => true,
  },
  slots: Object as SlotsType<{ option: ComboBoxOptionSlotProps }>,
  setup(props, { emit, slots }) {
    const query = ref('')
    const { filtered, open, active, inputProps, listboxProps, optionProps, announcement } = useCombobox<unknown>({
      items: toRef(props, 'items'),
      getLabel: labelOf,
      value: () => props.modelValue,
      query,
      mode: () => props.mode,
      dir: () => props.dir,
      label: () => props.label,
      locale: () => props.locale,
      onSelect: (item, index) => {
        query.value = labelOf(item)
        emit('update:modelValue', item)
        emit('select', item, index)
      },
    })

    return () => h('div', {
      class: 'rtl-combobox',
      dir: inputProps.value.dir,
      style: { position: 'relative' },
    }, [
      h('input', {
        ...inputProps.value,
        'placeholder': props.placeholder,
      }),
      open.value && h('div', {
        ...listboxProps.value,
        class: 'rtl-combobox-listbox',
        style: {
          position: 'absolute',
          insetBlockStart: '100%',
          insetInlineStart: 0,
          minInlineSize: '100%',
          maxBlockSize: '16em',
          overflowY: 'auto',
          zIndex: 10,
        },
      }, filtered.value.map((entry, index) => h('div', {
        key: entry.index,
        ...optionProps(index),
        'class': 'rtl-combobox-option',
        'data-active': index === active.value ? 'true' : undefined,
        'style': { paddingBlock: '0.25em', paddingInline: '0.5em', cursor: 'pointer' },
      }, slots.option?.({
        item: entry.item,
        index: entry.index,
        label: labelOf(entry.item),
        active: index === active.value,
        selected: entry.item === props.modelValue,
      }) ?? labelOf(entry.item)))),
      h('span', {
        role: 'status',
        'aria-live': 'polite',
        style: {
          position: 'absolute',
          inlineSize: '1px',
          blockSize: '1px',
          overflow: 'hidden',
          clipPath: 'inset(50%)',
          whiteSpace: 'nowrap',
        },
      }, announcement.value),
    ])
  },
})