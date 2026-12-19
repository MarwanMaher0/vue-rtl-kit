import { h, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { ComboBox, comboboxAnnounce, comboboxAria, comboboxFilter, comboboxKeyboard, useCombobox } from 'vue-rtl-kit'
import type {
  ComboboxAria,
  ComboboxAriaOptions,
  ComboboxFilterOptions,
  ComboboxInputProps,
  ComboboxKeyboardResult,
  ComboboxKeyboardState,
  ComboboxListboxProps,
  ComboboxMode,
  ComboboxOption,
  ComboboxOptionProps,
  ComboBoxOptionSlotProps,
  UseComboboxOptions,
  UseComboboxReturn,
} from 'vue-rtl-kit'

interface City {
  label: string
  code: number
}

const cities = ref<City[]>([{ label: 'أَحْمَد آباد', code: 1 }])
const query = ref('')
const mode = ref<ComboboxMode>('contains')
const selected = ref<City | null>(null)

const filterOptions: ComboboxFilterOptions<City> = {
  getLabel: city => city.label,
  mode: 'prefix',
  limit: 10,
}
export const filtered: ComboboxOption<City>[] = comboboxFilter(cities.value, query.value, filterOptions)
export const first: ComboboxOption<string> = comboboxFilter(['أحمد'], 'احمد')[0]!
export const announced: string = comboboxAnnounce(filtered.length, 'ar')

const state: ComboboxKeyboardState = { open: true, active: 0, count: 3, disabled: [1], autoSelect: true, composing: false }
export const keyResult: ComboboxKeyboardResult = comboboxKeyboard('ArrowDown', state)
export const caret: ComboboxKeyboardResult = comboboxKeyboard('ArrowLeft', state)

const ariaOptions: ComboboxAriaOptions = { id: 'city', open: true, active: 0, label: 'المدينة', multiple: false }
export const aria: ComboboxAria = comboboxAria(ariaOptions)
export const optionAttrs = aria.optionProps(0, true, false)

const options: UseComboboxOptions<City> = {
  items: cities,
  getLabel: city => city.label,
  value: selected,
  query,
  mode,
  dir: () => 'rtl',
  label: 'المدينة',
  onSelect: (city, index) => { selected.value = cities.value[index] ?? city },
}
export const combobox: UseComboboxReturn<City> = useCombobox(options)
export const list: ComputedRef<ComboboxOption<City>[]> = combobox.filtered
export const open: Ref<boolean> = combobox.open
export const active: Ref<number | null> = combobox.active
export const input: ComboboxInputProps = combobox.inputProps.value
export const listbox: ComboboxListboxProps = combobox.listboxProps.value
export const option: ComboboxOptionProps = combobox.optionProps(0)
export const announcement: ComputedRef<string> = combobox.announcement
useCombobox<string>({ items: ['أحمد'], query: () => query.value, mode: 'fuzzy' })

export const view = h(ComboBox, {
  items: cities.value,
  modelValue: selected.value,
  label: 'المدينة',
  mode: 'fuzzy',
  dir: 'rtl',
  placeholder: 'ابحث عن مدينة',
  locale: 'ar',
  'onUpdate:modelValue': (value: unknown) => { selected.value = value as City | null },
  'onSelect': (_item: unknown, _index: number) => {},
})
export function slot(view: InstanceType<typeof ComboBox>): void {
  const scope: ComboBoxOptionSlotProps = {
    item: cities.value[0]!,
    index: 0,
    label: 'أَحْمَد آباد',
    active: false,
    selected: true,
  }
  view.$slots.option?.(scope)
}

// @ts-expect-error Only the three documented modes exist.
comboboxFilter(['أحمد'], 'احمد', { mode: 'substring' })
// @ts-expect-error The keyboard state needs a count.
comboboxKeyboard('ArrowDown', { open: true, active: 0 })
// @ts-expect-error The active index is a number or null, never a string.
comboboxAria({ id: 'city', open: true, active: '0' })
// @ts-expect-error Direction must be resolved to ltr or rtl.
useCombobox<string>({ items: ['أحمد'], dir: () => 'auto' })
// @ts-expect-error items is required.
useCombobox<string>({ query })
// @ts-expect-error ComboBox requires items.
h(ComboBox, { label: 'المدينة' })