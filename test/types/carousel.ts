import type { ComputedRef, Ref } from 'vue'
import { h, ref } from 'vue'
import {
  CarouselTrack,
  carouselAria,
  carouselBounds,
  carouselKeyboard,
  carouselNext,
  slidePosition,
  useCarousel,
} from 'vue-rtl-kit'
import type {
  CarouselAria,
  CarouselAutoplayOptions,
  CarouselBounds,
  CarouselKeyEvent,
  CarouselNextResult,
  CarouselRegionProps,
  CarouselSlideProps,
  CarouselStep,
  UseCarouselOptions,
  UseCarouselReturn,
} from 'vue-rtl-kit'

export const namedStep: CarouselStep = 'next'
export const numericStep: CarouselStep = -2
export const bounds: CarouselBounds = carouselBounds({ count: 5, perView: 2 })
export const maxIndex: number = bounds.maxIndex
export const pages: number = bounds.pageCount
export const result: CarouselNextResult = carouselNext({ index: 0, count: 5, perView: 2, loop: true, step: namedStep })
export const index: number = result.index
export const pageCount: number = result.pageCount
export const moved: number | null = carouselKeyboard('ArrowLeft', { index: 0, count: 5, dir: 'rtl' })
export const offset: number = slidePosition(2, { dir: 'rtl', slideSize: 200, gap: 16 })
export const aria: CarouselAria = carouselAria({ index: 0, count: 3, perView: 1, label: 'Featured' })
export const region: CarouselRegionProps = aria.region
export const role: 'group' = region.role
export const roledescription: 'carousel' = region['aria-roledescription']
export const slide: CarouselSlideProps = aria.slide(0, '1 of 3')

const model = ref(0)
export const autoplay: CarouselAutoplayOptions = { interval: 4000, pauseOnHover: true, pauseOnFocus: false }
export const options: UseCarouselOptions = {
  index: model,
  count: () => 5,
  perView: ref(2),
  loop: () => true,
  dir: () => 'rtl',
  slideSize: 100,
  gap: 10,
  label: 'Featured',
  autoplay,
  prefersReducedMotion: false,
}
export const carousel: UseCarouselReturn = useCarousel(options)
export const current: ComputedRef<number> = carousel.index
export const dir: ComputedRef<'rtl' | 'ltr'> = carousel.dir
export const playing: Readonly<Ref<boolean>> = carousel.isPlaying
export const translate: ComputedRef<number> = carousel.offset
export const keydown: (event: CarouselKeyEvent) => void = carousel.rootProps.onKeydown
export const fromEvent: (event: KeyboardEvent) => void = carousel.rootProps.onKeydown
export const regionRole: 'group' = carousel.rootProps.role
export const regionLabel: string | undefined = carousel.rootProps['aria-label']
carousel.next()
carousel.prev()
carousel.goTo(2)
useCarousel({ index: model, count: 3, onIndexChange: (value: number) => { model.value = value } })

export const track = h(CarouselTrack, {
  index: 0,
  perView: 2,
  loop: true,
  dir: 'rtl',
  autoplay: { interval: 3000 },
  'onUpdate:index': (value: number) => { model.value = value },
})

export function slots(component: InstanceType<typeof CarouselTrack>): void {
  component.$slots.default?.({ dir: 'rtl' })
  component.$slots.prev?.({ disabled: true, dir: 'rtl', label: 'Previous slide' })
  component.$slots.next?.({ disabled: false, dir: 'ltr', label: 'Next slide' })
}

// @ts-expect-error A step is a named step or a number of slides.
carouselNext({ index: 0, count: 3, step: 'up' })
// @ts-expect-error The slide count is required.
carouselBounds({ perView: 2 })
// @ts-expect-error The direction is 'rtl' or 'ltr'.
carouselKeyboard('ArrowLeft', { index: 0, count: 3, dir: 'auto' })
// @ts-expect-error The index model is required.
useCarousel({ count: 3 })
// @ts-expect-error isPlaying is read-only: it follows the autoplay timer.
carousel.isPlaying.value = true
// @ts-expect-error The clamped index is read-only: call goTo().
carousel.index.value = 3
// @ts-expect-error The carousel exposes actions, not a writable offset.
carousel.offset.value = 0
