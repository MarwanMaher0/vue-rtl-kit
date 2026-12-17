import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, getCurrentScope, onScopeDispose, ref, toValue } from 'vue'
import { isClient } from '../env'
import type { HijriDateInput } from '../hijri'
import { nextOccasion, occasionOn, ramadanInfo } from '../occasions'
import type { NextOccasion, NextOccasionOptions, OccasionRange, RamadanInfo } from '../occasions'

/** Options for {@link useOccasions}: the calendar, `offsetDays`, `ids` and `includeToday`. */
export type UseOccasionsOptions = NextOccasionOptions

/** Computed refs returned by {@link useOccasions}. */
export interface UseOccasionsReturn {
  /** `occasionOn()` for the current day; `[]` for an empty or invalid date. */
  today: ComputedRef<OccasionRange[]>
  /** `nextOccasion()` for the current day; `null` when there is none. */
  next: ComputedRef<NextOccasion | null>
  /** `ramadanInfo()` for the current day; `null` for an empty or invalid date. */
  ramadan: ComputedRef<RamadanInfo | null>
}

/**
 * Follow the occasions of a day: the ones running today, the next one to
 * start and the state of Ramadan.
 *
 * `date` is a ref or a getter. A getter such as `() => new Date()` is not
 * reactive on its own, so the composable reads it again at every local
 * midnight and the banner changes with the day. Leave `date` out to follow
 * the device clock. A `null`, `undefined` or invalid date gives `[]`, `null`
 * and `null` instead of throwing. `options` may be a value, ref or getter.
 *
 * The midnight timer starts only in a browser and only inside a component's
 * `setup()` or another effect scope, and it is cleared when that scope is
 * disposed. On the server no timer is created; pass the request's date there
 * so the server and the browser agree on the day.
 *
 * @example
 * const { today, next, ramadan } = useOccasions(() => new Date(), { offsetDays: 1 })
 * today.value.map(item => item.names.ar) // ['رمضان'] during Ramadan
 * next.value?.daysUntil // whole days until the next occasion starts
 * ramadan.value?.day // 1 through 30 during Ramadan, otherwise null
 */
export function useOccasions(
  date?: MaybeRefOrGetter<HijriDateInput | null | undefined>,
  options?: MaybeRefOrGetter<UseOccasionsOptions | null | undefined>,
): UseOccasionsReturn {
  const midnights = ref(0)
  const current = computed<HijriDateInput | null | undefined>(() => {
    // Read the counter so that a clock-driven getter runs again after midnight.
    void midnights.value
    return date === undefined ? new Date() : toValue(date)
  })

  if (isClient && getCurrentScope()) {
    let timer: ReturnType<typeof setTimeout>
    const schedule = (): void => {
      const now = new Date()
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      // A timer that fires a moment early finds a short delay here and fires
      // once more at midnight itself.
      timer = setTimeout(() => {
        midnights.value++
        schedule()
      }, nextMidnight.getTime() - now.getTime())
    }
    schedule()
    onScopeDispose(() => clearTimeout(timer))
  }

  return {
    today: computed(() => occasionOn(current.value, toValue(options))),
    next: computed(() => nextOccasion(current.value, toValue(options))),
    ramadan: computed(() => ramadanInfo(current.value, toValue(options))),
  }
}
