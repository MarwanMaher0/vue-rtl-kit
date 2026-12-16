import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentScope, hasInjectionContext, inject, onScopeDispose, ref, toValue, watch, watchEffect } from 'vue'
import type { CarouselAria } from '../carousel'
import { carouselAria, carouselBounds, carouselKeyboard, carouselNext, slidePosition } from '../carousel'
import { isClient } from '../env'
import { directionScopeKey } from '../keys'
import type { Direction } from '../types'

/** Autoplay configuration. */
export interface CarouselAutoplayOptions {
  /** Milliseconds between automatic steps. Default `5000`. */
  interval?: number
  /** Pause while the pointer is over the carousel. Default `true`. */
  pauseOnHover?: boolean
  /** Pause while focus is inside the carousel. Default `true`. */
  pauseOnFocus?: boolean
}

/** The keyboard event shape {@link UseCarouselReturn.rootProps} needs. */
export type CarouselKeyEvent = Pick<KeyboardEvent, 'key' | 'preventDefault'>
  & Partial<Pick<KeyboardEvent, 'defaultPrevented' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing'>>

/** The focus event shape {@link UseCarouselReturn.rootProps} needs. */
export type CarouselFocusEvent = Pick<FocusEvent, 'currentTarget'>
  & Partial<Pick<FocusEvent, 'relatedTarget' | 'target'>>

/** Props to spread on the carousel root element. */
export interface CarouselRootProps {
  onKeydown: (event: CarouselKeyEvent) => void
  onFocusin: (event: CarouselFocusEvent) => void
  onFocusout: (event: CarouselFocusEvent) => void
  onPointerenter: () => void
  onPointerleave: () => void
  /** `group` - the carousel region. */
  readonly role: 'group'
  /** Always `carousel`. */
  readonly 'aria-roledescription': 'carousel'
  /** The caller's wording, or `undefined` when no label was given. */
  readonly 'aria-label': string | undefined
}

/** Options for {@link useCarousel}. */
export interface UseCarouselOptions {
  /** Writable model ref holding the index of the first visible slide. */
  index: Ref<number>
  /** Total number of slides. */
  count: MaybeRefOrGetter<number>
  /** Slides visible at once. Default `1`. */
  perView?: MaybeRefOrGetter<number | undefined>
  /** Wrap around instead of stopping at the ends. Default `false`. */
  loop?: MaybeRefOrGetter<boolean | undefined>
  /** Direction ref or getter. Defaults to the nearest direction scope, then `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Width of one slide in pixels, used by `offset`. Default `0`. */
  slideSize?: MaybeRefOrGetter<number | undefined>
  /** Gap between slides in pixels, used by `offset`. Default `0`. */
  gap?: MaybeRefOrGetter<number | undefined>
  /** Accessible name for the carousel region. */
  label?: MaybeRefOrGetter<string | undefined>
  /** Autoplay configuration, or `true` for the defaults. Omit to disable. */
  autoplay?: MaybeRefOrGetter<CarouselAutoplayOptions | boolean | undefined>
  /**
   * Override the reduced-motion preference. When omitted the
   * `(prefers-reduced-motion: reduce)` media query is read in the browser.
   */
  prefersReducedMotion?: MaybeRefOrGetter<boolean | undefined>
  /** Handle updates instead of writing to `index` (e.g. emit `update:index`). */
  onIndexChange?: (index: number) => void
}

/** Return value of {@link useCarousel}. */
export interface UseCarouselReturn {
  /** Current index, clamped to the reachable range. */
  index: ComputedRef<number>
  /** Resolved direction. */
  dir: ComputedRef<Direction>
  /** `true` when a previous step would move (always `true` while looping). */
  canPrev: ComputedRef<boolean>
  /** `true` when a next step would move (always `true` while looping). */
  canNext: ComputedRef<boolean>
  /** Step one slide toward the inline end. */
  next: () => void
  /** Step one slide toward the inline start. */
  prev: () => void
  /** Jump to an absolute index (clamped to the reachable range). */
  goTo: (index: number) => void
  /** Signed translate offset in pixels: positive in LTR, negative in RTL. */
  offset: ComputedRef<number>
  /** ARIA props for the region and for each slide. */
  aria: ComputedRef<CarouselAria>
  /** Handlers and ARIA attributes for the root element. */
  rootProps: CarouselRootProps
  /** `true` while the autoplay timer is running. */
  isPlaying: Readonly<Ref<boolean>>
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function prefersReducedMotion(): boolean {
  if (!isClient) return false
  try {
    return window.matchMedia?.(REDUCED_MOTION_QUERY).matches === true
  }
  catch {
    return false
  }
}

function resolveAutoplay(
  value: CarouselAutoplayOptions | boolean | undefined,
): Required<CarouselAutoplayOptions> | null {
  if (!value) return null
  const options = value === true ? {} : value
  const interval = Number.isFinite(options.interval) && (options.interval as number) > 0
    ? Math.floor(options.interval as number)
    : 5000
  return {
    interval,
    pauseOnHover: options.pauseOnHover ?? true,
    pauseOnFocus: options.pauseOnFocus ?? true,
  }
}

/**
 * Headless carousel state: step maths, keyboard, ARIA and autoplay.
 *
 * The composable never touches the DOM beyond a single `visibilitychange`
 * listener, so it renders on the server unchanged - with autoplay inert,
 * because no timer is ever created there. In the browser, autoplay also stays
 * off while the user prefers reduced motion, while the pointer is over the
 * carousel, while focus is inside it, and while the tab is hidden. Timers and
 * listeners are released when the enclosing component or scope is disposed.
 *
 * @example
 * const index = ref(0)
 * const { next, prev, offset, rootProps, isPlaying } = useCarousel({
 *   index, count: () => slides.length, perView: 2, loop: true,
 *   autoplay: { interval: 4000 },
 * })
 */
export function useCarousel(options: UseCarouselOptions): UseCarouselReturn {
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const dir = computed<Direction>(() => toValue(options.dir) ?? context?.dir.value ?? 'ltr')
  const count = computed(() => toValue(options.count))
  const perView = computed(() => toValue(options.perView))
  const loop = computed(() => toValue(options.loop) === true)
  const maxIndex = computed(() => carouselBounds({ count: count.value, perView: perView.value }).maxIndex)

  const raw = computed(() => options.index.value)

  function clamp(value: number): number {
    return Number.isFinite(value) ? Math.min(Math.max(Math.trunc(value), 0), maxIndex.value) : 0
  }

  const index = computed(() => clamp(raw.value))

  function write(value: number): void {
    if (options.onIndexChange) options.onIndexChange(value)
    else options.index.value = value
  }

  function goTo(target: number): void {
    const clamped = clamp(target)
    if (clamped === index.value && clamped === raw.value) return
    write(clamped)
  }

  function step(stepValue: 'next' | 'prev'): void {
    goTo(carouselNext({
      index: index.value,
      count: count.value,
      perView: perView.value,
      loop: loop.value,
      step: stepValue,
    }).index)
  }

  const next = (): void => step('next')
  const prev = (): void => step('prev')

  // A shrinking count (or a growing perView) can strand the model outside the
  // reachable range; pull it back in instead of rendering an empty window.
  if (isClient) {
    watch(
      () => [raw.value, maxIndex.value] as const,
      () => {
        if (index.value === raw.value) return
        write(index.value)
      },
      { immediate: true },
    )
  }

  const offset = computed(() => slidePosition(index.value, {
    dir: dir.value,
    slideSize: toValue(options.slideSize),
    gap: toValue(options.gap),
  }))

  const aria = computed<CarouselAria>(() => carouselAria({
    index: index.value,
    count: count.value,
    perView: perView.value,
    label: toValue(options.label),
  }))

  const hovered = ref(false)
  const focused = ref(false)
  const hidden = ref(false)
  const isPlaying = ref(false)

  const autoplay = computed(() => resolveAutoplay(toValue(options.autoplay)))
  const reducedMotion = computed(() => toValue(options.prefersReducedMotion) ?? prefersReducedMotion())

  const canPlay = computed(() => {
    const config = autoplay.value
    if (!config || !isClient || reducedMotion.value) return false
    if (maxIndex.value === 0 || hidden.value) return false
    if (config.pauseOnHover && hovered.value) return false
    if (config.pauseOnFocus && focused.value) return false
    return true
  })

  let stopEffect: (() => void) | undefined

  function syncVisibility(): void {
    hidden.value = typeof document !== 'undefined' && document.visibilityState === 'hidden'
  }

  if (isClient) {
    stopEffect = watchEffect((onCleanup) => {
      if (!canPlay.value) {
        isPlaying.value = false
        return
      }
      isPlaying.value = true
      const timer = setInterval(() => { next() }, autoplay.value?.interval ?? 5000)
      onCleanup(() => {
        clearInterval(timer)
        isPlaying.value = false
      })
    })

    if (typeof document !== 'undefined') {
      syncVisibility()
      document.addEventListener('visibilitychange', syncVisibility)
    }

    if (getCurrentScope()) {
      onScopeDispose(() => {
        stopEffect?.()
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', syncVisibility)
        }
        isPlaying.value = false
      })
    }
  }

  function handleKeydown(event: CarouselKeyEvent): void {
    if (event.defaultPrevented || event.isComposing
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const target = carouselKeyboard(event.key, {
      index: index.value,
      count: count.value,
      perView: perView.value,
      loop: loop.value,
      dir: dir.value,
    })
    if (target === null) return
    event.preventDefault()
    goTo(target)
  }

  function handleFocusin(): void {
    if (autoplay.value?.pauseOnFocus === false) return
    focused.value = true
  }

  function handleFocusout(): void {
    focused.value = false
  }

  const rootProps: CarouselRootProps = {
    onKeydown: handleKeydown,
    onFocusin: handleFocusin,
    onFocusout: handleFocusout,
    onPointerenter: () => {
      if (autoplay.value?.pauseOnHover === false) return
      hovered.value = true
    },
    onPointerleave: () => { hovered.value = false },
    get role() { return aria.value.region.role },
    get 'aria-roledescription'() { return aria.value.region['aria-roledescription'] },
    get 'aria-label'() { return aria.value.region['aria-label'] },
  }

  return {
    index,
    dir,
    canPrev: computed(() => maxIndex.value > 0 && (loop.value || index.value > 0)),
    canNext: computed(() => maxIndex.value > 0 && (loop.value || index.value < maxIndex.value)),
    next,
    prev,
    goTo,
    offset,
    aria,
    rootProps,
    isPlaying,
  }
}
