import { describe, expect, it } from 'vitest'
import { computePrayerTimes, qiblaBearing, qiblaDistanceKm } from '../src'
import { prayerReference } from './fixtures/prayer-reference'

const methods = { 1: 'karachi', 2: 'isna', 3: 'mwl', 4: 'ummAlQura', 5: 'egyptian' } as const
const events = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const

describe.each(prayerReference)('$city reference values', (city) => {
  const { latitude, longitude, timeZone } = city
  for (const [date, offset, times] of city.days) {
    it(`matches all six AlAdhan instants within two minutes on ${date}`, () => {
      // Choose the local day near its edge: for example, Makkah at 01:00 is
      // still yesterday in UTC, and New York at 23:30 is already tomorrow.
      const clock = offset.startsWith('-') ? '23:30' : '01:00'
      const actual = computePrayerTimes(new Date(`${date}T${clock}:00${offset}`), {
        latitude, longitude, timeZone,
        method: methods[city.methodId],
        asr: city.schoolId === 1 ? 'hanafi' : 'standard',
        highLatitude: 'angleBased',
      })
      for (const [i, event] of events.entries()) {
        const expected = Date.parse(`${date}T${times[i]}:00${offset}`)
        const minutes = Math.abs(actual[event].getTime() - expected) / 60_000
        expect(minutes, `${event}: difference from AlAdhan in minutes`).toBeLessThanOrEqual(2)
      }
    })
  }

  it('matches the published Qibla bearing within half a degree of true north azimuth', () => {
    const bearing = qiblaBearing({ latitude, longitude })
    expect(bearing).toBeGreaterThanOrEqual(0)
    expect(bearing).toBeLessThan(360)
    const delta = Math.abs(bearing - city.bearing)
    expect(Math.min(delta, 360 - delta)).toBeLessThanOrEqual(0.5)
  })

  it('matches the spherical GeographicLib distance to the Kaaba within 0.1 km', () => {
    expect(Math.abs(qiblaDistanceKm({ latitude, longitude }) - city.distanceKm)).toBeLessThanOrEqual(0.1)
  })
})
