import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import { computePrayerTimes, nextPrayer, qiblaBearing, qiblaDistanceKm, usePrayerTimes } from 'vue-rtl-kit'
import type { NextPrayer, PrayerOptions, PrayerTimes, UsePrayerTimesReturn } from 'vue-rtl-kit'

const options = ref<PrayerOptions>({ latitude: 30, longitude: 31, timeZone: 'Africa/Cairo', method: 'egyptian' })
export const times: PrayerTimes = computePrayerTimes(new Date(), options.value)
export const fajr: Date = times.fajr
export const next: NextPrayer | null = nextPrayer(fajr, times)
export const bearing: number = qiblaBearing(options.value)
export const km: number = qiblaDistanceKm(options.value)
const widget: UsePrayerTimesReturn = usePrayerTimes(options)
export const countdown: ComputedRef<number | null> = widget.countdown
export const reactiveNext: ComputedRef<NextPrayer | null> = widget.next
export const schedule: ComputedRef<PrayerTimes> = widget.times
// @ts-expect-error `hanafi` is an Asr rule, not a twilight calculation method
computePrayerTimes(new Date(), { ...options.value, method: 'hanafi' })
