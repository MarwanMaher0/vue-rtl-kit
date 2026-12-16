// Consumer checks against both published declaration entry points.
import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import {
  ISLAMIC_OCCASIONS,
  nextOccasion,
  occasionOn,
  occasionsInYear,
  ramadanInfo,
  useOccasions,
} from 'vue-rtl-kit'
import type {
  HijriCalendar,
  IslamicOccasion,
  NextOccasion,
  NextOccasionOptions,
  OccasionId,
  OccasionKind,
  OccasionNames,
  OccasionOptions,
  OccasionRange,
  RamadanInfo,
  UseOccasionsOptions,
  UseOccasionsReturn,
} from 'vue-rtl-kit'

const table: readonly IslamicOccasion[] = ISLAMIC_OCCASIONS
const row: IslamicOccasion = table[0]!
export const id: OccasionId = row.id
export const kind: OccasionKind = row.kind
export const hijriDate: [number, number, number] = [row.hijriMonth, row.hijriDay, row.days]
export const rowNames: [string, string] = [row.nameAr, row.nameEn]
export const holidays: OccasionId[] = ISLAMIC_OCCASIONS.filter(item => item.kind === 'holiday').map(item => item.id)

// @ts-expect-error The table is read-only.
ISLAMIC_OCCASIONS.push(row)
// @ts-expect-error A row is read-only.
row.days = 2
// @ts-expect-error `kind` is one of the three documented values.
export const badKind: OccasionKind = 'national'

const calendar: HijriCalendar = 'islamic-civil'
const options: OccasionOptions = { calendar, offsetDays: 1, ids: ['ramadan', 'eid-al-fitr'] }
const readonlyIds: OccasionOptions = { ids: ['eid-al-adha'] as const }
const nextOptions: NextOccasionOptions = { ...options, includeToday: false }

const inYear: OccasionRange[] = occasionsInYear(2025, options)
const first: OccasionRange = inYear[0]!
export const start: Date = first.start
export const end: Date = first.end
export const hijriYear: number = first.hijriYear
export const names: OccasionNames = first.names
export const arabic: string = first.names.ar
export const english: string = first.names.en
export const rangeId: OccasionId = first.id
export const defaults: OccasionRange[] = occasionsInYear(2025)
export const withNull: OccasionRange[] = occasionsInYear(2025, null)
export const filtered: OccasionRange[] = occasionsInYear(2025, readonlyIds)

export const onDate: OccasionRange[] = occasionOn(new Date(2025, 2, 30), options)
export const onTimestamp: OccasionRange[] = occasionOn(1_743_325_200_000)
export const onString: OccasionRange[] = occasionOn('2025-03-30T12:00:00')
export const onNothing: OccasionRange[] = occasionOn(null)

const next: NextOccasion | null = nextOccasion(new Date(2025, 2, 20), nextOptions)
export const upcoming: OccasionRange | undefined = next?.occasion
export const daysUntil: number | undefined = next?.daysUntil
export const nextDefault: NextOccasion | null = nextOccasion(undefined)

const info: RamadanInfo | null = ramadanInfo(new Date(2025, 2, 21), options)
export const isRamadan: boolean | undefined = info?.isRamadan
export const ramadanDay: number | null | undefined = info?.day
export const daysLeft: number | null | undefined = info?.daysLeft
export const isLastTen: boolean | undefined = info?.isLastTen
export const isEidWindow: boolean | undefined = info?.isEidWindow

// @ts-expect-error `day` is null outside Ramadan and needs a check before use as a number.
export const unchecked: number = info!.day

// @ts-expect-error Only the three documented Hijri calendars are accepted.
occasionsInYear(2025, { calendar: 'gregory' })
// @ts-expect-error An occasion id is one of the ten documented ids.
occasionsInYear(2025, { ids: ['christmas'] })
// @ts-expect-error offsetDays is a number of days.
occasionOn(new Date(), { offsetDays: '1' })
// @ts-expect-error The year is a number, not a Date.
occasionsInYear(new Date())
// @ts-expect-error includeToday belongs to nextOccasion only.
occasionOn(new Date(), { includeToday: false })
// @ts-expect-error A range has no `kind`; read it from ISLAMIC_OCCASIONS.
export const noKind = first.kind

const date = ref<Date | null>(new Date(2025, 2, 21))
const useOptions: UseOccasionsOptions = { calendar, offsetDays: -1, ids: ['ramadan'], includeToday: true }
const live: UseOccasionsReturn = useOccasions(date, useOptions)
export const today: ComputedRef<OccasionRange[]> = live.today
export const liveNext: ComputedRef<NextOccasion | null> = live.next
export const liveRamadan: ComputedRef<RamadanInfo | null> = live.ramadan
export const fromGetter: UseOccasionsReturn = useOccasions(() => new Date(), () => useOptions)
export const fromRefs: UseOccasionsReturn = useOccasions(ref('2025-03-21'), ref<UseOccasionsOptions | undefined>(undefined))
export const fromClock: UseOccasionsReturn = useOccasions()
export const fromClockWithOptions: UseOccasionsReturn = useOccasions(undefined, { offsetDays: 1 })

// @ts-expect-error The composable takes the same options as nextOccasion.
useOccasions(date, { locale: 'ar' })
// @ts-expect-error The refs are read-only computed values.
live.today.value = []
