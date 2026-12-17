import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, hasInjectionContext, inject, toValue } from 'vue'
import { formatTicks, mirrorScale, niceTicks } from '../chartaxis'
import { directionScopeKey } from '../keys'
import type { Direction } from '../types'

export interface UseChartAxisOptions {
  domain: MaybeRefOrGetter<readonly [number, number]>
  width: MaybeRefOrGetter<number>
  dir?: MaybeRefOrGetter<Direction | undefined>
  locale?: MaybeRefOrGetter<string | undefined>
}

export interface UseChartAxisReturn {
  ticks: ComputedRef<number[]>
  labels: ComputedRef<string[]>
  scale: (value: number) => number
  invert: (pixel: number) => number
}

/** Reactive horizontal scale over the outer ticks, with no DOM or lifecycle hooks. */
export function useChartAxis(options: UseChartAxisOptions): UseChartAxisReturn {
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const domain = computed(() => niceTicks(...toValue(options.domain)))
  const ticks = computed(() => domain.value.ticks)
  const labels = computed(() => formatTicks(ticks.value, {
    locale: toValue(options.locale) ?? context?.locale.value,
  }))
  const range = computed(() => mirrorScale([0, toValue(options.width)], {
    // The nearest provider, including the app-level createDirectionState,
    // wins over document direction even when rendering on the server.
    dir: toValue(options.dir) ?? context?.dir.value ?? 'ltr',
  }))

  return {
    ticks,
    labels,
    scale(value) {
      const { min, max } = domain.value
      const [start, end] = range.value
      // Halve before subtracting when the two finite endpoints span more
      // than Number.MAX_VALUE. Use the same endpoints for interpolation below.
      const span = max - min
      const ratio = Number.isFinite(span)
        ? (value - min) / span
        : (value / 2 - min / 2) / (max / 2 - min / 2)
      return start + ratio * (end - start)
    },
    invert(pixel) {
      const { min, max } = domain.value
      const [start, end] = range.value
      if (start === end || pixel === start) return min
      if (pixel === end) return max
      const ratio = (pixel - start) / (end - start)
      return Number.isFinite(max - min)
        ? min + ratio * (max - min)
        : (1 - ratio) * min + ratio * max
    },
  }
}
