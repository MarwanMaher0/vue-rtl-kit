/** Sea-level solar prayer times and great-circle Qibla calculations. */
export interface Coordinates {
  /** Degrees north (negative south). */
  latitude: number
  /** Degrees east (negative west). */
  longitude: number
}

export type PrayerMethod = 'ummAlQura' | 'egyptian' | 'mwl' | 'isna' | 'karachi'
export type AsrRule = 'standard' | 'hanafi'
export type HighLatitudeRule = 'none' | 'middleOfTheNight' | 'oneSeventh' | 'angleBased'
export interface PrayerOptions extends Coordinates {
  /** IANA zone in which to select the Gregorian calendar date. */
  timeZone: string
  method?: PrayerMethod
  asr?: AsrRule
  highLatitude?: HighLatitudeRule
  /** Use the 120-minute Ramadan interval for Umm al-Qura Isha (otherwise 90). */
  ramadan?: boolean
  /** Minutes to add to solar noon, e.g. 1 for a safety margin. Default: 0. */
  dhuhrOffsetMinutes?: number
}

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export type PrayerTimes = Record<PrayerName | 'sunrise', Date>
export interface NextPrayer {
  name: PrayerName
  remainingMinutes: number
}

const RAD = Math.PI / 180
const MINUTE = 60_000
const DAY = 1440 * MINUTE
const horizon = -0.833 * RAD // refraction + apparent solar radius at sea level
const methods: Record<PrayerMethod, readonly [number, number]> = {
  ummAlQura: [18.5, 0], egyptian: [19.5, 17.5], mwl: [18, 17], isna: [15, 15], karachi: [18, 18],
}
const names: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
const { abs, sin, cos, tan, atan, acos, atan2 } = Math

function checkCoordinates({ latitude, longitude }: Coordinates) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || abs(latitude) > 90 || abs(longitude) > 180) {
    throw new RangeError('Invalid coordinates')
  }
}

// Cache only the last formatter (bounded even in a long-lived SSR process).
let formatter: Intl.DateTimeFormat | undefined
let zone: string
/** @internal UTC date label, not the instant of local midnight. */
export function civilDay(date: Date, timeZone: string): number {
  if (!formatter || zone !== timeZone) {
    formatter = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' })
    zone = timeZone
  }
  const fields = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, +value]))
  return Date.UTC(fields.year!, fields.month! - 1, fields.day!)
}

// US Naval Observatory, "Computing Approximate Solar Coordinates": days from
// J2000.0, mean anomaly/longitude, ecliptic longitude, obliquity and RA.
// https://aa.usno.navy.mil/faq/sun_approx
function solarPosition(time: number) {
  const d = time / DAY - 10957.5
  const g = (357.529 + 0.98560028 * d) * RAD
  const q = (280.459 + 0.98564736 * d) * RAD
  const l = q + (1.915 * sin(g) + 0.020 * sin(2 * g)) * RAD
  const e = (23.439 - 0.00000036 * d) * RAD
  const ra = atan2(cos(e) * sin(l), cos(l))
  return {
    declination: Math.asin(sin(e) * sin(l)),
    // Wrap mean longitude minus right ascension before converting to minutes.
    equation: 4 * atan2(sin(q - ra), cos(q - ra)) / RAD,
  }
}

// Private provenance lets nextPrayer use the actual neighboring solar days
// rather than shift today's rounded clock reading by 24 hours. Nothing extra
// appears in Object.keys, JSON, or the public timetable type.
const adjacent = Symbol('adjacent day')
type Schedule = PrayerTimes & { [adjacent]?: (step: number) => PrayerTimes }

/** @internal Calculate for a Gregorian day label as returned by civilDay. */
export function prayerTimesForDay(day: number, options: PrayerOptions): PrayerTimes {
  checkCoordinates(options)
  const { latitude, longitude, timeZone, method = 'mwl', asr = 'standard', highLatitude = 'none', dhuhrOffsetMinutes = 0 } = options
  if (!Number.isFinite(dhuhrOffsetMinutes) || dhuhrOffsetMinutes < 0) throw new RangeError('Invalid Dhuhr offset')
  if (!Object.hasOwn(methods, method) || !['standard', 'hanafi'].includes(asr)
    || !['none', 'middleOfTheNight', 'oneSeventh', 'angleBased'].includes(highLatitude)) {
    throw new RangeError('Unknown prayer calculation rule')
  }
  const [fajrAngle, ishaAngle] = methods[method]
  const shadow = asr === 'hanafi' ? 2 : 1
  const phi = latitude * RAD
  // Align the mean transit with the *civil* day (notably west of Greenwich
  // in UTC+14). All subsequent arithmetic is in UTC, never local clock hours.
  let transit = day + (720 - 4 * longitude) * MINUTE
  transit += day - civilDay(new Date(transit), timeZone)

  function event(base: number, sign: number, altitude: number, asr = false) {
    let time = base
    // Re-evaluate declination and equation of time at the estimated event.
    for (let i = 0; i < 2; i++) {
      const { declination, equation } = solarPosition(time)
      const zenith = abs(phi - declination)
      const h = asr ? (zenith >= Math.PI / 2 ? NaN : atan(1 / (shadow + tan(zenith)))) : altitude
      const angle = sign ? acos((sin(h) - sin(phi) * sin(declination)) / (cos(phi) * cos(declination))) : 0
      time = base + (sign * 4 * angle / RAD - equation) * MINUTE
    }
    return time
  }
  const sunrise = event(transit, -1, horizon)
  const maghrib = event(transit, 1, horizon)
  function twilight(sign: number, angle: number, anchor: number) {
    const raw = event(transit, sign, -angle * RAD)
    if (highLatitude === 'none') return raw
    const other = event(transit + sign * DAY, -sign, horizon)
    const fraction = highLatitude === 'oneSeventh' ? 1 / 7 : highLatitude === 'angleBased' ? angle / 60 : 0.5
    const limit = anchor + (other - anchor) * fraction
    return Number.isFinite(limit) && (!Number.isFinite(raw) || sign * (raw - limit) > 0) ? limit : raw
  }
  const times: PrayerTimes = {
    fajr: new Date(twilight(-1, fajrAngle, sunrise)),
    sunrise: new Date(sunrise),
    dhuhr: new Date(event(transit, 0, 0) + dhuhrOffsetMinutes * MINUTE),
    asr: new Date(event(transit, 1, 0, true)),
    maghrib: new Date(maghrib),
    isha: new Date(ishaAngle ? twilight(1, ishaAngle, maghrib) : maghrib + (options.ramadan ? 120 : 90) * MINUTE),
  }
  const snapshot = { ...options }
  return Object.defineProperty(times, adjacent, { value: (step: number) => prayerTimesForDay(day + step * DAY, snapshot) })
}

/** Times for the day containing `date` in the given zone. A solar event that
 * does not occur and cannot be adjusted is represented by an invalid Date. */
export function computePrayerTimes(date: Date, options: PrayerOptions): PrayerTimes {
  return prayerTimesForDay(civilDay(date, options.timeZone), options)
}

/** @internal Find an actual instant, including prayers that cross local midnight. */
export function findNextEvent(now: number, times: Schedule): { name: PrayerName; time: number } | null {
  let next: { name: PrayerName; time: number } | null = null
  function consider(schedule: PrayerTimes) {
    for (const name of names) {
      const time = +schedule[name]
      if (time > now && (!next || time < next.time)) next = { name, time }
    }
  }
  consider(times)
  const neighbor = times[adjacent]
  if (neighbor) {
    // Yesterday's Isha can be after midnight; tomorrow's Fajr can be before it.
    consider(neighbor(-1))
    consider(neighbor(1))
  }
  return next
}

/** Next obligatory prayer strictly after `now`; sunrise is not a prayer.
 * Pass the original computed timetable to include the adjacent days. */
export function nextPrayer(now: Date, times: PrayerTimes): NextPrayer | null {
  const next = findNextEvent(+now, times)
  return next && { name: next.name, remainingMinutes: Math.ceil((next.time - +now) / MINUTE) }
}

const kaabaLat = 21.4225 * RAD
const kaabaLon = 39.8262
/** Initial great-circle bearing to the Kaaba, clockwise from true north. */
export function qiblaBearing(location: Coordinates): number {
  checkCoordinates(location)
  const phi = location.latitude * RAD
  const delta = (kaabaLon - location.longitude) * RAD
  return (atan2(sin(delta) * cos(kaabaLat), cos(phi) * sin(kaabaLat) - sin(phi) * cos(kaabaLat) * cos(delta)) / RAD + 360) % 360
}

/** Shortest surface distance on a sphere of mean radius 6371.0088 km. */
export function qiblaDistanceKm(location: Coordinates): number {
  checkCoordinates(location)
  const phi = location.latitude * RAD
  const a = sin((kaabaLat - phi) / 2) ** 2
    + cos(phi) * cos(kaabaLat) * sin((kaabaLon - location.longitude) * RAD / 2) ** 2
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(a)))
}
