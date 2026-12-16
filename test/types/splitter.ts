import type { ComputedRef, Ref } from 'vue'
import { h, ref } from 'vue'
import { SplitPane, separatorAria, snapSize, splitKeyboard, splitSize, useSplitter } from 'vue-rtl-kit'
import type {
  SeparatorAria,
  SeparatorAriaOptions,
  SplitKeyboardOptions,
  SplitOrientation,
  SplitSeparatorProps,
  SplitSizeOptions,
  UseSplitOptions,
  UseSplitterReturn,
} from 'vue-rtl-kit'

export const orientation: SplitOrientation = 'horizontal'
export const sizeOptions: SplitSizeOptions = { size: 200, delta: -30, dir: 'rtl', orientation, min: 100, max: 500 }
export const grown: number = splitSize(sizeOptions)
export const keyboardOptions: SplitKeyboardOptions = { size: 200, step: 8, bigStep: 32, dir: 'rtl', collapsedSize: 0 }
export const moved: number | null = splitKeyboard('ArrowLeft', keyboardOptions)
export const snapped: number = snapSize(297, [300, 400], 8)
export const ariaOptions: SeparatorAriaOptions = { min: 100, max: 500, orientation: 'vertical', label: 'Sidebar' }
export const aria: SeparatorAria = separatorAria(240, ariaOptions)
export const role: 'separator' = aria.role
export const now: number | undefined = aria['aria-valuenow']

const size = ref(240)
export const options: UseSplitOptions = {
  size,
  min: ref(100),
  max: () => 500,
  dir: () => 'rtl',
  orientation: () => 'vertical',
  snap: () => [200, 300],
  snapThreshold: 12,
  label: 'الشريط الجانبي',
  onCommit: (next: number) => { size.value = next },
}
export const splitter: UseSplitterReturn = useSplitter(options)
export const props: ComputedRef<SplitSeparatorProps> = splitter.separatorProps
export const dragging: Readonly<Ref<boolean>> = splitter.dragging
export const tabindex: 0 = props.value.tabindex
export const pointerdown: (event: PointerEvent) => void = props.value.onPointerdown
export const keydown: (event: KeyboardEvent) => void = props.value.onKeydown
export const dblclick: (event: MouseEvent) => void = props.value.onDblclick
export const cursor: 'col-resize' | 'row-resize' = props.value.style.cursor

export const pane = h(SplitPane, {
  size: size.value,
  min: 100,
  max: 500,
  orientation: 'horizontal',
  dir: 'rtl',
  label: 'Sidebar',
  'onUpdate:size': (next: number) => { size.value = next },
}, {
  start: () => h('nav', 'Start'),
  end: () => h('main', 'End'),
})

export function slots(split: InstanceType<typeof SplitPane>): void {
  split.$slots.start?.({})
  split.$slots.end?.({})
}

// @ts-expect-error The size is required.
splitSize({ delta: 10 })
// @ts-expect-error Only the two writing directions are supported.
splitSize({ size: 200, delta: 10, dir: 'auto' })
// @ts-expect-error Only the two layout axes are supported.
splitKeyboard('ArrowLeft', { size: 200, orientation: 'diagonal' })
// @ts-expect-error The separator takes a size, not an options bag alone.
separatorAria({ min: 0, max: 100 })
// @ts-expect-error useSplitter needs a writable size ref.
useSplitter({ size: 240 })
// @ts-expect-error Snap points are numbers, not strings.
useSplitter({ size, snap: ['300'] })
