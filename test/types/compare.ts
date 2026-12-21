import type { ComputedRef, CSSProperties } from 'vue'
import { h, ref } from 'vue'
import {
  compareAria,
  compareClip,
  compareKeyboard,
  comparePosition,
  ImageCompare,
  useImageCompare,
} from 'vue-rtl-kit'
import type {
  CompareAria,
  CompareAriaOptions,
  CompareClip,
  CompareClipStyles,
  CompareHandleProps,
  CompareKeyboardOptions,
  ComparePositionOptions,
  CompareRect,
  Direction,
  UseImageCompareOptions,
  UseImageCompareReturn,
} from 'vue-rtl-kit'

const rect: CompareRect = { left: 0, width: 400 }
const posOpts: ComparePositionOptions = { clientX: 100, rect, dir: 'rtl' }
export const pos: number = comparePosition(posOpts)
export const clip: CompareClip = compareClip(pos, 'rtl')
export const beforeClip: string = clip.before
export const afterClip: string = clip.after

const keyOpts: CompareKeyboardOptions = { position: pos, dir: 'ltr', step: 5, bigStep: 20 }
export const nextPos: number | null = compareKeyboard('ArrowRight', keyOpts)

const ariaOpts: CompareAriaOptions = { label: 'Compare', locale: 'ar' }
export const aria: CompareAria = compareAria(pos, ariaOpts)
export const role: 'slider' = aria.role
export const valMin: 0 = aria['aria-valuemin']
export const valMax: 100 = aria['aria-valuemax']
export const valNow: number = aria['aria-valuenow']
export const valText: string = aria['aria-valuetext']

const position = ref(50)
const dir = ref<Direction>('rtl')
const container = ref<HTMLElement | null>(null)
const options: UseImageCompareOptions = { position, dir, step: 5, container }
export const state: UseImageCompareReturn = useImageCompare(options)
export const handleStyle: ComputedRef<CSSProperties> = state.handleStyle
export const clipStyles: ComputedRef<CompareClipStyles> = state.clipStyles
export const handleProps: ComputedRef<CompareHandleProps> = state.handleProps

export const custom = h('div', { ref: container }, [
  h('div', { style: clipStyles.value.before }),
  h('div', { style: clipStyles.value.after }),
  h('div', { style: handleStyle.value, ...handleProps.value }),
])

export const component = h(ImageCompare, {
  modelValue: 50,
  dir: 'rtl',
  step: 5,
  'onUpdate:modelValue': (value: number) => {
    position.value = value
  },
}, {
  before: () => h('img', { src: 'before.jpg' }),
  after: () => h('img', { src: 'after.jpg' }),
})

// @ts-expect-error Only 'ltr' | 'rtl' are accepted for dir.
compareClip(50, 'auto')
// @ts-expect-error rect requires left and width.
comparePosition({ clientX: 50, rect: { left: 0 }, dir: 'ltr' })
// @ts-expect-error position must be a Ref<number>.
useImageCompare({ position: 50 })
// @ts-expect-error dir prop must be a Direction.
h(ImageCompare, { dir: 'auto' })
