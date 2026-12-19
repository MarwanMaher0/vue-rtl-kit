import { describe, expect, it } from 'vitest'
import type { Direction, SwipeDismissResult, Toast, ToastPosition, ToastQueue } from '../src'
import { createToastQueue, swipeDismiss, toastAria, toastDuration, toastPlacement } from '../src'

const POSITIONS: ToastPosition[] = ['top-start', 'top-end', 'top-center', 'bottom-start', 'bottom-end', 'bottom-center']

function ids(queue: ToastQueue): string[] {
  return queue.toasts.map(toast => toast.id)
}

function find(queue: ToastQueue, id: string): Toast {
  return queue.toasts.find(toast => toast.id === id)!
}

/** A small deterministic generator, so a failing case can be replayed. */
function mulberry32(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6D2B79F5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('toastPlacement', () => {
  it('returns logical insets that do not depend on the direction', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      expect(toastPlacement('top-start', dir).insets).toEqual({ insetBlock: '0 auto', insetInline: '0 auto' })
      expect(toastPlacement('top-end', dir).insets).toEqual({ insetBlock: '0 auto', insetInline: 'auto 0' })
      expect(toastPlacement('bottom-start', dir).insets).toEqual({ insetBlock: 'auto 0', insetInline: '0 auto' })
      expect(toastPlacement('bottom-end', dir).insets).toEqual({ insetBlock: 'auto 0', insetInline: 'auto 0' })
      // A centered region spans the inline axis and centers its toasts.
      expect(toastPlacement('top-center', dir).insets).toEqual({ insetBlock: '0 auto', insetInline: '0' })
      expect(toastPlacement('bottom-center', dir).insets).toEqual({ insetBlock: 'auto 0', insetInline: '0' })
    }
  })

  it('never returns a physical inset', () => {
    for (const position of POSITIONS) {
      for (const dir of ['ltr', 'rtl'] as const) {
        expect(Object.keys(toastPlacement(position, dir).insets)).toEqual(['insetBlock', 'insetInline'])
      }
    }
  })

  it('enters from the nearest inline edge, which swaps sides in RTL', () => {
    // x: 1 starts one width to the right, x: -1 one width to the left.
    expect(toastPlacement('top-end', 'ltr')).toMatchObject({ block: 'start', inline: 'end', enter: { x: 1, y: 0 } })
    expect(toastPlacement('top-end', 'rtl')).toMatchObject({ block: 'start', inline: 'end', enter: { x: -1, y: 0 } })
    expect(toastPlacement('bottom-start', 'ltr')).toMatchObject({ block: 'end', inline: 'start', enter: { x: -1, y: 0 } })
    expect(toastPlacement('bottom-start', 'rtl')).toMatchObject({ block: 'end', inline: 'start', enter: { x: 1, y: 0 } })
  })

  it('enters centered toasts from their block edge in both directions', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      expect(toastPlacement('top-center', dir)).toMatchObject({ inline: 'center', enter: { x: 0, y: -1 } })
      expect(toastPlacement('bottom-center', dir)).toMatchObject({ inline: 'center', enter: { x: 0, y: 1 } })
    }
  })

  it('defaults to top-end in LTR, also for a position it does not know', () => {
    const fallback = toastPlacement('top-end', 'ltr')
    expect(toastPlacement()).toEqual(fallback)
    expect(toastPlacement('middle' as ToastPosition)).toEqual(fallback)
    expect(toastPlacement('top-end', 'sideways' as Direction)).toEqual(fallback)
  })
})

describe('toastDuration', () => {
  it('adds time per word and keeps the result within the bounds', () => {
    expect(toastDuration('')).toBe(3000)
    expect(toastDuration('Saved')).toBe(3250)
    expect(toastDuration('Your changes were saved')).toBe(4000)
    expect(toastDuration('word '.repeat(100))).toBe(10000)
    expect(toastDuration('one two', { base: 0, perWord: 100, min: 500 })).toBe(500)
    expect(toastDuration('one two', { base: 1000, perWord: 1000, min: 0, max: 2500 })).toBe(2500)
    expect(toastDuration('one two', { base: 1000.4, perWord: 0.4, min: 0 })).toBe(1001)
    expect(toastDuration('one', { min: 5000, max: 4000 })).toBe(5000)
    expect(toastDuration('one', { base: Infinity })).toBe(10000)
  })

  it('counts Arabic words, digits and tashkeel, and ignores punctuation on its own', () => {
    expect(toastDuration('تم حفظ التغييرات')).toBe(3750)
    expect(toastDuration('تَمَّ الحِفْظُ')).toBe(3500)
    expect(toastDuration('٣ ملفات — تم')).toBe(3750)
    expect(toastDuration('"quoted", (words)... it\'s')).toBe(3750)
    expect(toastDuration('  ...  !  ')).toBe(3000)
    expect(toastDuration('a\n\tb\u00A0c')).toBe(3750)
  })

  it('falls back to the default minimum when min is not a number', () => {
    expect(toastDuration('one', { min: Number.NaN })).toBe(3250)
    expect(toastDuration('', { min: Number.NaN })).toBe(3000)
    expect(toastDuration('one', { min: Number.NaN, base: Number.NaN })).toBe(3000)
    expect(toastDuration('one', { min: Number.NaN, max: 100 })).toBe(3000)
    expect(toastDuration('one', { min: Number.NaN, max: Number.NaN })).toBe(3250)
    for (const text of ['', 'one', 'one two three four five six seven']) {
      expect(Number.isNaN(toastDuration(text, { min: Number.NaN }))).toBe(false)
    }
  })

  it('returns min when the estimate is not a number', () => {
    expect(toastDuration('one', { base: Number.NaN })).toBe(3000)
    expect(toastDuration('one', { perWord: Number.NaN, min: 1234 })).toBe(1234)
    expect(toastDuration('one', { base: Number.NaN, max: 100 })).toBe(3000)
    expect(toastDuration(Number.NaN as unknown as string)).toBe(3000)
    expect(toastDuration(undefined as unknown as string)).toBe(3000)
    // A cap that is not a number is no cap.
    expect(toastDuration('word '.repeat(100), { max: Number.NaN })).toBe(28000)
  })
})

describe('createToastQueue', () => {
  it('adds toasts with defaults and never mutates the previous queue', () => {
    const empty = createToastQueue()
    expect(empty).toMatchObject({ toasts: [], nextExpiry: null })

    const first = empty.add({ text: 'Saved' }, 1000)
    expect(first).toMatchObject({ id: 'toast-1', evicted: [], deduped: false })
    expect(first.queue.toasts).toEqual([{
      id: 'toast-1',
      text: 'Saved',
      kind: 'info',
      duration: 3250,
      sticky: false,
      count: 1,
      expiresAt: 4250,
      paused: false,
      remaining: 3250,
      data: undefined,
    }])
    expect(first.queue.nextExpiry).toBe(4250)
    expect(empty.toasts).toEqual([])

    const second = first.queue.add({ text: 'Failed', kind: 'error', duration: 500, data: { retry: true } }, 1200)
    expect(ids(second.queue)).toEqual(['toast-1', 'toast-2'])
    expect(find(second.queue, 'toast-2')).toMatchObject({ kind: 'error', duration: 500, expiresAt: 1700, data: { retry: true } })
    expect(second.queue.nextExpiry).toBe(1700)
    expect(ids(first.queue)).toEqual(['toast-1'])
  })

  it('normalises the limit and falls back for a duration it cannot use', () => {
    const kept = (limit: number | undefined, count: number): number => {
      let queue = createToastQueue({ limit, dedupe: false })
      for (let index = 0; index < count; index++) queue = queue.add({ text: 'a' }, index).queue
      return queue.toasts.length
    }
    expect(kept(undefined, 10)).toBe(3)
    expect(kept(0, 10)).toBe(1)
    expect(kept(-4, 10)).toBe(1)
    expect(kept(2.9, 10)).toBe(2)
    expect(kept(Number.NaN, 10)).toBe(3)
    expect(kept(Infinity, 10)).toBe(10)

    for (const duration of [0, -5, Number.NaN, undefined]) {
      const { queue } = createToastQueue().add({ text: 'one two', duration }, 100)
      expect(queue.toasts[0]).toMatchObject({ duration: 3500, expiresAt: 3600 })
    }
  })

  it('merges identical toasts with a count and restarts their timer', () => {
    let { queue } = createToastQueue().add({ text: 'Saved', kind: 'success' }, 0)
    queue = queue.add({ text: 'Other' }, 10).queue
    const merged = queue.add({ text: 'Saved', kind: 'success', data: 2 }, 2000)
    expect(merged).toMatchObject({ id: 'toast-1', deduped: true, evicted: [] })
    expect(ids(merged.queue)).toEqual(['toast-1', 'toast-2'])
    expect(find(merged.queue, 'toast-1')).toMatchObject({ count: 2, expiresAt: 5250, remaining: 3250, data: 2 })
    expect(merged.queue.add({ text: 'Saved', kind: 'success' }, 2500).queue.toasts[0]).toMatchObject({ count: 3, expiresAt: 5750 })

    // A different kind is a different toast, and so is the same text when dedupe is off.
    const other = merged.queue.add({ text: 'Saved', kind: 'info' }, 2600)
    expect(other).toMatchObject({ id: 'toast-3', deduped: false })
    const loose = createToastQueue({ dedupe: false }).add({ text: 'Saved' }, 0).queue.add({ text: 'Saved' }, 1)
    expect(loose.deduped).toBe(false)
    expect(loose.queue.toasts.map(toast => toast.count)).toEqual([1, 1])
  })

  it('keeps a merged toast paused with a full remaining time', () => {
    let { queue } = createToastQueue().add({ text: 'Saved', duration: 1000 }, 0)
    queue = queue.pause('toast-1', 400).queue
    queue = queue.add({ text: 'Saved', duration: 1000 }, 500).queue
    expect(queue.toasts[0]).toMatchObject({ count: 2, paused: true, remaining: 1000, expiresAt: Infinity })
    expect(queue.resume('toast-1', 900).queue.toasts[0]).toMatchObject({ paused: false, expiresAt: 1900 })
  })

  it('replaces a toast in place when its id is reused', () => {
    let { queue } = createToastQueue().add({ id: 'upload', text: 'Uploading', sticky: true }, 0)
    queue = queue.add({ text: 'Other' }, 1).queue
    const replaced = queue.add({ id: 'upload', text: 'Uploaded', kind: 'success', duration: 2000 }, 5000)
    expect(replaced).toMatchObject({ id: 'upload', deduped: false, evicted: [] })
    expect(ids(replaced.queue)).toEqual(['upload', 'toast-1'])
    expect(replaced.queue.toasts[0]).toMatchObject({ text: 'Uploaded', kind: 'success', sticky: false, count: 1, expiresAt: 7000 })

    // An id of your own is never merged by text, and generated ids keep counting.
    const again = replaced.queue.add({ id: 'other', text: 'Uploaded', kind: 'success' }, 5000)
    expect(again).toMatchObject({ id: 'other', deduped: false })
    expect(again.queue.add({ text: 'Next' }, 5000).id).toBe('toast-2')
  })

  it('evicts the oldest non-sticky toast past the limit', () => {
    let queue = createToastQueue({ limit: 2 })
    queue = queue.add({ text: 'pinned', sticky: true }, 0).queue
    queue = queue.add({ text: 'a' }, 1).queue
    const third = queue.add({ text: 'b' }, 2)
    expect(third.evicted).toEqual(['toast-2'])
    expect(ids(third.queue)).toEqual(['toast-1', 'toast-3'])
    expect(find(third.queue, 'toast-1')).toMatchObject({ sticky: true, duration: Infinity, expiresAt: Infinity })

    // Sticky toasts stay and the new toast is never the one evicted, so the queue can exceed its limit.
    queue = third.queue.dismiss('toast-3').queue.add({ text: 'forever', sticky: true, duration: 10 }, 3).queue
    expect(queue.toasts.map(toast => toast.sticky)).toEqual([true, true])
    const over = queue.add({ text: 'c' }, 4)
    expect(over.evicted).toEqual([])
    expect(ids(over.queue)).toEqual(['toast-1', 'toast-4', 'toast-5'])
    expect(over.queue.add({ text: 'd' }, 5)).toMatchObject({ evicted: ['toast-5'] })
  })

  it('changes the limit and evicts down to it', () => {
    let queue = createToastQueue({ limit: 4 })
    for (const text of ['a', 'b', 'c', 'd']) queue = queue.add({ text }, 0).queue
    const smaller = queue.setLimit(2)
    expect(smaller.evicted).toEqual(['toast-1', 'toast-2'])
    expect(ids(smaller.queue)).toEqual(['toast-3', 'toast-4'])
    expect(smaller.queue.add({ text: 'e' }, 1)).toMatchObject({ id: 'toast-5', evicted: ['toast-3'] })
    expect(ids(queue)).toHaveLength(4)

    const same = queue.setLimit(4)
    expect(same.evicted).toEqual([])
    expect(same.queue.toasts).toEqual(queue.toasts)
    const larger = queue.setLimit(9).queue.add({ text: 'e' }, 1)
    expect(larger.evicted).toEqual([])
    expect(ids(larger.queue)).toHaveLength(5)
    expect(queue.setLimit(Number.NaN)).toMatchObject({ evicted: ['toast-1'] })
  })

  it('dismisses by id and returns the same queue for an unknown id', () => {
    const { queue } = createToastQueue().add({ text: 'a' }, 0)
    expect(queue.dismiss('missing').queue).toBe(queue)
    expect(queue.dismiss('missing').expired).toEqual([])
    const next = queue.dismiss('toast-1')
    expect(next.queue.toasts).toEqual([])
    expect(next.expired).toEqual([])
    expect(next.queue.nextExpiry).toBeNull()
  })

  it('keeps the remaining time across pause and resume', () => {
    let { queue } = createToastQueue().add({ text: 'a', duration: 1000 }, 0)
    const paused = queue.pause('toast-1', 400)
    expect(paused.expired).toEqual([])
    expect(paused.queue.toasts[0]).toMatchObject({ paused: true, remaining: 600, expiresAt: Infinity })
    expect(paused.queue.nextExpiry).toBeNull()
    expect(paused.queue.tick(1_000_000).queue).toBe(paused.queue)
    expect(paused.queue.tick(1_000_000).expired).toEqual([])

    // Pausing twice does not move the clock, and neither does resuming a running toast.
    expect(paused.queue.pause('toast-1', 900).queue).toBe(paused.queue)
    expect(queue.resume('toast-1', 900).queue).toBe(queue)
    expect(queue.pause('missing', 1).queue).toBe(queue)

    queue = paused.queue.resume('toast-1', 5000).queue
    expect(queue.toasts[0]).toMatchObject({ paused: false, remaining: 600, expiresAt: 5600 })
    expect(queue.tick(5599).expired).toEqual([])
    expect(queue.tick(5600)).toMatchObject({ expired: ['toast-1'] })

    // A toast paused after its time ran out has nothing left.
    const late = createToastQueue().add({ text: 'a', duration: 100 }, 0).queue.pause('toast-1', 500).queue
    expect(late.toasts[0]!.remaining).toBe(0)
    expect(late.resume('toast-1', 700).queue.tick(700).expired).toEqual(['toast-1'])
  })

  it('pauses a sticky toast without ever giving it an expiry', () => {
    let { queue } = createToastQueue().add({ text: 'a', sticky: true }, 0)
    queue = queue.pause('toast-1', 10).queue
    expect(queue.toasts[0]).toMatchObject({ paused: true, remaining: Infinity, expiresAt: Infinity })
    queue = queue.resume('toast-1', 20).queue
    expect(queue.toasts[0]).toMatchObject({ paused: false, expiresAt: Infinity })
    expect(queue.nextExpiry).toBeNull()
    expect(queue.tick(Number.MAX_SAFE_INTEGER).expired).toEqual([])
  })

  it('expires every toast whose time has passed and reports the next expiry', () => {
    let queue = createToastQueue({ limit: 5 })
    queue = queue.add({ text: 'a', duration: 300 }, 0).queue
    queue = queue.add({ text: 'b', duration: 100 }, 0).queue
    queue = queue.add({ text: 'c', duration: 200 }, 0).queue
    expect(queue.nextExpiry).toBe(100)
    expect(queue.tick(99).queue).toBe(queue)
    expect(queue.tick(99).expired).toEqual([])

    const step = queue.tick(200)
    expect(step.expired).toEqual(['toast-2', 'toast-3'])
    expect(ids(step.queue)).toEqual(['toast-1'])
    expect(step.queue.nextExpiry).toBe(300)
    expect(ids(queue)).toHaveLength(3)
  })
})

describe('swipeDismiss', () => {
  it('dismisses an end toast toward the right in LTR and the left in RTL', () => {
    expect(swipeDismiss(60, { dir: 'ltr', position: 'top-end' })).toBe('dismiss')
    expect(swipeDismiss(59, { dir: 'ltr', position: 'top-end' })).toBe('snap-back')
    expect(swipeDismiss(-200, { dir: 'ltr', position: 'top-end' })).toBe('none')
    expect(swipeDismiss(-60, { dir: 'rtl', position: 'top-end' })).toBe('dismiss')
    expect(swipeDismiss(-59, { dir: 'rtl', position: 'top-end' })).toBe('snap-back')
    expect(swipeDismiss(200, { dir: 'rtl', position: 'top-end' })).toBe('none')
  })

  it('dismisses a start toast toward the left in LTR and the right in RTL', () => {
    expect(swipeDismiss(-80, { dir: 'ltr', position: 'bottom-start' })).toBe('dismiss')
    expect(swipeDismiss(80, { dir: 'ltr', position: 'bottom-start' })).toBe('none')
    expect(swipeDismiss(80, { dir: 'rtl', position: 'bottom-start' })).toBe('dismiss')
    expect(swipeDismiss(-80, { dir: 'rtl', position: 'bottom-start' })).toBe('none')
  })

  it('dismisses a centered toast in either direction', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      expect(swipeDismiss(60, { dir, position: 'top-center' })).toBe('dismiss')
      expect(swipeDismiss(-60, { dir, position: 'bottom-center' })).toBe('dismiss')
      expect(swipeDismiss(-12, { dir, position: 'top-center' })).toBe('snap-back')
      expect(swipeDismiss(0, { dir, position: 'top-center' })).toBe('none')
    }
  })

  it('uses top-end, LTR and 60 pixels by default and ignores a threshold it cannot use', () => {
    expect(swipeDismiss(60)).toBe('dismiss')
    expect(swipeDismiss(59.9)).toBe('snap-back')
    expect(swipeDismiss(0)).toBe('none')
    expect(swipeDismiss(Number.NaN)).toBe('none')
    expect(swipeDismiss(Infinity)).toBe('dismiss')
    expect(swipeDismiss(-Infinity)).toBe('none')
    expect(swipeDismiss(20, { threshold: 20 })).toBe('dismiss')
    expect(swipeDismiss(1, { threshold: 0 })).toBe('dismiss')
    expect(swipeDismiss(0, { threshold: 0 })).toBe('none')
    expect(swipeDismiss(59, { threshold: -1 })).toBe('snap-back')
    expect(swipeDismiss(60, { threshold: Number.NaN })).toBe('dismiss')
  })

  // RTL `end` and LTR `start` are the same physical corner (the left edge), so
  // they agree on the same physical delta. Negating the delta belongs with the
  // mirrored corner, LTR `end`. Negating it against LTR `start` would make a
  // toast on the left edge leave by moving right, away from its edge.
  it('property: RTL at an end position equals LTR at the start position, and LTR at the end position with the delta negated', () => {
    const random = mulberry32(0x70A57)
    const outcomes = new Set<SwipeDismissResult>()
    for (let run = 0; run < 5000; run++) {
      const block = random() < 0.5 ? 'top' : 'bottom'
      const threshold = random() < 0.2 ? undefined : Math.floor(random() * 200)
      // Mix far swipes with deltas that land on or next to the threshold.
      const edge = (threshold ?? 60) + Math.floor(random() * 3) - 1
      const delta = random() < 0.3
        ? (random() < 0.5 ? edge : -edge)
        : Math.round((random() - 0.5) * 600 * 100) / 100
      const rtlEnd = swipeDismiss(delta, { dir: 'rtl', position: `${block}-end`, threshold })
      const ltrStart = swipeDismiss(delta, { dir: 'ltr', position: `${block}-start`, threshold })
      const ltrEndMirrored = swipeDismiss(-delta, { dir: 'ltr', position: `${block}-end`, threshold })
      expect({ block, threshold, delta, result: rtlEnd }).toEqual({ block, threshold, delta, result: ltrStart })
      expect({ block, threshold, delta, result: rtlEnd }).toEqual({ block, threshold, delta, result: ltrEndMirrored })
      outcomes.add(rtlEnd)
    }
    expect([...outcomes].sort()).toEqual(['dismiss', 'none', 'snap-back'])

    // The pinned case: a drag to the left dismisses on the left edge under either name.
    expect(swipeDismiss(-92, { dir: 'rtl', position: 'top-end' })).toBe('dismiss')
    expect(swipeDismiss(-92, { dir: 'ltr', position: 'top-start' })).toBe('dismiss')
    expect(swipeDismiss(92, { dir: 'ltr', position: 'top-end' })).toBe('dismiss')
    expect(swipeDismiss(92, { dir: 'ltr', position: 'top-start' })).toBe('none')
  })

  it('property: mirroring the direction, the inline side and the delta never changes the outcome', () => {
    const random = mulberry32(0xD15A)
    const opposite = { start: 'end', end: 'start', center: 'center' } as const
    for (let run = 0; run < 3000; run++) {
      const position = POSITIONS[Math.floor(random() * POSITIONS.length)]!
      const [block, inline] = position.split('-') as ['top' | 'bottom', 'start' | 'end' | 'center']
      const dir: Direction = random() < 0.5 ? 'rtl' : 'ltr'
      const delta = Math.round((random() - 0.5) * 400)
      const here = swipeDismiss(delta, { dir, position })
      // The same physical corner, named from the other direction.
      expect(swipeDismiss(delta, { dir: dir === 'rtl' ? 'ltr' : 'rtl', position: `${block}-${opposite[inline]}` })).toBe(here)
      // The mirrored corner needs the mirrored drag.
      expect(swipeDismiss(-delta, { dir, position: `${block}-${opposite[inline]}` })).toBe(here)
    }
  })
})

describe('toastAria', () => {
  it('announces errors and warnings as alerts and the rest as statuses', () => {
    expect(toastAria({ kind: 'error' })).toEqual({ role: 'alert', 'aria-live': 'assertive' })
    expect(toastAria({ kind: 'warning' })).toEqual({ role: 'alert', 'aria-live': 'assertive' })
    expect(toastAria({ kind: 'success' })).toEqual({ role: 'status', 'aria-live': 'polite' })
    expect(toastAria({ kind: 'info' })).toEqual({ role: 'status', 'aria-live': 'polite' })
    expect(toastAria({})).toEqual({ role: 'status', 'aria-live': 'polite' })
    const { queue } = createToastQueue().add({ text: 'Failed', kind: 'error' }, 0)
    expect(toastAria(queue.toasts[0]!).role).toBe('alert')
  })
})
