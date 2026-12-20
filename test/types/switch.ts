import { h, ref } from 'vue'
import type { ComputedRef, CSSProperties } from 'vue'
import {
  switchAria,
  switchDragEnd,
  switchKeyboard,
  switchThumbOffset,
  SWITCH_TRAVEL,
  ToggleSwitch,
  useSwitch,
} from 'vue-rtl-kit'
import type {
  Direction,
  SwitchAria,
  SwitchAriaOptions,
  SwitchDragEndOptions,
  SwitchKeyboardOptions,
  SwitchOffsetOptions,
  SwitchRootProps,
  ToggleSwitchProps,
  UseSwitchOptions,
  UseSwitchReturn,
} from 'vue-rtl-kit'

export const travel: number = SWITCH_TRAVEL
const offsetOptions: SwitchOffsetOptions = { travel: 24 }
export const offset: number = switchThumbOffset(true, 'rtl', offsetOptions)
export const rest: number = switchThumbOffset(false, 'ltr')
const dragOptions: SwitchDragEndOptions = { startX: 100, currentX: 80, dir: 'rtl', travel: 20, checked: false }
export const dropped: boolean = switchDragEnd(dragOptions)
const keyOptions: SwitchKeyboardOptions = { checked: false, dir: 'ltr' }
export const keyed: boolean | null = switchKeyboard('ArrowRight', keyOptions)
const ariaOptions: SwitchAriaOptions = { label: 'Dark mode', disabled: true, readOnly: false }
export const aria: SwitchAria = switchAria(true, ariaOptions)
export const checkedAttr: 'true' | 'false' = aria['aria-checked']

const model = ref(false)
const dir = ref<Direction>('rtl')
const options: UseSwitchOptions = {
  modelValue: model,
  dir,
  travel: () => 24,
  disabled: ref(false),
  label: 'الإشعارات',
}
export const sw: UseSwitchReturn = useSwitch(options)
export const checked: ComputedRef<boolean> = sw.checked
export const toggled: boolean = sw.toggle()
export const thumb: CSSProperties = sw.thumbStyle.value
export const transform: string | undefined = sw.thumbStyle.value.transform
export const root: SwitchRootProps = sw.rootProps.value
export const role: 'switch' = sw.rootProps.value.role
sw.onKeydown(new KeyboardEvent('keydown', { key: ' ' }))
sw.onPointerdown(new MouseEvent('pointerdown') as PointerEvent)
sw.onClick(new MouseEvent('click'))
const rootProps: SwitchRootProps = {
  role: 'switch',
  'aria-checked': 'false',
  dir: 'ltr',
  tabindex: 0,
  style: { touchAction: 'pan-y' },
  onKeydown: sw.onKeydown,
  onPointerdown: sw.onPointerdown,
  onClick: sw.onClick,
}
export const custom = h('button', rootProps)
useSwitch({ modelValue: ref(true), dir: 'ltr', travel: 20, disabled: false })

const props: ToggleSwitchProps = {
  modelValue: model.value,
  dir: 'rtl',
  disabled: false,
  label: 'Dark mode',
  travel: 24,
}
export const view = h(ToggleSwitch, {
  ...props,
  'onUpdate:modelValue': (value: boolean) => { model.value = value },
})
export const refs = ref<InstanceType<typeof ToggleSwitch> | null>(null)

// @ts-expect-error The switch model is a writable ref, not a plain boolean.
useSwitch({ modelValue: false })
// @ts-expect-error A direction is resolved to 'ltr' or 'rtl'.
switchThumbOffset(true, 'auto')
// @ts-expect-error Drag end needs a starting pointer position.
switchDragEnd({ currentX: 10, checked: false })
// @ts-expect-error Keyboard handling needs the current checked state.
switchKeyboard(' ', { dir: 'ltr' })
// @ts-expect-error Only the three ARIA options are accepted.
switchAria(true, { readonly: true })
// @ts-expect-error A callback is not a direction.
useSwitch({ modelValue: model, dir: () => 'auto' })
// @ts-expect-error The component emits a boolean model value.
h(ToggleSwitch, { modelValue: 'yes' })
// @ts-expect-error aria-checked is the string form of a boolean, never a number.
export const invalidChecked: 'true' | 'false' = aria['aria-checked'] === 'true' ? 1 : 0
