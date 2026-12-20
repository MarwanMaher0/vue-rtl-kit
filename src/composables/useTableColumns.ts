import type { ComputedRef, CSSProperties, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentScope, hasInjectionContext, inject, onScopeDispose, readonly, ref, toValue, watch } from 'vue'
import { directionScopeKey } from '../keys'
import { COLUMN_BIG_STEP, COLUMN_MAX, COLUMN_MIN, COLUMN_STEP, fitColumns, pinOffsets, resizeColumn, resizeKeyboard } from '../tablecolumns'
import type { FitColumnsOptions, PinnedColumns } from '../tablecolumns'
import type { Direction } from '../types'

/** Options for {@link useTableColumns}. */
export interface UseTableColumnsOptions {
  /** Writable ref holding every column's width in pixels, in DOM order. */
  widths: Ref<number[]>
  /** Column indices pinned to an edge; defaults to no pins. */
  pinned?: MaybeRefOrGetter<PinnedColumns | undefined>
  /** Writing direction of the table; defaults to the nearest `<RtlProvider>` / `createRtl()` scope, then `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Smallest width. Default `48`. */
  min?: MaybeRefOrGetter<number>
  /** Largest width. Default `600`. */
  max?: MaybeRefOrGetter<number>
  /** Arrow-key step in pixels. Default `8`. */
  step?: MaybeRefOrGetter<number>
  /** PageUp/PageDown step in pixels. Default `32`. */
  bigStep?: MaybeRefOrGetter<number>
  /** Accessible name of the handle of column `index`. Default `Column ${index + 1}`. */
  label?: (index: number) => string
  /** Called with the committed width and index after a drag ends, a keyboard move, or a reset. */
  onCommit?: (width: number, index: number) => void
}

/** Which row group a cell is in: pinned header cells get a higher `z-index` than pinned body cells. */
export type ColumnPart = 'header' | 'body'

/** Style for the cells of one column: its width and, when pinned, the sticky insets. */
export type ColumnStyle = CSSProperties & { position?: 'static' | 'sticky' }

/** Attributes and listeners to bind to the resize handle of one column (`v-bind="handleProps(i)"`). */
export interface ColumnHandleProps {
  role: 'separator'
  tabindex: 0
  /** Current width, clamped to the bounds; omitted when `NaN`. */
  'aria-valuenow'?: number
  'aria-valuemin': number
  /** Omitted when `max` is not finite. */
  'aria-valuemax'?: number
  'aria-orientation': 'vertical'
  'aria-label': string
  /** The column the handle resizes. */
  'data-column': number
  /** `touch-action: none` keeps touch drags from scrolling. */
  style: CSSProperties
  onPointerdown: (event: PointerEvent) => void
  onPointermove: (event: PointerEvent) => void
  onPointerup: (event: PointerEvent) => void
  onPointercancel: (event: PointerEvent) => void
  onLostpointercapture: (event: PointerEvent) => void
  onKeydown: (event: KeyboardEvent) => void
  onDblclick: (event: MouseEvent) => void
}

/** Return value of {@link useTableColumns}. */
export interface UseTableColumnsReturn {
  /** Style for every cell of column `index`; pinned columns stick at their edge. */
  styles: (index: number, part?: ColumnPart) => ColumnStyle
  /** Role, tabindex, ARIA value attributes and every pointer/keyboard listener for the handle of column `index`. */
  handleProps: (index: number) => ColumnHandleProps
  /** Restore the widths the composable was created with, clamped to the bounds; only column `index` when given. */
  reset: (index?: number) => void
  /** Shrink the widest columns until they fit `container` pixels (`fitColumns`), write and return the widths. */
  fit: (container: number, options?: FitColumnsOptions) => number[]
  /** Index of the column being dragged, or `null`. */
  dragging: Readonly<Ref<number | null>>
  /** Resolved writing direction. */
  dir: ComputedRef<Direction>
}

/**
 * Column widths, pinned columns and resize handles for a table that follows
 * the reading direction.
 *
 * Spread `styles(i, 'header')` onto the `th` and `styles(i)` onto the `td` of column `i`: it carries the width
 * and, for a pinned column, a `z-index` (header above body) and the logical `position: sticky` insets that keep it
 * at its edge while the table scrolls — the inline start, which is the right
 * edge in RTL. Bind `handleProps(i)` to the handle element inside the header
 * cell. Pointer drags use `setPointerCapture`, so mouse, touch and pen moves
 * keep reaching the handle outside its box, and a drag toward the inline end
 * grows the column: right in LTR, left in RTL. Arrow keys mirror the same
 * way, PageUp/PageDown use `bigStep`, Home/End jump to the bounds, and a
 * double-click resets that column. A direction change mid-drag re-anchors at
 * the current width instead of jumping.
 *
 * SSR-safe: setup touches no DOM, and every listener is bound through Vue, so
 * unmounting removes all of them; an active drag is also ended when the
 * enclosing effect scope is disposed.
 *
 * @example
 * const widths = ref([160, 120, 240])
 * const { styles, handleProps } = useTableColumns({ widths, pinned: { start: [0] } })
 * // <th :style="styles(0, 'header')"><span v-bind="handleProps(0)" /></th>
 */
export function useTableColumns(options: UseTableColumnsOptions): UseTableColumnsReturn {
  // Inject the scope key directly (as useSplitter does) so importing the
  // table helpers never pulls in the locale-resolution machinery.
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const dir = computed<Direction>(() => toValue(options.dir) ?? context?.dir.value ?? 'ltr')
  const bounds = (): { min: number, max: number } => {
    const min = toValue(options.min) ?? COLUMN_MIN
    const max = toValue(options.max) ?? COLUMN_MAX
    const lo = Number.isNaN(min) ? COLUMN_MIN : min
    const hi = Number.isNaN(max) ? COLUMN_MAX : max
    return lo > hi ? { min: hi, max: lo } : { min: lo, max: hi }
  }
  const steps = (): { step: number, bigStep: number } => ({
    step: toValue(options.step) ?? COLUMN_STEP,
    bigStep: toValue(options.bigStep) ?? COLUMN_BIG_STEP,
  })
  const labelOf = (index: number): string => options.label?.(index) || `Column ${index + 1}`

  // Read clamped so an out-of-bounds model renders inside the bounds on
  // mount; the model itself only changes when the user interacts.
  const clamped = computed(() => {
    const { min, max } = bounds()
    return options.widths.value.map(width => resizeColumn(width, { startX: 0, currentX: 0, min, max }))
  })
  const offsets = computed(() => pinOffsets(clamped.value, toValue(options.pinned), dir.value))

  function write(index: number, width: number, commit: boolean): void {
    if (index < 0 || index >= options.widths.value.length) return
    const next = options.widths.value.slice()
    next[index] = width
    options.widths.value = next
    if (commit) options.onCommit?.(width, index)
  }

  const dragging = ref<number | null>(null)
  const initial = options.widths.value.slice()
  let pointerId: number | null = null
  let captureTarget: Element | null = null
  let anchor = 0
  let anchorWidth = 0
  let lastX = 0

  function endDrag(commit: boolean): void {
    if (dragging.value === null) return
    const index = dragging.value
    dragging.value = null
    const target = captureTarget
    const id = pointerId
    captureTarget = null
    pointerId = null
    if (target && id !== null && typeof target.releasePointerCapture === 'function') {
      try {
        if (typeof target.hasPointerCapture !== 'function' || target.hasPointerCapture(id)) {
          target.releasePointerCapture(id)
        }
      }
      catch { /* capture already released */ }
    }
    if (commit) options.onCommit?.(clamped.value[index]!, index)
  }

  function applyPointer(event: PointerEvent, index: number): void {
    const { min, max } = bounds()
    write(index, resizeColumn(anchorWidth, { startX: anchor, currentX: event.clientX, dir: dir.value, min, max }), false)
  }

  // A direction flip mid-drag must not reinterpret the movement so far: keep
  // the current width and measure new movement from here.
  watch(dir, () => {
    if (dragging.value === null) return
    anchorWidth = clamped.value[dragging.value]!
    anchor = lastX
  })

  function handleProps(index: number): ColumnHandleProps {
    const { min, max } = bounds()
    const width = clamped.value[index]
    const mine = (event: PointerEvent): boolean => dragging.value === index && event.pointerId === pointerId
    return {
      role: 'separator',
      tabindex: 0,
      ...(width !== undefined && !Number.isNaN(width) ? { 'aria-valuenow': width } : {}),
      'aria-valuemin': min,
      ...(Number.isFinite(max) ? { 'aria-valuemax': max } : {}),
      'aria-orientation': 'vertical',
      'aria-label': labelOf(index),
      'data-column': index,
      style: { touchAction: 'none', userSelect: 'none', cursor: 'col-resize' },
      onPointerdown(event) {
        if (dragging.value !== null || event.button !== 0) return
        pointerId = event.pointerId
        anchor = lastX = event.clientX
        // Anchor at the clamped width so an out-of-bounds model drags from
        // what is actually rendered.
        anchorWidth = clamped.value[index] ?? Number.NaN
        dragging.value = index
        captureTarget = event.currentTarget as Element | null
        if (captureTarget && typeof captureTarget.setPointerCapture === 'function') {
          try {
            captureTarget.setPointerCapture(event.pointerId)
          }
          catch { /* pointer capture unsupported; moves still reach the element */ }
        }
      },
      onPointermove(event) {
        if (!mine(event)) return
        lastX = event.clientX
        applyPointer(event, index)
      },
      onPointerup(event) {
        if (!mine(event)) return
        applyPointer(event, index)
        endDrag(true)
      },
      onPointercancel(event) {
        if (mine(event)) endDrag(false)
      },
      onLostpointercapture(event) {
        if (mine(event)) endDrag(true)
      },
      onKeydown(event) {
        if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return
        const { step, bigStep } = steps()
        const next = resizeKeyboard(event.key, {
          width: clamped.value[index] ?? Number.NaN,
          dir: dir.value,
          step,
          bigStep,
          ...bounds(),
        })
        if (next === null) return
        event.preventDefault()
        if (next !== options.widths.value[index]) write(index, next, true)
      },
      onDblclick(event) {
        event.preventDefault()
        reset(index)
      },
    }
  }

  function reset(index?: number): void {
    const { min, max } = bounds()
    const restore = (at: number): number | null => {
      if (at < 0 || at >= options.widths.value.length || at >= initial.length) return null
      const next = resizeColumn(initial[at]!, { startX: 0, currentX: 0, min, max })
      return next === options.widths.value[at] ? null : next
    }
    if (index === undefined) {
      const next = options.widths.value.slice()
      let changed = false
      for (let at = 0; at < next.length; at++) {
        const width = restore(at)
        if (width !== null) {
          next[at] = width
          changed = true
          options.onCommit?.(width, at)
        }
      }
      if (changed) options.widths.value = next
    }
    else {
      const next = restore(index)
      if (next !== null) write(index, next, true)
    }
  }

  function fit(container: number, fitOptions?: FitColumnsOptions): number[] {
    const next = fitColumns(clamped.value, container, fitOptions)
    options.widths.value = next
    return next
  }

  if (getCurrentScope()) onScopeDispose(() => endDrag(false))

  function styles(index: number, part: ColumnPart = 'body'): ColumnStyle {
    const width = clamped.value[index]
    const offset = offsets.value[index]
    const style: ColumnStyle = {}
    if (width !== undefined && !Number.isNaN(width)) style.inlineSize = `${width}px`
    // A pinned cell needs a z-index of its own: without one, a later positioned cell (a
    // `position: relative` header cell that hosts a resize handle) paints over it while it scrolls.
    return offset?.position === 'sticky' ? { ...offset, zIndex: part === 'header' ? 2 : 1, ...style } : style
  }

  return { styles, handleProps, reset, fit, dragging: readonly(dragging), dir }
}
