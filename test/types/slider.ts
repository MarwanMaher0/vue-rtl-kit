import type { ComputedRef, Ref } from 'vue'
import { h, ref } from 'vue'
import type {
  FormatSliderValueOptions,
  PointerToRatioOptions,
  SliderKeyOptions,
  SliderOptions,
  SliderPointer,
  SliderRect,
  SliderStyle,
  SliderThumbProps,
  SliderTrackProps,
  UseRangeSliderOptions,
  UseRangeSliderReturn,
} from 'vue-rtl-kit'
import { formatSliderValue, pointerToRatio, ratioToValue, sliderKey, useRangeSlider, valueToRatio } from 'vue-rtl-kit'

const bounds: SliderOptions = { min: -5, max: 5, step: 0.1 }
const keys: SliderKeyOptions = { ...bounds, dir: 'rtl', largeStep: 0.5 }
const pointer: PointerToRatioOptions = { dir: 'rtl', orientation: 'horizontal' }
const format: FormatSliderValueOptions = { locale: 'ar', minimumFractionDigits: 1 }
export const ratio: number = valueToRatio(1, bounds)
export const value: number = ratioToValue(ratio, bounds)
export const next: number | null = sliderKey('ArrowLeft', value, keys)
export const label: string = formatSliderValue(value, format)
const point: SliderPointer = { clientX: 0, clientY: 2 }
const rect: SliderRect = { left: 0, top: 0, width: 10, height: 10 }
export const position: number = pointerToRatio(point, rect, pointer)
export const fromDom = (event: PointerEvent, track: Element): number => pointerToRatio(event, track.getBoundingClientRect(), pointer)

const model = ref(1)
const options: UseRangeSliderOptions<number> = { modelValue: model, ...bounds, dir: () => 'rtl' }
export const slider: UseRangeSliderReturn = useRangeSlider(options)
export const trackRef: Ref<HTMLElement | null> = slider.trackRef
export const trackProps: ComputedRef<SliderTrackProps> = slider.trackProps
export const thumbs: ComputedRef<SliderThumbProps[]> = slider.thumbs
export const fill: ComputedRef<SliderStyle> = slider.fillStyle
export const thumb = h('div', { ...thumbs.value[0], style: slider.thumbStyle(0) })

const range = ref<[number, number]>([-1, 1])
useRangeSlider({ ...bounds, modelValue: range, onUpdate: next => { range.value = next } })
useRangeSlider({ ...bounds, modelValue: model, onUpdate: next => { model.value = next } })
useRangeSlider({ ...bounds, modelValue: () => range.value, onUpdate: next => { range.value = next } })
useRangeSlider({ ...bounds, modelValue: () => [1, 2] as const, onUpdate: next => { range.value = next } })
useRangeSlider({ ...bounds, modelValue: () => model.value, onUpdate: next => { model.value = next } })
// @ts-expect-error Orientation follows the ARIA vocabulary.
useRangeSlider({ ...bounds, modelValue: model, orientation: 'inline' })
// @ts-expect-error A range has exactly two values.
useRangeSlider({ ...bounds, modelValue: () => [1, 2, 3] as const })
// @ts-expect-error A controlled scalar model cannot emit a pair.
useRangeSlider({ ...bounds, modelValue: model, onUpdate: (_next: [number, number]) => {} })
// @ts-expect-error A controlled tuple model cannot emit a scalar.
useRangeSlider({ ...bounds, modelValue: range, onUpdate: (_next: number) => {} })
