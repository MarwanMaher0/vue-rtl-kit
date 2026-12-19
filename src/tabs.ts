/**
 * Pure, Vue-free, DOM-free helpers for RTL-aware WAI-ARIA tab lists:
 * keyboard navigation, active-tab indicator geometry, scroll-into-view targets,
 * and linked tab/tabpanel ARIA attributes.
 */
import type { Direction } from './types'

/** Axis of a tab list. */
export type TabOrientation = 'horizontal' | 'vertical'

/** Selection mode when moving focus with arrow, `Home`, or `End` keys. */
export type TabActivation = 'auto' | 'manual'

/**
 * Disabled tabs specification: a list or set of disabled 0-based indices
 * (e.g. `[1, 3]`), or a boolean mask by index (e.g. `[false, true]`).
 */
export type TabDisabled = readonly number[] | readonly boolean[] | ReadonlySet<number>

/** Options for {@link tabKeyboard}. */
export interface TabKeyboardOptions {
  /** Current focused or active 0-based tab index. */
  index: number
  /** Total number of tabs. */
  count: number
  /** Layout direction (`'ltr'` or `'rtl'`). */
  dir: Direction
  /** Axis of the tab list. Default `'horizontal'`. */
  orientation?: TabOrientation
  /** Whether arrow/`Home`/`End` keys also activate the tab (`'auto'`) or only move focus (`'manual'`). Default `'auto'`. */
  activation?: TabActivation
  /** Disabled 0-based tab indices or boolean mask. Default `[]`. */
  disabled?: TabDisabled
}

/** Result returned by {@link tabKeyboard}. */
export interface TabKeyboardResult {
  /** Next focused 0-based tab index, or `-1` when empty or every tab is disabled. */
  index: number
  /** Whether the tab at `index` should become the active tab. */
  activate: boolean
}

/** Minimal horizontal box geometry (compatible with `DOMRect` from `getBoundingClientRect()`). */
export interface TabRect {
  readonly left: number
  readonly width: number
}

/** Options for {@link tabIndicator}. */
export interface TabIndicatorOptions {
  /** Layout direction (`'ltr'` or `'rtl'`). */
  dir: Direction
  /** Bounding rect of the indicator's positioning container. */
  container: TabRect
}

/** Logical inline position and size returned by {@link tabIndicator}. */
export interface TabIndicatorPosition {
  /** Distance in pixels from the container's inline-start edge (left in LTR, right in RTL). */
  insetInlineStart: number
  /** Width in pixels of the active tab (`0` when no active tab can be measured). */
  inlineSize: number
}

/** Options for {@link tabScrollTarget}. */
export interface TabScrollTargetOptions {
  /** Layout direction (`'ltr'` or `'rtl'`). */
  dir: Direction
  /** Visible viewport rect (`{ left, width }`) or numeric viewport width in pixels. */
  viewport: TabRect | number
  /** Current logical scroll offset in pixels (`0` at inline-start, increasing toward inline-end). */
  scrollStart: number
  /** Minimum breathing room in pixels kept around the active tab. Default `16`. */
  padding?: number
}

/** Options for {@link tabAria}. */
export interface TabAriaOptions {
  /** Base ID prefix for the tab set (default `'rtl-tabs'`), producing `${id}-tab-${index}` and `${id}-panel-${index}`. */
  id?: string
  /** 0-based tab index. */
  index: number
  /** Whether this tab is currently selected. */
  selected: boolean
  /** Optional explicit `id` for the controlled tabpanel (defaults to `${id}-panel-${index}`). */
  panelId?: string
}

/** WAI-ARIA attributes for a `[role="tab"]` element. */
export interface TabAriaTabProps {
  role: 'tab'
  id: string
  'aria-selected': 'true' | 'false'
  'aria-controls': string
  tabindex: 0 | -1
}

/** WAI-ARIA attributes for a `[role="tabpanel"]` element. */
export interface TabAriaPanelProps {
  role: 'tabpanel'
  id: string
  'aria-labelledby': string
  hidden: boolean
}

/** Linked tab and tabpanel attributes returned by {@link tabAria}. */
export interface TabAriaResult {
  tabProps: TabAriaTabProps
  panelProps: TabAriaPanelProps
}

const isFin = Number.isFinite
const clamp0 = (v: number): number => (v > 0 ? v : 0)

function measureRect(
  rects: readonly TabRect[],
  i: number,
  dir: Direction,
  c: TabRect,
): [number, number] | undefined {
  const r = (i | 0) === i ? rects[i] : undefined
  if (r && isFin(r.left + r.width + c.left + c.width)) {
    const w = clamp0(r.width)
    return [(dir === 'rtl' ? c.left + c.width - r.left - w : r.left - c.left) || 0, w]
  }
}

/** @internal */
export function isTabDisabled(index: number, disabled?: TabDisabled): boolean {
  return !!disabled && (
    'has' in disabled
      ? disabled.has(index)
      : typeof disabled[0] === 'boolean'
        ? !!disabled[index]
        : (disabled as readonly number[]).includes(index)
  )
}

/** @internal */
export function runTabKey(
  key: string,
  { index, count, dir, orientation, activation, disabled }: TabKeyboardOptions,
): [number, boolean, boolean] {
  const n = count > 0 && isFin(count) ? count | 0 : 0
  if (!n) return [-1, false, false]

  const find = (start: number, step: number): number => {
    for (let k = 0; k < n; k++) {
      const c = (((start + k * step) % n) + n) % n
      if (!isTabDisabled(c, disabled)) return c
    }
    return -1
  }

  const cur = isFin(index) ? index | 0 : -1
  const ok = cur >= 0 && cur < n

  if (key === 'Enter' || key === ' ') {
    return ok && !isTabDisabled(cur, disabled) ? [cur, true, true] : [-1, false, true]
  }

  const step = (orientation === 'vertical'
    ? (key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0)
    : (key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0) * (dir === 'rtl' ? -1 : 1)
  ) as 1 | -1 | 0

  if (!step && key !== 'Home' && key !== 'End') {
    return [ok && find(0, 1) >= 0 ? cur : -1, false, false]
  }

  const next = key === 'Home'
    ? find(0, 1)
    : key === 'End'
      ? find(n - 1, -1)
      : find(ok ? cur + step : (step > 0 ? 0 : n - 1), step)
  return [next, next >= 0 && activation !== 'manual', true]
}

/** @internal */
export function clampTab(raw: number, n: number, disabled?: TabDisabled): number {
  const i = isFin(raw) ? raw | 0 : 0
  return runTabKey(i <= 0 ? 'Home' : i >= n ? 'End' : 'ArrowRight', {
    index: i - 1,
    count: n,
    dir: 'ltr',
    disabled,
  })[0]
}

/**
 * Resolve keyboard navigation for a WAI-ARIA tab list.
 *
 * - In `'horizontal'` orientation, `ArrowRight` moves toward inline-end (`+1`)
 *   in `'ltr'` and toward inline-start (`-1`, previous) in `'rtl'`; `ArrowLeft`
 *   does the exact mirror (`+1` next in `'rtl'`, `-1` previous in `'ltr'`).
 * - In `'vertical'` orientation, only `ArrowDown` (`+1`) and `ArrowUp` (`-1`)
 *   move focus; horizontal arrows are ignored.
 * - `Home` and `End` jump to the first and last enabled tabs.
 * - `Enter` and `' '` activate the current enabled tab (for `'manual'` mode).
 * - Disabled tabs are skipped with wrap-around; empty or all-disabled lists
 *   return `{ index: -1, activate: false }`.
 */
export function tabKeyboard(key: string, options: TabKeyboardOptions): TabKeyboardResult {
  const [index, activate] = runTabKey(key, options)
  return { index, activate }
}

/**
 * Compute logical `{ insetInlineStart, inlineSize }` indicator coordinates in
 * pixels for `activeIndex`, measured from the container's inline-start edge
 * (`left` in LTR, `left + width` right edge in RTL).
 */
export function tabIndicator(
  rects: readonly TabRect[],
  activeIndex: number,
  { dir, container }: TabIndicatorOptions,
): TabIndicatorPosition {
  const m = measureRect(rects, activeIndex, dir, container)
  return { insetInlineStart: m ? m[0] : 0, inlineSize: m ? m[1] : 0 }
}

/**
 * Compute the logical inline scroll offset (`>= 0` from the inline-start edge)
 * that brings the active tab fully into view with `padding` pixels of clearance.
 */
export function tabScrollTarget(
  rects: readonly TabRect[],
  activeIndex: number,
  { dir, viewport, scrollStart, padding }: TabScrollTargetOptions,
): number {
  const s = isFin(scrollStart) ? clamp0(scrollStart) : 0
  const vp = typeof viewport === 'number' ? { left: 0, width: viewport } : viewport
  const m = vp.width > 0 && measureRect(rects, activeIndex, dir, vp)
  if (!m) return s

  const pad = Math.min(isFin(padding as number) ? clamp0(padding as number) : 16, vp.width / 2)
  const tabStart = s + m[0]

  if (m[1] >= vp.width - 2 * pad || tabStart - pad < s) return clamp0(tabStart - pad)
  if (tabStart + m[1] + pad > s + vp.width) return clamp0(tabStart + m[1] + pad - vp.width)
  return s
}

/**
 * Build linked WAI-ARIA attributes for a tab (`role="tab"`) and its controlled
 * panel (`role="tabpanel"`).
 */
export function tabAria({ id, index, selected, panelId }: TabAriaOptions): TabAriaResult {
  const base = id || 'rtl-tabs'
  const tabId = `${base}-tab-${index}`
  const resolvedPanelId = panelId === undefined ? `${base}-panel-${index}` : panelId
  return {
    tabProps: {
      role: 'tab',
      id: tabId,
      'aria-selected': `${selected}`,
      'aria-controls': resolvedPanelId,
      tabindex: selected ? 0 : -1,
    },
    panelProps: {
      role: 'tabpanel',
      id: resolvedPanelId,
      'aria-labelledby': tabId,
      hidden: !selected,
    },
  }
}
