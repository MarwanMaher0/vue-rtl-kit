import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, onMounted, onUnmounted, ref, toValue } from 'vue'
import type { NextPrayer, PrayerOptions, PrayerTimes } from '../prayer'
import { civilDay, findNextEvent, prayerTimesForDay } from '../prayer'

export interface UsePrayerTimesReturn {
  /** The schedule for today's civil date in the requested time zone. */
  times: ComputedRef<PrayerTimes>
  /** Next prayer and whole minutes until it begins, rounded up. */
  next: ComputedRef<NextPrayer | null>
  /** Seconds until the next prayer, rounded up; null when there is no event. */
  countdown: ComputedRef<number | null>
}

/** A live prayer schedule. Call during setup; the clock only runs while mounted. */
export function usePrayerTimes(options: MaybeRefOrGetter<PrayerOptions>): UsePrayerTimesReturn {
  const settings = computed(() => toValue(options))
  const now = ref(Date.now())
  const minute = ref(Math.floor(now.value / 60_000))
  const day = computed(() => civilDay(new Date(minute.value * 60_000), settings.value.timeZone))
  const times = computed(() => prayerTimesForDay(day.value, settings.value))

  // The next event (including no event) stays valid until it starts, the clock
  // moves before the search instant, or the underlying day's schedule changes.
  let schedule: PrayerTimes | undefined
  let since = 0
  let event: ReturnType<typeof findNextEvent> = null
  const upcoming = computed(() => {
    const t = now.value
    if (schedule !== times.value || t < since || (event && t >= event.time)) {
      event = findNextEvent(t, times.value)
      schedule = times.value
      since = t
    }
    return event
  })
  const countdown = computed(() => upcoming.value && Math.ceil((upcoming.value.time - now.value) / 1000))
  const next = computed(() => upcoming.value && ({
    name: upcoming.value.name,
    remainingMinutes: Math.ceil(countdown.value! / 60),
  }))

  let timer: ReturnType<typeof setInterval>
  onMounted(() => {
    const tick = () => {
      const t = Date.now()
      minute.value = Math.floor(t / 60_000)
      now.value = t
    }
    tick()
    timer = setInterval(tick, 1000)
  })
  onUnmounted(() => clearInterval(timer))
  return { times, next, countdown }
}
