import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentScope, hasInjectionContext, inject, onScopeDispose, ref, toValue, watch } from 'vue'
import { directionScopeKey } from '../keys'
import type { RatingAria, StarFill } from '../rating'
import { clampRating, ratingAria, ratingFromPointer, ratingKeyboard, ratingMax, starFill, starFillStyle } from '../rating'
import type { Direction } from '../types'

export interface UseRatingOptions {
  /** Writable model, updated on click or a handled key, never on hover. */
  value: Ref<number>
  max?: MaybeRefOrGetter<number>
  step?: MaybeRefOrGetter<number>
  readonly?: MaybeRefOrGetter<boolean>
  dir?: MaybeRefOrGetter<Direction | undefined>
  label?: MaybeRefOrGetter<string | undefined>
  onChange?: (value: number) => void
}

export interface RatingRootProps extends RatingAria {
  dir: Direction
  tabindex: 0 | undefined
  onKeydown: (event: KeyboardEvent) => void
  onPointermove: (event: PointerEvent) => void
  onPointerleave: () => void
  onClick: (event: MouseEvent) => void
}

export interface RatingStarProps {
  'aria-hidden': 'true'
  'data-fill': StarFill
  style: ReturnType<typeof starFillStyle>
}

export interface UseRatingReturn {
  hover: Ref<number | null>
  preview: ComputedRef<number>
  /** Bind to the element spanning all stars. */
  rootProps: ComputedRef<RatingRootProps>
  /** Bind to the foreground layer of a zero-based star. */
  starProps: (index: number) => RatingStarProps
}

/** A single slider with Vue-managed listeners. No document or window listeners. */
export function useRating(options: UseRatingOptions): UseRatingReturn {
  const scope = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const scale = computed(() => ({
    dir: toValue(options.dir) ?? scope?.dir.value ?? 'ltr',
    max: ratingMax(toValue(options.max)),
    step: toValue(options.step) ?? 1,
  }))
  const readonly = computed(() => toValue(options.readonly) ?? false)
  const hover = ref<number | null>(null)
  const current = computed(() => clampRating(options.value.value, scale.value.max))
  const preview = computed(() => hover.value ?? current.value)

  function clearHover(): void {
    hover.value = null
  }
  watch([scale, readonly], clearHover, { flush: 'sync' })

  // A caller may retain the bindings (or the detached element) after unmount.
  let disposed = false
  if (getCurrentScope()) onScopeDispose(() => {
    disposed = true
    clearHover()
  })

  function commit(next: number): void {
    clearHover()
    if (next === options.value.value) return
    options.value.value = next
    options.onChange?.(next)
  }

  function onKeydown(event: KeyboardEvent): void {
    if (disposed || readonly.value || event.defaultPrevented || event.isComposing
      || event.altKey || event.ctrlKey || event.metaKey) return
    const next = ratingKeyboard(event.key, { ...scale.value, value: current.value })
    if (next === null) return
    event.preventDefault()
    commit(next)
  }

  function fromEvent(event: MouseEvent): number {
    // The target may be a nested icon. Always measure the entire track.
    const track = event.currentTarget as Element
    return ratingFromPointer(event.clientX, track.getBoundingClientRect(), scale.value)
  }

  function onPointermove(event: PointerEvent): void {
    if (!disposed && !readonly.value) hover.value = fromEvent(event)
  }

  function onClick(event: MouseEvent): void {
    if (!disposed && !readonly.value) commit(fromEvent(event))
  }

  const rootProps = computed<RatingRootProps>(() => ({
    ...ratingAria({
      value: current.value,
      max: scale.value.max,
      label: toValue(options.label),
      locale: scope?.locale.value,
      readonly: readonly.value,
    }),
    dir: scale.value.dir,
    tabindex: readonly.value ? undefined : 0,
    onKeydown,
    onPointermove,
    onPointerleave: clearHover,
    onClick,
  }))

  function starProps(index: number): RatingStarProps {
    return {
      'aria-hidden': 'true',
      'data-fill': starFill(index, preview.value),
      style: starFillStyle(index, preview.value, scale.value.dir),
    }
  }

  return { hover, preview, rootProps, starProps }
}
