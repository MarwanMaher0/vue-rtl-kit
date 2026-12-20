import { describe, expect, it } from 'vitest'
import {
  rangeAnnouncement,
  rangeCellState,
  rangeEdges,
  rangePresetLabel,
  rangePresets,
  rangeSelect,
} from '../src'
import type { DateRangeInput, RangePresetId } from '../src'

const iso = (d: Date | null): string | null =>
  d
    ? `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    : null

const dayMs = (d: Date): number =>
  Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('rangeSelect', () => {
  it('handles first click, second click, swap when earlier, and third click starting over', () => {
    const r1 = rangeSelect(null, '2025-03-10')
    expect(r1.phase).toBe('picking')
    expect(r1.rejected).toBeNull()
    expect(iso(r1.start)).toBe('2025-03-10')
    expect(r1.end).toBeNull()

    const r2 = rangeSelect(r1, '2025-03-15')
    expect(r2.phase).toBe('complete')
    expect(r2.rejected).toBeNull()
    expect(iso(r2.start)).toBe('2025-03-10')
    expect(iso(r2.end)).toBe('2025-03-15')

    const r3 = rangeSelect(r2, '2025-03-20')
    expect(r3.phase).toBe('picking')
    expect(r3.rejected).toBeNull()
    expect(iso(r3.start)).toBe('2025-03-20')
    expect(r3.end).toBeNull()

    const swapped = rangeSelect(r3, '2025-03-05')
    expect(swapped.phase).toBe('complete')
    expect(swapped.rejected).toBeNull()
    expect(iso(swapped.start)).toBe('2025-03-05')
    expect(iso(swapped.end)).toBe('2025-03-20')
  })

  it('allows selecting the same day twice for a 1-day range', () => {
    const r1 = rangeSelect({ start: null, end: null }, '2025-03-10')
    const r2 = rangeSelect(r1, '2025-03-10')
    expect(r2.phase).toBe('complete')
    expect(r2.rejected).toBeNull()
    expect(iso(r2.start)).toBe('2025-03-10')
    expect(iso(r2.end)).toBe('2025-03-10')
  })

  it('rejects out-of-bounds, disabled, invalid, crosses-disabled, and maxDays clicks', () => {
    const beforeMin = rangeSelect(null, '2025-03-01', { min: '2025-03-05' })
    expect(beforeMin.rejected).toBe('before-min')
    expect(beforeMin.start).toBeNull()

    const afterMax = rangeSelect(null, '2025-03-25', { max: '2025-03-20' })
    expect(afterMax.rejected).toBe('after-max')
    expect(afterMax.start).toBeNull()

    const invalid = rangeSelect({ start: '2025-03-10', end: null }, 'not-a-date')
    expect(invalid.rejected).toBe('invalid')
    expect(iso(invalid.start)).toBe('2025-03-10')
    expect(invalid.phase).toBe('picking')

    const disabledArr = rangeSelect(null, '2025-03-12', { disabled: ['2025-03-12'] })
    expect(disabledArr.rejected).toBe('disabled')

    const disabledFn = rangeSelect(null, '2025-03-14', { disabled: d => d.getDate() === 14 })
    expect(disabledFn.rejected).toBe('disabled')

    const crosses = rangeSelect(
      { start: '2025-03-10', end: null },
      '2025-03-15',
      { disabled: ['2025-03-12'] },
    )
    expect(crosses.rejected).toBe('crosses-disabled')
    expect(crosses.phase).toBe('picking')
    expect(iso(crosses.start)).toBe('2025-03-10')
    expect(crosses.end).toBeNull()

    const crossesBackwards = rangeSelect(
      { start: '2025-03-15', end: null },
      '2025-03-10',
      { disabled: d => d.getDate() === 13 },
    )
    expect(crossesBackwards.rejected).toBe('crosses-disabled')
    expect(iso(crossesBackwards.start)).toBe('2025-03-15')

    const okMax = rangeSelect({ start: '2025-03-10', end: null }, '2025-03-14', { maxDays: 5 })
    expect(okMax.rejected).toBeNull()
    expect(okMax.phase).toBe('complete')

    const overMax = rangeSelect({ start: '2025-03-10', end: null }, '2025-03-15', { maxDays: 5 })
    expect(overMax.rejected).toBe('max-days')
    expect(overMax.phase).toBe('picking')
    expect(iso(overMax.start)).toBe('2025-03-10')
    expect(overMax.end).toBeNull()
  })

  it('normalizes reversed input state even when a click is rejected', () => {
    const res = rangeSelect(
      { start: '2025-03-20', end: '2025-03-10' },
      '2025-03-01',
      { min: '2025-03-05' },
    )
    expect(res.rejected).toBe('before-min')
    expect(iso(res.start)).toBe('2025-03-10')
    expect(iso(res.end)).toBe('2025-03-20')
  })

  it('property: rangeSelect never returns end before start', () => {
    const rand = mulberry32(42)
    const base = new Date(2025, 0, 1)
    const dateAt = (offset: number): Date =>
      new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset)

    let state: DateRangeInput | null = null
    for (let i = 0; i < 600; i++) {
      // Periodically inject null or reversed states
      if (i % 25 === 0) state = null
      else if (i % 17 === 0) {
        const a = Math.floor(rand() * 90)
        const b = Math.floor(rand() * 90)
        state = { start: dateAt(a), end: dateAt(b) }
      }
      const clicked = dateAt(Math.floor(rand() * 90))
      const min = rand() < 0.3 ? dateAt(Math.floor(rand() * 20)) : undefined
      const max = rand() < 0.3 ? dateAt(70 + Math.floor(rand() * 20)) : undefined
      const maxDays = rand() < 0.35 ? 1 + Math.floor(rand() * 14) : undefined
      const disabled = rand() < 0.35 ? (d: Date) => d.getDay() === 5 : undefined
      const res = rangeSelect(state, clicked, { min, max, maxDays, disabled })
      if (res.start && res.end) {
        expect(dayMs(res.end)).toBeGreaterThanOrEqual(dayMs(res.start))
      }
      state = { start: res.start, end: res.end }
    }
  })
})

describe('rangeCellState', () => {
  it('returns start, end, single, between, preview, and none', () => {
    const complete = { start: '2025-03-10', end: '2025-03-15' }
    expect(rangeCellState('2025-03-09', complete)).toBe('none')
    expect(rangeCellState('2025-03-10', complete)).toBe('start')
    expect(rangeCellState('2025-03-12', complete)).toBe('between')
    expect(rangeCellState('2025-03-15', complete)).toBe('end')
    expect(rangeCellState('2025-03-16', complete)).toBe('none')

    // Reversed input
    const reversed = { start: '2025-03-15', end: '2025-03-10' }
    expect(rangeCellState('2025-03-10', reversed)).toBe('start')
    expect(rangeCellState('2025-03-12', reversed)).toBe('between')
    expect(rangeCellState('2025-03-15', reversed)).toBe('end')

    // Equal dates
    const single = { start: '2025-03-10', end: '2025-03-10' }
    expect(rangeCellState('2025-03-10', single)).toBe('single')
    expect(rangeCellState('2025-03-11', single)).toBe('none')

    // Null state
    expect(rangeCellState('2025-03-10', null)).toBe('none')
    expect(rangeCellState('2025-03-10', { start: null, end: null })).toBe('none')
    expect(rangeCellState('invalid', complete)).toBe('none')

    // Picking without hover
    expect(rangeCellState('2025-03-10', { start: '2025-03-10', end: null })).toBe('single')
    expect(rangeCellState('2025-03-11', { start: '2025-03-10', end: null })).toBe('none')

    // Hover preview forward
    const previewFwd = { start: '2025-03-10', end: null, hover: '2025-03-15' }
    expect(rangeCellState('2025-03-10', previewFwd)).toBe('start')
    expect(rangeCellState('2025-03-12', previewFwd)).toBe('preview')
    expect(rangeCellState('2025-03-15', previewFwd)).toBe('end')
    expect(rangeCellState('2025-03-16', previewFwd)).toBe('none')

    // Hover preview backward
    const previewBack = { start: '2025-03-10', end: null, hover: '2025-03-05' }
    expect(rangeCellState('2025-03-05', previewBack)).toBe('start')
    expect(rangeCellState('2025-03-08', previewBack)).toBe('preview')
    expect(rangeCellState('2025-03-10', previewBack)).toBe('end')
  })
})

describe('rangeEdges', () => {
  it('returns logical rounding flags and logical border-radius style only', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      const start = rangeEdges('start', dir)
      expect(start.roundInlineStart).toBe(true)
      expect(start.roundInlineEnd).toBe(false)
      expect(start.style).toEqual({
        borderStartStartRadius: '9999px',
        borderEndStartRadius: '9999px',
        borderStartEndRadius: '0',
        borderEndEndRadius: '0',
      })

      const end = rangeEdges('end', dir)
      expect(end.roundInlineStart).toBe(false)
      expect(end.roundInlineEnd).toBe(true)
      expect(end.style.borderStartEndRadius).toBe('9999px')
      expect(end.style.borderStartStartRadius).toBe('0')

      const single = rangeEdges('single', dir)
      expect(single.roundInlineStart).toBe(true)
      expect(single.roundInlineEnd).toBe(true)

      for (const state of ['between', 'preview', 'none'] as const) {
        const mid = rangeEdges(state, dir)
        expect(mid.roundInlineStart).toBe(false)
        expect(mid.roundInlineEnd).toBe(false)
        expect(mid.style).toEqual({
          borderStartStartRadius: '0',
          borderEndStartRadius: '0',
          borderStartEndRadius: '0',
          borderEndEndRadius: '0',
        })
      }

      const keys = Object.keys(start.style).join(' ')
      expect(keys).not.toMatch(/Left|Right|Top|Bottom/)
    }
  })
})

describe('rangePresets and rangePresetLabel', () => {
  it('computes Gregorian presets using country week start', () => {
    // 2025-03-10 is Monday
    const sa = rangePresets({ today: '2025-03-10', country: 'SA', calendar: 'gregory' })
    expect(iso(sa.today.start)).toBe('2025-03-10')
    expect(iso(sa.today.end)).toBe('2025-03-10')
    expect(iso(sa.yesterday.start)).toBe('2025-03-09')
    expect(iso(sa.last7.start)).toBe('2025-03-04')
    expect(iso(sa.last7.end)).toBe('2025-03-10')
    // SA week starts Sunday
    expect(iso(sa.thisWeek.start)).toBe('2025-03-09')
    expect(iso(sa.thisWeek.end)).toBe('2025-03-15')
    expect(iso(sa.lastWeek.start)).toBe('2025-03-02')
    expect(iso(sa.lastWeek.end)).toBe('2025-03-08')
    expect(iso(sa.thisMonth.start)).toBe('2025-03-01')
    expect(iso(sa.thisMonth.end)).toBe('2025-03-31')
    expect(iso(sa.lastMonth.start)).toBe('2025-02-01')
    expect(iso(sa.lastMonth.end)).toBe('2025-02-28')

    // EG week starts Saturday
    const eg = rangePresets({ today: '2025-03-10', country: 'EG' })
    expect(iso(eg.thisWeek.start)).toBe('2025-03-08')
    expect(iso(eg.thisWeek.end)).toBe('2025-03-14')

    // AE week starts Monday
    const ae = rangePresets({ today: '2025-03-10', country: 'AE' })
    expect(iso(ae.thisWeek.start)).toBe('2025-03-10')
    expect(iso(ae.thisWeek.end)).toBe('2025-03-16')
  })

  it('computes Hijri presets accurately including a 29-day Hijri month', () => {
    // Ramadan 1446 (Umm al-Qura) starts 2025-03-01 and has 29 days (ends 2025-03-29).
    const hijri = rangePresets({ today: '2025-03-10', country: 'SA', calendar: 'hijri' })
    expect(iso(hijri.thisMonth.start)).toBe('2025-03-01')
    expect(iso(hijri.thisMonth.end)).toBe('2025-03-29')
    // Previous month is Shaaban 1446 (30 days: 2025-01-31..2025-02-28 or 29 days)
    expect(dayMs(hijri.lastMonth.end)).toBe(dayMs(hijri.thisMonth.start) - 86_400_000)
    const span = Math.round((dayMs(hijri.thisMonth.end) - dayMs(hijri.thisMonth.start)) / 86_400_000) + 1
    expect(span).toBe(29)
  })

  it('returns Arabic and English preset labels', () => {
    const ids: RangePresetId[] = ['today', 'yesterday', 'last7', 'thisWeek', 'lastWeek', 'thisMonth', 'lastMonth']
    for (const id of ids) {
      expect(rangePresetLabel(id, 'en').length).toBeGreaterThan(0)
      expect(rangePresetLabel(id, 'ar').length).toBeGreaterThan(0)
      expect(rangePresetLabel(id, 'ar')).not.toBe(rangePresetLabel(id, 'en'))
    }
    expect(rangePresetLabel('today', 'en')).toBe('Today')
    expect(rangePresetLabel('today', 'ar-SA')).toBe('اليوم')
    expect(rangePresetLabel('last7', 'ar-EG-u-nu-latn')).toBe('آخر 7 أيام')
  })

  it('returns an empty label for an unknown id and falls back to English for a malformed locale', () => {
    expect(rangePresetLabel('nope' as RangePresetId, 'en')).toBe('')
    expect(rangePresetLabel('toString' as RangePresetId, 'ar')).toBe('')
    expect(rangePresetLabel('' as RangePresetId)).toBe('')
    expect(() => rangePresetLabel('today', 'not a locale!')).not.toThrow()
    expect(rangePresetLabel('today', 'not a locale!')).toBe('Today')
    expect(rangePresetLabel('last7', 'en_US')).toBe('Last 7 days')
  })
})

describe('rangeAnnouncement', () => {
  it('falls back to English instead of throwing for a malformed locale', () => {
    for (const locale of ['not a locale!', 'en-', '123', 'a'.repeat(40)]) {
      expect(() => rangeAnnouncement({ start: '2025-03-10', end: '2025-03-12' }, { locale })).not.toThrow()
    }
    expect(rangeAnnouncement(null, { locale: 'not a locale!' })).toBe('No date range selected')
    expect(rangeAnnouncement({ start: '2025-03-10', end: '2025-03-12' }, { locale: '@@' })).toBe(
      rangeAnnouncement({ start: '2025-03-10', end: '2025-03-12' }, { locale: 'en' }),
    )
  })

  it('handles null, picking, equal, reversed, and Arabic plural forms', () => {
    expect(rangeAnnouncement(null, { locale: 'en' })).toBe('No date range selected')
    expect(rangeAnnouncement(null, { locale: 'ar' })).toBe('لم يتم تحديد نطاق تاريخ')

    expect(rangeAnnouncement({ start: '2025-03-10', end: null }, { locale: 'en' })).toMatch(/choose an end date/)
    expect(rangeAnnouncement({ start: '2025-03-10', end: null }, { locale: 'ar' })).toMatch(/اختر تاريخ الانتهاء/)

    expect(rangeAnnouncement({ start: '2025-03-10', end: '2025-03-10' }, { locale: 'en' })).toContain('1 day')
    expect(rangeAnnouncement({ start: '2025-03-10', end: '2025-03-10' }, { locale: 'ar' })).toContain('يوم واحد')

    expect(rangeAnnouncement({ start: '2025-03-10', end: '2025-03-11' }, { locale: 'en' })).toContain('2 days')
    expect(rangeAnnouncement({ start: '2025-03-10', end: '2025-03-11' }, { locale: 'ar' })).toContain('يومان')

    expect(rangeAnnouncement({ start: '2025-03-10', end: '2025-03-14' }, { locale: 'ar', numberingSystem: 'latn' })).toContain('5 أيام')
    expect(rangeAnnouncement({ start: '2025-03-10', end: '2025-03-20' }, { locale: 'ar', numberingSystem: 'latn' })).toContain('11 يومًا')
    expect(rangeAnnouncement({ start: '2025-03-01', end: '2025-03-29' }, { locale: 'ar', numberingSystem: 'latn' })).toContain('29 يومًا')
    expect(rangeAnnouncement({ start: '2025-01-01', end: '2025-04-10' }, { locale: 'ar', numberingSystem: 'latn' })).toContain('100 يوم')

    // Reversed dates produce the same announcement as ordered dates
    expect(rangeAnnouncement({ start: '2025-03-15', end: '2025-03-10' }, { locale: 'en' }))
      .toBe(rangeAnnouncement({ start: '2025-03-10', end: '2025-03-15' }, { locale: 'en' }))
  })
})
