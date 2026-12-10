/**
 * Direction-aware swipe gestures for carousels, tabs, and drawers.
 *
 * A swipe is a physical gesture: the finger moves left, right, up, or down on
 * the glass. What the gesture *means* is logical: "next", "previous", or the
 * inline-start / inline-end edge a drawer belongs to. Every swipe helper here
 * returns both, so an Arabic carousel does not have to guess that a left swipe
 * means "previous" and an English one means "next".
 *
 * `classifySwipe` and `edgeSwipe` are pure: they take pointer samples
 * (`{ x, y, t }`) and touch no DOM, no Vue, and no globals, so they are
 * testable in isolation and safe to import during SSR. `useSwipe` is the Vue
 * composable that collects those samples from Pointer Events (with pointer
 * capture) or, where Pointer Events are missing, from touch events.
 *
 * **Defaults** (documented here and on every option):
 *
 * - `threshold`: `24` px of travel along the dominant axis.
 * - `velocity`: `0.3` px/ms (300 px/s) minimum, so a slow drag is not a swipe.
 * - `maxAngle`: `30` degrees measured from the dominant axis, so an ambiguous
 *   diagonal is rejected instead of being guessed at. Because the dominant
 *   axis is the one with the larger delta, the angle from it never exceeds
 *   `45` degrees: a `maxAngle` of `45` or more accepts every move, and only a
 *   narrower value (the default `30`) rejects diagonals.
 * - `size` (edge swipes): `24` px from the logical edge.
 */
import type { MaybeRefOrGetter, Ref } from 'vue'
import { hasInjectionContext, inject, ref, shallowRef, toValue, watch } from 'vue'
import { isClient } from './env'
import { directionScopeKey, rtlInstanceKey } from './keys'
import type { Direction } from './types'

/** Axis a swipe travels along. */
export type SwipeAxis = 'x' | 'y'

/** Physical direction of the gesture, as the finger moved on the screen. */
export type SwipePhysical = 'left' | 'right' | 'up' | 'down'

/**
 * Logical meaning of the gesture.
 *
 * Horizontal moves map through the direction: a left swipe is `next` in LTR and
 * `prev` in RTL, a right swipe is `prev` in LTR and `next` in RTL. Vertical
 * moves keep their physical name (`up` / `down`), and an edge swipe reports the
 * logical edge its drawer belongs to (`start` / `end`).
 */
export type SwipeLogical = 'next' | 'prev' | 'start' | 'end' | 'up' | 'down'

/** One pointer sample: viewport (or element) coordinates in px and a timestamp in ms. */
export interface SwipePoint {
  x: number
  y: number
  t: number
}

/** Options accepted by {@link classifySwipe}. */
export interface ClassifySwipeOptions {
  /** Writing direction the gesture is interpreted in. */
  dir: Direction
  /** Minimum travel along the dominant axis in px. Default `24`. */
  threshold?: number
  /** Minimum speed along the dominant axis in px/ms. Default `0.3`. */
  velocity?: number
  /** Maximum angle from the dominant axis in degrees. Default `30`. */
  maxAngle?: number
}

/** A classified swipe. */
export interface SwipeResult {
  /** Axis the gesture travelled along. */
  axis: SwipeAxis
  /** Physical direction of the gesture. */
  physical: SwipePhysical
  /** Logical meaning of the gesture in the given direction. */
  logical: SwipeLogical
  /** Travel along the dominant axis in px (always positive). */
  distance: number
  /** Speed along the dominant axis in px/ms (always positive). */
  velocity: number
}

/** Options accepted by {@link edgeSwipe}. */
export interface EdgeSwipeOptions extends ClassifySwipeOptions {
  /** Logical edge the gesture must start at. */
  edge: 'start' | 'end'
  /** Distance from that edge, in px, a gesture may start within. Default `24`. */
  size?: number
  /**
   * Width in px of the surface the samples are measured against, needed to
   * locate the inline-end edge. When omitted the viewport width is used
   * (`document.documentElement.clientWidth`, else `window.innerWidth`); with
   * no width available - on the server, for instance - `edgeSwipe` returns
   * `null` rather than guessing, so pass `width` whenever the samples are not
   * viewport coordinates.
   */
  width?: number
}

/** A classified edge swipe. */
export interface EdgeSwipeResult {
  /** Edge swipes are always horizontal. */
  axis: 'x'
  /** Logical edge the gesture started at. */
  edge: 'start' | 'end'
  /** Physical direction of the gesture. */
  physical: 'left' | 'right'
  /** The logical edge the drawer belongs to: the same value as `edge`. */
  logical: 'start' | 'end'
  /** Travel along the inline axis in px (always positive). */
  distance: number
  /** Speed along the inline axis in px/ms (always positive). */
  velocity: number
}

/** Default minimum travel along the dominant axis, in px. */
export const DEFAULT_SWIPE_THRESHOLD = 24
/** Default minimum speed along the dominant axis, in px/ms. */
export const DEFAULT_SWIPE_VELOCITY = 0.3
/** Default maximum angle from the dominant axis, in degrees. */
export const DEFAULT_SWIPE_MAX_ANGLE = 30
/** Default distance from a logical edge an edge swipe may start within, in px. */
export const DEFAULT_SWIPE_EDGE_SIZE = 24

function finiteAtLeast(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback
}

interface Span {
  first: SwipePoint
  last: SwipePoint
}

/**
 * First and last usable sample. Samples that are not objects or carry a
 * non-finite `x`, `y`, or `t` are skipped, and `null` means fewer than two
 * usable samples.
 */
function span(points: readonly SwipePoint[] | null | undefined): Span | null {
  if (!Array.isArray(points)) return null
  let first: SwipePoint | undefined
  let last: SwipePoint | undefined
  for (const point of points) {
    if (!point || typeof point !== 'object') continue
    const { x, y, t } = point
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(t)) continue
    const clean = { x, y, t }
    first ??= clean
    last = clean
  }
  return first && last && first !== last ? { first, last } : null
}

/**
 * Width of the viewport in px, or `null` when there is none to read (server
 * rendering, a worker, a stub DOM without layout).
 */
function viewportWidth(): number | null {
  if (typeof document === 'undefined') return null
  const client = document.documentElement?.clientWidth
  if (typeof client === 'number' && Number.isFinite(client) && client > 0) return client
  const inner = typeof window === 'undefined' ? undefined : window.innerWidth
  return typeof inner === 'number' && Number.isFinite(inner) && inner > 0 ? inner : null
}

function directionOf(dir: Direction | undefined): Direction {
  return dir === 'rtl' ? 'rtl' : 'ltr'
}

/**
 * Classify a gesture from its pointer samples.
 *
 * The first and last samples decide everything: `dx` / `dy` give the axis (the
 * one with the larger absolute delta), the physical direction, and the travel;
 * the elapsed time gives the speed. A gesture is a swipe when it travels at
 * least `threshold` px along that axis, stays within `maxAngle` degrees of it,
 * and moves at least `velocity` px/ms. Anything else - a tap, a slow drag, an
 * ambiguous diagonal, fewer than two usable samples - returns `null`.
 *
 * Never throws: `null`, `undefined`, a non-array, and samples with non-finite
 * `x`, `y` or `t` are dropped, and a gesture needs at least two usable samples.
 *
 * @example
 * classifySwipe([{ x: 200, y: 10, t: 0 }, { x: 120, y: 14, t: 100 }], { dir: 'ltr' })
 * // → { axis: 'x', physical: 'left', logical: 'next', distance: 80, velocity: 0.8 }
 * classifySwipe([{ x: 200, y: 10, t: 0 }, { x: 120, y: 14, t: 100 }], { dir: 'rtl' })
 * // → { axis: 'x', physical: 'left', logical: 'prev', distance: 80, velocity: 0.8 }
 */
export function classifySwipe(
  points: readonly SwipePoint[] | null | undefined,
  options: ClassifySwipeOptions,
): SwipeResult | null {
  const gesture = span(points)
  if (!gesture) return null

  const { first, last } = gesture
  const dx = last.x - first.x
  const dy = last.y - first.y
  const absX = Math.abs(dx)
  const absY = Math.abs(dy)
  const axis: SwipeAxis = absX >= absY ? 'x' : 'y'
  const major = axis === 'x' ? absX : absY
  const minor = axis === 'x' ? absY : absX

  const threshold = finiteAtLeast(options?.threshold, DEFAULT_SWIPE_THRESHOLD)
  const minVelocity = finiteAtLeast(options?.velocity, DEFAULT_SWIPE_VELOCITY)
  const maxAngle = finiteAtLeast(options?.maxAngle, DEFAULT_SWIPE_MAX_ANGLE)

  if (major < threshold || major === 0) return null
  if ((Math.atan2(minor, major) * 180) / Math.PI > maxAngle) return null

  const elapsed = Math.max(0, last.t - first.t)
  const velocity = elapsed > 0 ? major / elapsed : Number.POSITIVE_INFINITY
  if (velocity < minVelocity) return null

  const physical: SwipePhysical = axis === 'x'
    ? (dx < 0 ? 'left' : 'right')
    : (dy < 0 ? 'up' : 'down')

  let logical: SwipeLogical
  if (axis === 'y') {
    logical = physical === 'up' ? 'up' : 'down'
  }
  else {
    // A left swipe is "next" in LTR and "prev" in RTL.
    const forward: SwipePhysical = directionOf(options?.dir) === 'rtl' ? 'right' : 'left'
    logical = physical === forward ? 'next' : 'prev'
  }

  return { axis, physical, logical, distance: major, velocity }
}

/**
 * Classify a drawer gesture that starts at a logical edge.
 *
 * The logical `start` edge is the left edge in LTR and the right edge in RTL;
 * the logical `end` edge is the opposite one. A gesture qualifies when its
 * first sample lies within `size` px of the requested edge, it is a horizontal
 * swipe by {@link classifySwipe}, and it travels *away* from that edge - a
 * drawer is pulled out, not pushed in. Everything else returns `null`.
 *
 * Pass `width` when the samples are measured against a surface narrower or
 * wider than the viewport; without it the viewport width
 * (`document.documentElement.clientWidth`, else `window.innerWidth`) locates
 * the inline-end edge. The samples themselves are never used to guess a width,
 * because a pull from the end edge starts at the largest `x` and would then
 * pass the edge check from anywhere on the screen. With no width to read - on
 * the server, or in a DOM stub without layout - `edgeSwipe` returns `null`.
 *
 * @example
 * edgeSwipe([{ x: 8, y: 40, t: 0 }, { x: 158, y: 44, t: 100 }], { dir: 'ltr', edge: 'start', width: 400 })
 * // → { axis: 'x', edge: 'start', physical: 'right', logical: 'start', distance: 150, velocity: 1.5 }
 */
export function edgeSwipe(
  points: readonly SwipePoint[] | null | undefined,
  options: EdgeSwipeOptions,
): EdgeSwipeResult | null {
  const gesture = span(points)
  if (!gesture) return null

  const size = finiteAtLeast(options?.size, DEFAULT_SWIPE_EDGE_SIZE)
  const explicitWidth = options?.width
  const width = typeof explicitWidth === 'number' && Number.isFinite(explicitWidth) && explicitWidth > 0
    ? explicitWidth
    : viewportWidth()
  if (width === null) return null

  const edge = options?.edge === 'end' ? 'end' : 'start'
  const startIsLeft = directionOf(options?.dir) !== 'rtl'
  const fromStart = startIsLeft ? gesture.first.x : width - gesture.first.x
  const offset = edge === 'end' ? width - fromStart : fromStart
  if (offset < 0 || offset > size) return null

  const swipe = classifySwipe(points, options)
  if (!swipe || swipe.axis !== 'x') return null

  // Away from the edge: from `start` toward the end edge, from `end` toward
  // the start edge.
  const inward: SwipePhysical = (edge === 'start') === startIsLeft ? 'right' : 'left'
  if (swipe.physical !== inward) return null

  return {
    axis: 'x',
    edge,
    physical: swipe.physical as 'left' | 'right',
    logical: edge,
    distance: swipe.distance,
    velocity: swipe.velocity,
  }
}

/** Options accepted by {@link useSwipe}. */
export interface UseSwipeOptions {
  /**
   * Direction to interpret gestures in. Accepts a value, ref, or getter.
   * Defaults to the direction scope `useDirection()` resolves: the nearest
   * `<RtlProvider>`, then the app-level store from `createRtl()`, else `'ltr'`.
   */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /**
   * Axis gestures are recognised on: `'x'` (default) for carousels and tabs,
   * `'y'` for vertical pagers, `'both'` for free 2D gestures. Swipes along the
   * other axis are not reported and never block scrolling.
   */
  axis?: 'x' | 'y' | 'both'
  /** Minimum travel in px. Default `24`. */
  threshold?: number
  /** Minimum speed in px/ms. Default `0.3`. */
  velocity?: number
  /** Maximum angle from the axis in degrees. Default `30`. */
  maxAngle?: number
  /** Called with the classified swipe when a gesture completes. */
  onSwipe?: (swipe: SwipeResult) => void
  /**
   * Call `preventDefault()` on moves along `axis` so the browser does not
   * scroll the surface. Default `true`. The decision is made per move, from
   * the movement of that event alone, so a vertical move that follows
   * horizontal progress is never prevented with `axis: 'x'` - and the mirror
   * for `'y'` - and page scrolling keeps working.
   */
  preventScroll?: boolean
  /** Also recognise mouse drags. Default `false` (touch and pen only). */
  mouse?: boolean
}

/** Return value of {@link useSwipe}. */
export interface UseSwipeReturn {
  /** `true` while a gesture is in progress. */
  readonly swiping: Readonly<Ref<boolean>>
  /**
   * Physical direction of the last recognised swipe, or `null` before the
   * first one. It keeps that value: a tap, a cancelled gesture, a multi-touch
   * gesture, or a swipe along the other axis does not clear it.
   */
  readonly direction: Readonly<Ref<SwipePhysical | null>>
  /**
   * Logical meaning of the last recognised swipe, or `null` before the first
   * one. Like `direction`, it is only ever replaced by a recognised swipe.
   */
  readonly logical: Readonly<Ref<SwipeLogical | null>>
  /** Live horizontal travel from the gesture start in px (`0` when idle). */
  readonly deltaX: Readonly<Ref<number>>
  /** Live vertical travel from the gesture start in px (`0` when idle). */
  readonly deltaY: Readonly<Ref<number>>
  /** The last recognised swipe, or `null`. */
  readonly lastSwipe: Readonly<Ref<SwipeResult | null>>
}

/** A pointer or touch contact, normalised across the two event families. */
interface Contact {
  id: number
  x: number
  y: number
}

function findTouch(list: TouchList | undefined, id: number | null): Touch | undefined {
  if (!list || id === null) return undefined
  for (let index = 0; index < list.length; index++) {
    const touch = list.item(index)
    if (touch && touch.identifier === id) return touch
  }
  return undefined
}

/**
 * Recognise swipe gestures on an element, in logical terms.
 *
 * Pointer Events are used when the environment has them: the pointer that
 * starts a gesture is captured with `setPointerCapture`, so the gesture keeps
 * reporting even when the finger leaves the element. Where Pointer Events are
 * missing the composable falls back to `touchstart` / `touchmove` /
 * `touchend` / `touchcancel`. Mouse pointers are ignored unless `mouse: true`
 * is set, and a second finger cancels the gesture: multi-touch belongs to the
 * browser's pinch-zoom, not to a carousel.
 *
 * `touch-action` is set on the target while it is mounted - `pan-y` for
 * `axis: 'x'`, `pan-x` for `axis: 'y'`, `none` for `axis: 'both'` - so the
 * browser keeps scrolling the axis the composable does not own, and the
 * previous inline value is restored on unmount. `preventDefault()` is only
 * ever called for moves along the configured axis, so a vertical drag on an
 * `axis: 'x'` carousel never blocks page scrolling.
 *
 * Safe during SSR: on the server no listener is attached and every ref keeps
 * its initial value.
 *
 * @example
 * const track = ref<HTMLElement | null>(null)
 * const { swiping, lastSwipe } = useSwipe(track, {
 *   axis: 'x',
 *   onSwipe: ({ logical }) => (logical === 'next' ? next() : prev()),
 * })
 */
export function useSwipe(
  target: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options: UseSwipeOptions = {},
): UseSwipeReturn {
  const swiping = ref(false)
  const direction = ref<SwipePhysical | null>(null)
  const logical = ref<SwipeLogical | null>(null)
  const deltaX = ref(0)
  const deltaY = ref(0)
  const lastSwipe = shallowRef<SwipeResult | null>(null)

  // The direction scope is resolved the way `useDirection()` resolves it - the
  // nearest `<RtlProvider>`, then the app-level store from `createRtl()` - but
  // straight from the exported injection keys, so a bundle that only needs one
  // gesture does not pull in the whole direction state factory. It is read
  // here, while `inject()` is still inside setup, and the reactive `dir` ref is
  // read again whenever a gesture ends.
  const scope = hasInjectionContext()
    ? inject(directionScopeKey, null) ?? inject(rtlInstanceKey, null)
    : null

  const axis = options.axis ?? 'x'
  const preventScroll = options.preventScroll ?? true
  const allowMouse = options.mouse ?? false

  const resetLive = (): void => {
    swiping.value = false
    deltaX.value = 0
    deltaY.value = 0
  }

  const attach = (el: HTMLElement): (() => void) => {
    let points: SwipePoint[] = []
    let active: number | null = null
    let ignored = false
    const pointers = new Set<number>()

    const sample = (contact: Contact, event: Event): SwipePoint => ({
      x: contact.x,
      y: contact.y,
      t: Number.isFinite(event.timeStamp) ? event.timeStamp : Date.now(),
    })

    /**
     * Decided per move, from the movement of this event alone (current point
     * minus the previous one), so a vertical move that follows horizontal
     * progress is never blocked on `axis: 'x'`, and the mirror for `'y'`. A
     * diagonal tie is left to the browser.
     */
    const shouldPrevent = (dx: number, dy: number): boolean => {
      if (!preventScroll) return false
      if (axis === 'both') return true
      const absX = Math.abs(dx)
      const absY = Math.abs(dy)
      return axis === 'x' ? absX > absY : absY > absX
    }

    const track = (contact: Contact, event: Event): void => {
      const point = sample(contact, event)
      points.push(point)
      const origin = points[0]!
      deltaX.value = point.x - origin.x
      deltaY.value = point.y - origin.y
    }

    /** Drop the gesture in progress; `ignored` keeps it dropped until clear. */
    const drop = (): void => {
      ignored = true
      active = null
      points = []
      resetLive()
    }

    const begin = (contact: Contact, event: Event, contacts: number): void => {
      if (contacts > 1 || ignored || active !== null) {
        drop()
        return
      }
      active = contact.id
      points = [sample(contact, event)]
      swiping.value = true
      deltaX.value = 0
      deltaY.value = 0
    }

    const move = (contact: Contact | undefined, event: Event, contacts: number): void => {
      if (contacts > 1) {
        drop()
        return
      }
      if (ignored || !contact || contact.id !== active) return
      const previous = points[points.length - 1]!
      track(contact, event)
      if (shouldPrevent(contact.x - previous.x, contact.y - previous.y)) event.preventDefault()
    }

    const end = (contact: Contact | undefined, event: Event, remaining: number, cancelled: boolean): void => {
      if (remaining === 0) ignored = false
      if (!contact || contact.id !== active) return
      active = null
      if (cancelled || remaining > 0) {
        // A cancelled gesture, or one that ends while another contact is still
        // down, is never reported.
        points = []
        resetLive()
        return
      }
      track(contact, event)
      const result = classifySwipe(points, {
        dir: toValue(options.dir) ?? scope?.dir.value ?? 'ltr',
        threshold: options.threshold,
        velocity: options.velocity,
        maxAngle: options.maxAngle,
      })
      points = []
      resetLive()
      if (!result || (axis !== 'both' && result.axis !== axis)) return
      direction.value = result.physical
      logical.value = result.logical
      lastSwipe.value = result
      options.onSwipe?.(result)
    }

    const pointerOf = (event: PointerEvent): Contact => ({ id: event.pointerId, x: event.clientX, y: event.clientY })

    const onPointerDown = (event: PointerEvent): void => {
      if (event.pointerType === 'mouse' && (!allowMouse || event.button !== 0)) return
      pointers.add(event.pointerId)
      begin(pointerOf(event), event, pointers.size)
      if (active !== event.pointerId) return
      try {
        el.setPointerCapture(event.pointerId)
      }
      catch {
        // Not capturable (detached target, synthetic event): keep listening.
      }
    }

    const onPointerMove = (event: PointerEvent): void => {
      move(pointerOf(event), event, pointers.size)
    }

    const onPointerUp = (event: PointerEvent): void => {
      pointers.delete(event.pointerId)
      end(pointerOf(event), event, pointers.size, false)
    }

    const onPointerCancel = (event: PointerEvent): void => {
      pointers.delete(event.pointerId)
      end(pointerOf(event), event, pointers.size, true)
    }

    const touchOf = (touch: Touch): Contact => ({ id: touch.identifier, x: touch.clientX, y: touch.clientY })

    const onTouchStart = (event: TouchEvent): void => {
      const touch = event.changedTouches.item(0) ?? event.touches.item(0)
      if (touch) begin(touchOf(touch), event, event.touches.length)
    }

    const onTouchMove = (event: TouchEvent): void => {
      const touch = findTouch(event.changedTouches, active) ?? findTouch(event.touches, active)
      move(touch && touchOf(touch), event, event.touches.length)
    }

    const onTouchEnd = (event: TouchEvent): void => {
      const touch = findTouch(event.changedTouches, active)
      end(touch && touchOf(touch), event, event.touches.length, false)
    }

    const onTouchCancel = (event: TouchEvent): void => {
      const touch = findTouch(event.changedTouches, active)
      end(touch && touchOf(touch), event, event.touches.length, true)
    }

    // Read through `?? ''` because a runtime without CSSOM support for
    // `touch-action` reports `undefined` rather than an empty string.
    const previousTouchAction = el.style.touchAction ?? ''
    el.style.touchAction = axis === 'y' ? 'pan-x' : axis === 'both' ? 'none' : 'pan-y'

    const names = typeof globalThis.PointerEvent === 'function'
      ? ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const
      : ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const
    const handlers = typeof globalThis.PointerEvent === 'function'
      ? [onPointerDown, onPointerMove, onPointerUp, onPointerCancel]
      : [onTouchStart, onTouchMove, onTouchEnd, onTouchCancel]

    for (const [index, name] of names.entries()) {
      el.addEventListener(name, handlers[index] as EventListener, { passive: false })
    }

    return () => {
      for (const [index, name] of names.entries()) el.removeEventListener(name, handlers[index] as EventListener)
      if (active !== null && names[0] === 'pointerdown') {
        try {
          el.releasePointerCapture?.(active)
        }
        catch {
          // Capture was never taken; nothing to release.
        }
      }
      active = null
      points = []
      ignored = false
      pointers.clear()
      el.style.touchAction = previousTouchAction
      resetLive()
    }
  }

  if (isClient) {
    watch(
      () => toValue(target),
      (el, _previous, onCleanup) => {
        if (!el) return
        onCleanup(attach(el))
      },
      { immediate: true },
    )
  }

  return { swiping, direction, logical, deltaX, deltaY, lastSwipe }
}
