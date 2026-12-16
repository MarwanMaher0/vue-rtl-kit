import type { ComputedRef, Ref } from 'vue'
import { h, ref } from 'vue'
import {
  formatRatingText, ratingAria, ratingFromPointer, ratingKeyboard, RatingStars, starFill, starFillStyle, useRating,
} from 'vue-rtl-kit'
import type {
  Direction, RatingAria, RatingKeyboardOptions, RatingPointerOptions, RatingRect, RatingRootProps,
  RatingStarProps, RatingStarSlotProps, StarFill, UseRatingOptions, UseRatingReturn,
} from 'vue-rtl-kit'

const rect: RatingRect = { left: 10, width: 100 }
const scale: RatingPointerOptions = { dir: 'rtl', step: 0.5 }
const score: number = ratingFromPointer(90, rect, scale)
const keys: RatingKeyboardOptions = { ...scale, value: score }
export const next: number | null = ratingKeyboard('ArrowLeft', keys)
export const fill: 0 | 0.5 | 1 = starFill(1, score)
export const clip: string = starFillStyle(1, score, 'rtl').clipPath
export const aria: RatingAria = ratingAria({ value: score, readonly: true })
export const text: string = formatRatingText(score, 5, 'ar')

const value = ref(3)
const options: UseRatingOptions = { value, dir: ref<Direction>('ltr'), readonly: () => false, step: 0.5 }
const rating: UseRatingReturn = useRating(options)
export const hover: Ref<number | null> = rating.hover
export const preview: ComputedRef<number> = rating.preview
export const root: RatingRootProps = rating.rootProps.value
export const star: RatingStarProps = rating.starProps(0)
export const component = h(RatingStars, {
  modelValue: value.value, dir: 'rtl', label: 'Score', 'onUpdate:modelValue': (n: number) => { value.value = n },
})
export function slot(instance: InstanceType<typeof RatingStars>, fill: StarFill): void {
  const props: RatingStarSlotProps = { index: 2, fill }
  instance.$slots.star?.(props)
}

// @ts-expect-error A rating needs a writable ref, not a plain number.
useRating({ value: 3 })
// @ts-expect-error A rating has a resolved horizontal direction.
ratingFromPointer(10, rect, { dir: 'auto' })
// @ts-expect-error Only full and half stars are supported.
export const quarter: StarFill = 0.25
