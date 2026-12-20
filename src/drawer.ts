/**
 * Direction-aware drawer and sheet geometry, swipe dismissal, edge-swipe
 * zones, focus-trap cycling, and scrollbar-gutter lock helpers. Pure and
 * Vue-free: imports only shared types.
 */
import type { Direction } from './types'

/** Logical edge a drawer or sheet attaches to. */
export type DrawerSide = 'start' | 'end' | 'top' | 'bottom'

/** Physical viewport edge resolved from a logical side and direction. */
export type DrawerPhysicalSide = 'left' | 'right' | 'top' | 'bottom'

/**
 * Physical axis sign for the off-screen entrance and closing swipe:
 * `-1` for `'left'` or `'top'`, `1` for `'right'` or `'bottom'`.
 */
export type DrawerEnterSign = -1 | 1

/**
 * Logical CSS inset values for a fixed drawer panel, ready to spread into a
 * style object. Contains no physical `top`/`right`/`bottom`/`left` properties.
 */
export interface DrawerInsets {
  insetBlock: '0' | '0 auto' | 'auto 0'
  insetInline: '0' | '0 auto' | 'auto 0'
}

export interface DrawerPlacement {
  /** Resolved physical edge: `'start'` is `'right'` in RTL and `'left'` in LTR. */
  physical: DrawerPhysicalSide
  /** Logical insets pinning the panel to its edge and spanning the cross axis. */
  insets: DrawerInsets
  /** Sign along the slide axis where the panel sits off-screen (`-1` or `1`). */
  enterSign: DrawerEnterSign
}

/**
 * Resolve a logical drawer side and reading direction to its physical edge,
 * logical CSS insets, and off-screen entrance sign. `'start'` sits at the
 * right edge in RTL and the left edge in LTR; unknown sides fall back to `'start'`.
 */
export function drawerPlacement(side: DrawerSide = 'start', dir: Direction = 'ltr'): DrawerPlacement {
  if (side === 'top') {
    return {
      physical: 'top',
      insets: { insetBlock: '0 auto', insetInline: '0' },
      enterSign: -1,
    }
  }
  if (side === 'bottom') {
    return {
      physical: 'bottom',
      insets: { insetBlock: 'auto 0', insetInline: '0' },
      enterSign: 1,
    }
  }
  const end = side === 'end'
  const right = end !== (dir === 'rtl')
  return {
    physical: right ? 'right' : 'left',
    insets: {
      insetBlock: '0',
      insetInline: end ? 'auto 0' : '0 auto',
    },
    enterSign: right ? 1 : -1,
  }
}

export interface DrawerGestureInput {
  /** Horizontal pointer displacement in pixels (positive to the right). */
  dx: number
  /** Vertical pointer displacement in pixels (positive downward). */
  dy: number
  /** Signed release velocity along the swipe axis in px/ms (positive to the right or downward). */
  velocity: number
  /** Panel size along the swipe axis in pixels (width for start/end, height for top/bottom). */
  size: number
  /** Logical drawer side. Default `'start'`. */
  side?: DrawerSide
  /** Reading direction. Default `'ltr'`. */
  dir?: Direction
}

export interface DrawerGestureOptions {
  /** Fraction of `size` the drawer must travel toward its edge to close. Default `0.4`. */
  threshold?: number
  /** Minimum release velocity (px/ms) toward the edge to close on a flick. Default `0.5`. */
  minVelocity?: number
}

export type DrawerGestureResult = 'close' | 'stay'

/**
 * Decide whether a release gesture closes the drawer or snaps it back.
 * Travel is measured toward the drawer's closing edge (which mirrors in RTL
 * for `'start'` and `'end'`); perpendicular drags and drags away from the edge
 * always stay open.
 */
export function drawerGesture(
  input: DrawerGestureInput,
  options: DrawerGestureOptions = {},
): DrawerGestureResult {
  const { physical, enterSign } = drawerPlacement(input.side, input.dir)
  const horizontal = physical === 'left' || physical === 'right'
  const primary = horizontal ? input.dx : input.dy
  const cross = horizontal ? input.dy : input.dx
  const travel = primary * enterSign
  if (!(travel > 0) || !(Math.abs(primary) >= Math.abs(cross))) return 'stay'
  const threshold = options.threshold! >= 0 ? options.threshold! : 0.4
  const minVelocity = options.minVelocity! >= 0 ? options.minVelocity! : 0.5
  if (input.size > 0 && travel / input.size >= threshold) return 'close'
  // The sign matters: a flick back toward the open side never closes the drawer.
  if (input.velocity * enterSign >= minVelocity) return 'close'
  return 'stay'
}

export interface DrawerEdgeZoneOptions {
  /** Edge capture width in pixels. Default `24`; `NaN` or a value that is not positive matches nothing. */
  size?: number
}

/**
 * Return `true` when `clientX` falls within the edge zone where a swipe to
 * open the drawer may begin. Mirrors in RTL for `'start'` and `'end'`, and
 * returns `false` for `'top'`, `'bottom'`, or out-of-bounds coordinates.
 */
export function drawerEdgeZone(
  clientX: number,
  viewportWidth: number,
  side: DrawerSide = 'start',
  dir: Direction = 'ltr',
  options: DrawerEdgeZoneOptions = {},
): boolean {
  const { physical } = drawerPlacement(side, dir)
  if (physical === 'top' || physical === 'bottom') return false
  const zone = options.size === undefined ? 24 : options.size
  if (!(zone > 0) || !(viewportWidth > 0) || !Number.isFinite(viewportWidth) || !Number.isFinite(clientX)) {
    return false
  }
  if (clientX < 0 || clientX > viewportWidth) return false
  return physical === 'left' ? clientX <= zone : clientX >= viewportWidth - zone
}

export interface FocusTrapState {
  /** Currently focused item index, or `-1` when focus is outside the item list. */
  index: number
  /** Number of focusable items inside the trap. */
  count: number
}

/**
 * Compute the next focusable index inside a modal focus trap. Wraps at both
 * ends on `Tab` / `Shift+Tab`, returns `-1` when `count` is `0` or negative,
 * and leaves the current index unchanged for non-`Tab` keys.
 */
export function focusTrapStep(key: string, shiftKey: boolean, state: FocusTrapState): number {
  const count = Number.isFinite(state.count) ? Math.floor(state.count) : 0
  if (count <= 0) return -1
  const index = Number.isFinite(state.index) ? Math.trunc(state.index) : -1
  if (key !== 'Tab') return index >= 0 && index < count ? index : -1
  if (index < 0 || index >= count) return shiftKey ? count - 1 : 0
  return shiftKey ? (index - 1 + count) % count : (index + 1) % count
}

export interface ScrollLockInput {
  /** Viewport width including any vertical scrollbar (`window.innerWidth`). */
  innerWidth: number
  /** Layout viewport width excluding the scrollbar (`document.documentElement.clientWidth`). */
  clientWidth: number
  /** Reading direction of the locked document. Default `'ltr'`. */
  dir?: Direction
}

export interface ScrollLockInfo {
  /** Scrollbar gutter width in pixels (`>= 0`). */
  gutter: number
  /** Physical side to pad while scroll is locked (`'left'` in RTL, `'right'` in LTR). */
  side: 'left' | 'right'
}

/**
 * Compute the scrollbar gutter width and physical side to pad when locking
 * document scroll for a modal drawer, preventing horizontal layout shift.
 */
export function scrollLockInfo(input: ScrollLockInput): ScrollLockInfo {
  const diff = input.innerWidth - input.clientWidth
  return {
    gutter: Number.isFinite(diff) && diff > 0 ? diff : 0,
    side: input.dir === 'rtl' ? 'left' : 'right',
  }
}
