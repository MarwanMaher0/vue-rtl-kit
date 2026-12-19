/**
 * Toast placement, timing, queueing and swipe rules. Pure and Vue-free: every
 * function returns a value computed from its arguments, and the queue never
 * reads a clock or sets a timer.
 */
import type { Direction } from './types'

export type ToastPosition =
  | 'top-start'
  | 'top-end'
  | 'top-center'
  | 'bottom-start'
  | 'bottom-end'
  | 'bottom-center'

export type ToastKind = 'info' | 'success' | 'warning' | 'error'

/**
 * The logical insets of a toast region, ready to spread into a style. Each
 * value is `start end`: `'0 auto'` pins the start edge, `'auto 0'` the end
 * edge, and `'0'` both, which is how a centered region spans the inline axis.
 */
export interface ToastInsets {
  insetBlock: '0 auto' | 'auto 0'
  insetInline: '0 auto' | 'auto 0' | '0'
}

export interface ToastPlacement {
  block: 'start' | 'end'
  inline: 'start' | 'center' | 'end'
  insets: ToastInsets
  /**
   * Where a toast starts its entrance, as a fraction of its own size on the
   * physical axes: `x: 1` is one width to the right, `y: -1` one height up.
   * Start and end positions enter from their inline edge, so `x` is `1` when
   * the region sits on the right and `-1` when it sits on the left. Centered
   * positions enter from their block edge.
   */
  enter: { x: -1 | 0 | 1, y: -1 | 0 | 1 }
}

const POSITION = /^(top|bottom)-(start|end|center)$/

/** Resolve a position to logical insets and a physical entrance offset. Unknown positions use `top-end`. */
export function toastPlacement(position: ToastPosition = 'top-end', dir: Direction = 'ltr'): ToastPlacement {
  const [, edge, inline = 'end'] = (POSITION.exec(position) || []) as [string?, string?, ToastPlacement['inline']?]
  const block = edge === 'bottom' ? 'end' : 'start'
  const center = inline === 'center'
  // The start edge is on the left in LTR and on the right in RTL.
  const right = (inline === 'end') === (dir !== 'rtl')
  return {
    block,
    inline,
    insets: {
      insetBlock: block === 'start' ? '0 auto' : 'auto 0',
      insetInline: center ? '0' : inline === 'start' ? '0 auto' : 'auto 0',
    },
    enter: center
      ? { x: 0, y: block === 'start' ? -1 : 1 }
      : { x: right ? 1 : -1, y: 0 },
  }
}

export interface ToastDurationOptions {
  /** Time before the first word, in milliseconds. Default `3000`. */
  base?: number
  /** Extra time for each word. Default `250`. */
  perWord?: number
  /** Lower bound. Default `3000`. */
  min?: number
  /** Upper bound. Default `10000`. */
  max?: number
}

/** A whitespace-separated run, counted from its first letter or digit. */
const WORD = /[\p{L}\p{N}]\S*/gu

/**
 * Estimate how long a message needs on screen: `base + words * perWord`,
 * kept between `min` and `max`. Words are whitespace-separated runs with a
 * letter or digit. A result that is not a number is `min`; a `min` that is not a number is `3000`.
 */
export function toastDuration(text: string, options: ToastDurationOptions = {}): number {
  const { base = 3000, perWord = 250, min = 3000, max = 10000 } = options
  const words = typeof text === 'string' ? text.match(WORD) : null
  const estimate = base + (words ? words.length : 0) * perWord
  const capped = estimate > max ? max : Math.round(estimate)
  // Written so that NaN fails the comparison and falls through to `min`;
  // a `min` that is NaN itself falls back to the default.
  const floor = Number.isNaN(min) ? 3000 : min
  return capped >= floor ? capped : floor
}

export interface ToastInput {
  /**
   * Reuse an id to replace that toast in place. Generated as `toast-1`,
   * `toast-2`, … when omitted, so keep your own ids out of that form.
   */
  id?: string
  text: string
  /** Default `'info'`. */
  kind?: ToastKind
  /** Milliseconds on screen. Default `toastDuration(text)`. */
  duration?: number
  /** Never expires and is never evicted; it leaves only when dismissed. */
  sticky?: boolean
  /** Anything your markup needs, such as a title or an undo action. */
  data?: unknown
}

export interface Toast {
  readonly id: string
  readonly text: string
  readonly kind: ToastKind
  /** Milliseconds on screen; `Infinity` when sticky. */
  readonly duration: number
  readonly sticky: boolean
  /** How many identical toasts were merged into this one. */
  readonly count: number
  /** Expiry timestamp; `Infinity` while paused or sticky. */
  readonly expiresAt: number
  readonly paused: boolean
  /** Milliseconds left when the timer last started or stopped. */
  readonly remaining: number
  readonly data?: unknown
}

export interface ToastQueueOptions {
  /** Toasts kept at once. Default `3`. */
  limit?: number
  /** Merge a toast with the same kind and text into the existing one. Default `true`. */
  dedupe?: boolean
}

export interface ToastAddResult {
  queue: ToastQueue
  /** Id of the added, replaced or merged toast. */
  id: string
  /** Ids removed to stay within the limit, oldest first. */
  evicted: string[]
  /** `true` when the toast was merged into an identical one. */
  deduped: boolean
}

export interface ToastQueueStep {
  queue: ToastQueue
  /** Ids whose time ran out in this step. */
  expired: string[]
}

/** An immutable queue: every method returns the next queue and leaves this one unchanged. */
export interface ToastQueue {
  /** Oldest first. */
  readonly toasts: readonly Toast[]
  /** The earliest expiry among running toasts, or `null` when nothing is counting down. */
  readonly nextExpiry: number | null
  add: (toast: ToastInput, now: number) => ToastAddResult
  dismiss: (id: string) => ToastQueueStep
  pause: (id: string, t: number) => ToastQueueStep
  resume: (id: string, t: number) => ToastQueueStep
  tick: (t: number) => ToastQueueStep
  /** Change the limit, evicting the oldest non-sticky toasts above it. */
  setLimit: (limit: number) => { queue: ToastQueue, evicted: string[] }
}

function toLimit(limit: number | undefined): number {
  return limit! >= 1 ? Math.floor(limit!) : limit! < 1 ? 1 : 3
}

/** Remove the oldest non-sticky toasts above the limit, never the one named `keep`. */
function evict(toasts: Toast[], limit: number, keep?: string): string[] {
  const evicted: string[] = []
  while (toasts.length > limit) {
    const index = toasts.findIndex(toast => !toast.sticky && toast.id !== keep)
    if (index < 0) break
    evicted.push(toasts.splice(index, 1)[0]!.id)
  }
  return evicted
}

function queueOf(toasts: readonly Toast[], limit: number, dedupe: boolean, seq: number): ToastQueue {
  const step = (next: readonly Toast[], expired: string[] = []): ToastQueueStep => ({
    queue: next === toasts ? queue : queueOf(next, limit, dedupe, seq),
    expired,
  })
  const patch = (id: string, change: (toast: Toast) => Toast | false): ToastQueueStep => {
    const next = toasts.map(toast => (toast.id === id && change(toast)) || toast)
    return step(next.some((toast, index) => toast !== toasts[index]) ? next : toasts)
  }
  const earliest = Math.min(...toasts.map(toast => toast.expiresAt))

  const queue: ToastQueue = {
    toasts,
    nextExpiry: earliest < Infinity ? earliest : null,
    add(input, now) {
      const text = String(input.text)
      const kind = input.kind || 'info'
      const sticky = input.sticky === true
      const duration = sticky ? Infinity : input.duration! > 0 ? input.duration! : toastDuration(text)
      const next = toasts.slice()
      const index = next.findIndex(input.id === undefined
        ? toast => dedupe && toast.kind === kind && toast.text === text
        : toast => toast.id === input.id)
      const previous = next[index]
      const merged = !!previous && input.id === undefined
      const paused = !!previous && previous.paused
      let nextSeq = seq
      const id = previous ? previous.id : input.id === undefined ? `toast-${++nextSeq}` : input.id
      const toast: Toast = {
        id,
        text,
        kind,
        duration,
        sticky,
        count: merged ? previous.count + 1 : 1,
        expiresAt: paused ? Infinity : now + duration,
        paused,
        remaining: duration,
        data: input.data,
      }
      if (previous) next[index] = toast
      else next.push(toast)
      const evicted = evict(next, limit, id)
      return { queue: queueOf(next, limit, dedupe, nextSeq), id, evicted, deduped: merged }
    },
    dismiss(id) {
      const next = toasts.filter(toast => toast.id !== id)
      return step(next.length < toasts.length ? next : toasts)
    },
    pause(id, t) {
      return patch(id, toast => !toast.paused
        && { ...toast, paused: true, remaining: Math.max(0, toast.expiresAt - t), expiresAt: Infinity })
    },
    resume(id, t) {
      return patch(id, toast => toast.paused && { ...toast, paused: false, expiresAt: t + toast.remaining })
    },
    tick(t) {
      const expired = toasts.filter(toast => toast.expiresAt <= t).map(toast => toast.id)
      return step(expired.length ? toasts.filter(toast => !expired.includes(toast.id)) : toasts, expired)
    },
    setLimit(value) {
      const next = toasts.slice()
      const evicted = evict(next, toLimit(value))
      return { queue: queueOf(next, toLimit(value), dedupe, seq), evicted }
    },
  }
  return queue
}

/**
 * Create an empty toast queue. The queue is a value: `add`, `dismiss`,
 * `pause`, `resume` and `tick` return the next queue, and the caller supplies
 * every timestamp as a finite number of milliseconds.
 */
export function createToastQueue(options: ToastQueueOptions = {}): ToastQueue {
  return queueOf([], toLimit(options.limit), options.dedupe !== false, 0)
}

export interface SwipeDismissOptions {
  dir?: Direction
  position?: ToastPosition
  /** Pixels the toast must travel toward its edge. Default `60`. */
  threshold?: number
}

export type SwipeDismissResult = 'dismiss' | 'snap-back' | 'none'

/**
 * Decide what a horizontal drag of `delta` pixels (positive to the right)
 * does. A toast leaves toward the inline edge it sits on, which is the other
 * physical side in RTL; a centered toast leaves either way. Travel short of
 * the threshold snaps back, and no travel toward the edge is not a swipe.
 */
export function swipeDismiss(delta: number, options: SwipeDismissOptions = {}): SwipeDismissResult {
  const { x } = toastPlacement(options.position, options.dir).enter
  const threshold = options.threshold! >= 0 ? options.threshold! : 60
  const travel = x ? delta * x : Math.abs(delta)
  if (!(travel > 0)) return 'none'
  return travel >= threshold ? 'dismiss' : 'snap-back'
}

export interface ToastAria {
  role: 'status' | 'alert'
  'aria-live': 'polite' | 'assertive'
}

/**
 * Errors and warnings interrupt as alerts; everything else waits its turn as
 * a status. Both roles are announced whole, so no `aria-atomic` is needed.
 */
export function toastAria(toast: { kind?: ToastKind }): ToastAria {
  const urgent = toast.kind === 'error' || toast.kind === 'warning'
  return {
    role: urgent ? 'alert' : 'status',
    'aria-live': urgent ? 'assertive' : 'polite',
  }
}
