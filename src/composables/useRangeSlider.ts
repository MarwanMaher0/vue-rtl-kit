import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, hasInjectionContext, inject, isReadonly, shallowRef, toValue, watch } from 'vue'
import { directionScopeKey } from '../keys'
import { directionOfLocale } from '../locale'
import type { SliderOrientation } from '../slider'
import { addSliderValues, clampSlider, createSliderAriaFormatter, pointerToRatio, ratioToValue, sliderKey, sliderRatio, snapSliderValue } from '../slider'
import type { Direction } from '../types'

export type RangeSliderValue = number | readonly [low: number, high: number]
type RangeSliderUpdate<T> = T extends number ? number : [low: number, high: number]

export interface UseRangeSliderOptions<T extends RangeSliderValue = RangeSliderValue> {
  modelValue: Ref<T> | (() => T)
  /** Handle updates instead of writing to the model ref. */
  onUpdate?: (value: RangeSliderUpdate<T>) => void
  min: MaybeRefOrGetter<number>
  max: MaybeRefOrGetter<number>
  step?: MaybeRefOrGetter<number | undefined>
  largeStep?: MaybeRefOrGetter<number | undefined>
  /** Minimum separation in value units. Defaults to 0. */
  minGap?: MaybeRefOrGetter<number | undefined>
  orientation?: MaybeRefOrGetter<SliderOrientation | undefined>
  dir?: MaybeRefOrGetter<Direction | undefined>
  locale?: MaybeRefOrGetter<string | undefined>
  disabled?: MaybeRefOrGetter<boolean | undefined>
}

export interface SliderThumbProps {
  role: 'slider'
  tabindex: 0 | -1
  'aria-valuemin': number
  'aria-valuemax': number
  'aria-valuenow': number
  'aria-valuetext': string
  'aria-orientation': SliderOrientation
  'aria-disabled': boolean | undefined
  onKeydown: (event: KeyboardEvent) => void
  onPointerdown: (event: PointerEvent) => void
}

export interface SliderTrackProps {
  dir: Direction
  style: { touchAction: 'none' } | undefined
  onPointerdown: (event: PointerEvent) => void
}

export interface SliderStyle {
  insetInlineStart?: string
  inlineSize?: string
  insetBlockEnd?: string
  blockSize?: string
}

export interface UseRangeSliderReturn {
  trackRef: Ref<HTMLElement | null>
  thumbs: ComputedRef<SliderThumbProps[]>
  trackProps: ComputedRef<SliderTrackProps>
  fillStyle: ComputedRef<SliderStyle>
  thumbStyle: (index: number) => SliderStyle
}

function percent(ratio: number): string {
  return `${+(ratio * 100).toPrecision(15)}%`
}

/** Logical pointer, keyboard and ARIA bindings for a single- or two-thumb slider. */
export function useRangeSlider<T extends RangeSliderValue>(options: UseRangeSliderOptions<T>): UseRangeSliderReturn {
  const context = hasInjectionContext() && inject(directionScopeKey, null)
  const disabled = () => toValue(options.disabled)
  const trackRef = shallowRef<HTMLElement | null>(null)
  const locale = computed(() => toValue(options.locale) || (context && context.locale.value) || 'en')
  const formatter = computed(() => createSliderAriaFormatter(locale.value))
  const config = computed(() => ({
    dir: toValue(options.dir) || (context && context.dir.value) || directionOfLocale(locale.value),
    orientation: toValue(options.orientation) || 'horizontal',
    min: toValue(options.min),
    max: toValue(options.max),
    step: toValue(options.step) ?? 1,
    largeStep: toValue(options.largeStep),
  }))
  const modelValue = options.modelValue
  const values = computed(() => {
    const model = toValue(modelValue)
    const b = config.value
    if (typeof model === 'number') return [[snapSliderValue(model, b), b.min, b.max] as const]
    const a = snapSliderValue(model[0], b)
    const z = snapSliderValue(model[1], b)
    const gap = Math.max(0, toValue(options.minGap) || 0)
    // Round inward on the original step grid, not on a new grid starting at the gap.
    const capLow = (high: number) => snapSliderValue(addSliderValues(high, -gap), b, Math.floor)
    const low = Math.min(a, z, capLow(b.max))
    const highMin = snapSliderValue(addSliderValues(low, gap), b, Math.ceil)
    const high = Math.max(a, z, highMin)
    return [[low, b.min, capLow(high)] as const, [high, highMin, b.max] as const]
  })
  const ratios = computed(() => values.value.map(([value]) => sliderRatio(value, config.value)))

  function update(index: number, value: number): void {
    const thumbs = values.value
    const thumb = thumbs[index]
    if (!thumb) return
    const [current, min, max] = thumb
    const next = clampSlider(value, min, max)
    if (next === current) return
    const [low, high] = thumbs
    const model: RangeSliderValue = !high ? next : index === 0 ? [next, high[0]] : [low![0], next]
    if (options.onUpdate) options.onUpdate(model as RangeSliderUpdate<T>)
    else if (typeof modelValue !== 'function' && !isReadonly(modelValue)) (modelValue as Ref<RangeSliderValue>).value = model
  }

  let stopDrag: (() => void) | undefined
  function onPointerdown(event: PointerEvent, index = -1): void {
    const track = trackRef.value
    if (!track || disabled() || stopDrag || event.defaultPrevented || event.button !== 0) return
    const view = track.ownerDocument.defaultView
    if (!view) return

    const point = (event: PointerEvent) => pointerToRatio(event, track.getBoundingClientRect(), config.value)
    const move = (ratio: number) => update(index, ratioToValue(ratio, config.value))
    const id = event.pointerId
    const events = ['pointermove', 'pointerup', 'pointercancel'] as const
    const drag = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      if (e.type === 'pointermove') move(point(e))
      else end()
    }
    const end = () => {
      stopDrag = undefined
      for (const name of events) view.removeEventListener(name, drag, true)
      if (track.hasPointerCapture?.(id)) track.releasePointerCapture(id)
    }
    stopDrag = end
    for (const name of events) view.addEventListener(name, drag, true)
    // Capture keeps pointer events on the track even when leaving its document.
    // Window listeners also support browsers and synthetic events without capture.
    try { track.setPointerCapture(id) }
    catch { /* A synthetic or inactive pointer cannot be captured. */ }
    if (index < 0) {
      event.preventDefault()
      const ratio = point(event)
      const [low, high = Infinity] = ratios.value
      index = +(ratio > (low! + high) / 2)
      move(ratio)
    }
  }
  // End a drag on track replacement, disabling, or scope disposal, not when
  // the dependencies of an option getter change without changing its result.
  watch([() => trackRef.value, () => !!disabled()], (_state, _previous, onCleanup) => {
    onCleanup(() => { if (stopDrag) stopDrag() })
  }, { flush: 'sync' })

  const thumbs = computed(() => values.value.map(([value, min, max], index): SliderThumbProps => {
    return {
      role: 'slider',
      tabindex: disabled() ? -1 : 0,
      'aria-valuemin': min,
      'aria-valuemax': max,
      'aria-valuenow': value,
      'aria-valuetext': formatter.value.format(value),
      'aria-orientation': config.value.orientation,
      'aria-disabled': disabled(),
      onKeydown: (event) => {
        if (disabled() || event.defaultPrevented || event.isComposing
          || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
        const thumb = values.value[index]
        if (!thumb) return
        const next = sliderKey(event.key, thumb[0], config.value)
        if (next === null) return
        event.preventDefault()
        update(index, next)
      },
      onPointerdown: event => onPointerdown(event, index),
    }
  }))
  const trackProps = computed<SliderTrackProps>(() => ({
    dir: config.value.dir,
    style: disabled() ? undefined : { touchAction: 'none' },
    onPointerdown,
  }))

  function style(start: number, size?: number): SliderStyle {
    const vertical = config.value.orientation === 'vertical'
    const result: SliderStyle = { [vertical ? 'insetBlockEnd' : 'insetInlineStart']: percent(start) }
    if (size !== undefined) result[vertical ? 'blockSize' : 'inlineSize'] = percent(size)
    return result
  }
  const fillStyle = computed(() => {
    const [first = 0, second] = ratios.value
    return second === undefined ? style(0, first) : style(first, second - first)
  })
  const thumbStyle = (index: number) => style(ratios.value[index] || 0)

  return { trackRef, thumbs, trackProps, fillStyle, thumbStyle }
}
