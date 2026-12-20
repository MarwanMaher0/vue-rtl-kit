/**
 * Pure, Vue-free, DOM-free rules for an RTL-aware toggle switch: where the
 * thumb sits, what a drag release means, which keys toggle or set it, and the
 * ARIA attributes of a `role="switch"` control.
 */
import type { Direction } from './types'

/** Pixels a thumb travels between off and on when `travel` is omitted. */
export const SWITCH_TRAVEL = 20

/** Options for {@link switchThumbOffset}. */
export interface SwitchOffsetOptions {
  /** Thumb travel in pixels between off and on. Default `20`. */
  travel?: number
}

/** Alias for {@link SwitchOffsetOptions}. */
export type SwitchThumbOffsetOptions = SwitchOffsetOptions

/** Options for {@link switchDragEnd}. */
export interface SwitchDragEndOptions {
  /** Horizontal pointer position where the drag started, in CSS pixels. */
  startX: number
  /** Horizontal pointer position where the drag ended, in CSS pixels. */
  currentX: number
  /** Layout direction; defaults to `'ltr'`. */
  dir?: Direction
  /** Thumb travel in pixels between off and on. Default `20`. */
  travel?: number
  /** Checked state before the drag started. */
  checked: boolean
}

/** Alias for {@link SwitchDragEndOptions}. */
export type SwitchDragOptions = SwitchDragEndOptions

/** Options for {@link switchKeyboard}. */
export interface SwitchKeyboardOptions {
  checked: boolean
  /** Layout direction; defaults to `'ltr'`. */
  dir?: Direction
}

/** Options for {@link switchAria}. */
export interface SwitchAriaOptions {
  /** Accessible name of the switch. Omitted when absent. */
  label?: string
  /** Mark the switch unavailable. */
  disabled?: boolean
  /** Mark the switch read-only. */
  readOnly?: boolean
}

/** Ready-to-bind attributes for a `role="switch"` element. */
export interface SwitchAria {
  role: 'switch'
  'aria-checked': 'true' | 'false'
  'aria-label'?: string
  'aria-disabled'?: 'true'
  'aria-readonly'?: 'true'
}

function distanceOf(travel: number | undefined): number {
  return Number.isFinite(travel) ? Math.max(0, travel!) : SWITCH_TRAVEL
}

/**
 * Physical X translation of the thumb. The thumb rests at the inline start
 * (left in LTR, right in RTL), so checked moves it toward the inline end:
 * `+travel` in LTR and `-travel` in RTL. Unchecked is always `0`.
 */
export function switchThumbOffset(
  checked: boolean,
  dir: Direction = 'ltr',
  { travel }: SwitchOffsetOptions = {},
): number {
  if (!checked) return 0
  const distance = distanceOf(travel)
  if (distance === 0) return 0
  return dir === 'rtl' ? -distance : distance
}

/**
 * Resolve the checked state when a pointer drag ends.
 *
 * Dragging toward the inline end (right in LTR, left in RTL) by at least half
 * the thumb travel turns the switch on; dragging the other way by that much
 * turns it off. A shorter drag, or one that is not a number, keeps the state
 * it started with.
 */
export function switchDragEnd({
  startX,
  currentX,
  dir = 'ltr',
  travel,
  checked,
}: SwitchDragEndOptions): boolean {
  const delta = currentX - startX
  if (!Number.isFinite(delta)) return checked
  const towardEnd = dir === 'rtl' ? -delta : delta
  const threshold = distanceOf(travel) / 2
  if (towardEnd >= threshold && towardEnd > 0) return true
  if (-towardEnd >= threshold && towardEnd < 0) return false
  return checked
}

/**
 * Resolve a key press on a switch to its new checked state, or `null` when
 * the key is not handled. Space and Enter toggle. The horizontal arrow that
 * points toward the inline end turns the switch on and the other turns it off,
 * so ArrowRight turns it on in LTR and off in RTL.
 */
export function switchKeyboard(
  key: string,
  { checked, dir = 'ltr' }: SwitchKeyboardOptions,
): boolean | null {
  switch (key) {
    case ' ':
    case 'Space':
    case 'Spacebar':
    case 'Enter':
      return !checked
    case 'ArrowRight':
      return dir !== 'rtl'
    case 'ArrowLeft':
      return dir === 'rtl'
    default:
      return null
  }
}

/**
 * Build the attributes of a `role="switch"` control. `aria-checked` is always
 * `'true'` or `'false'`; `aria-label`, `aria-disabled`, and `aria-readonly`
 * are present only when supplied.
 */
export function switchAria(
  checked: boolean,
  { label, disabled = false, readOnly = false }: SwitchAriaOptions = {},
): SwitchAria {
  const attrs: SwitchAria = {
    role: 'switch',
    'aria-checked': checked ? 'true' : 'false',
  }
  if (label !== undefined) attrs['aria-label'] = label
  if (disabled) attrs['aria-disabled'] = 'true'
  if (readOnly) attrs['aria-readonly'] = 'true'
  return attrs
}
