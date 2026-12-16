import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentScope, hasInjectionContext, inject, onScopeDispose, readonly, ref, toValue, watch } from 'vue'
import { directionScopeKey } from '../keys'
import type { SeparatorAria, SplitOrientation } from '../splitter'
import { separatorAria, snapSize, splitKeyboard, splitSize } from '../splitter'
import type { Direction } from '../types'

/** Options for {@link useSplitter}. */
export interface UseSplitOptions {
  /** Writable ref holding the start pane's size in pixels. */
  size: Ref<number>
  /** Smallest allowed size. Default `0`. */
  min?: MaybeRefOrGetter<number>
  /** Largest allowed size. Default `Infinity`. */
  max?: MaybeRefOrGetter<number>
  /** Writing direction; defaults to the nearest `<RtlProvider>` / `createRtl()` scope. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Layout axis. Default `'horizontal'`. */
  orientation?: MaybeRefOrGetter<SplitOrientation>
  /** Arrow-key step in pixels. Default `16`. */
  step?: MaybeRefOrGetter<number>
  /** PageUp/PageDown step in pixels. Default `64`. */
  bigStep?: MaybeRefOrGetter<number>
  /** Size the Enter key collapses to; without it Enter is not handled. */
  collapsedSize?: MaybeRefOrGetter<number | undefined>
  /** Snap points applied while dragging (not to keyboard moves). */
  snap?: MaybeRefOrGetter<readonly number[] | undefined>
  /** Snap reach in pixels. Default `8`. */
  snapThreshold?: MaybeRefOrGetter<number>
  /** Accessible name for the separator, usually the start pane's label. */
  label?: MaybeRefOrGetter<string | undefined>
  /** Called with the committed size after a drag ends, a keyboard move, or a double-click reset. */
  onCommit?: (size: number) => void
}

/** Attributes and listeners to bind to the separator element (`v-bind="separatorProps"`). */
export interface SplitSeparatorProps extends SeparatorAria {
  tabindex: 0
  /** `touch-action: none` keeps touch drags from scrolling; the cursor matches the axis. */
  style: { touchAction: 'none', userSelect: 'none', cursor: 'col-resize' | 'row-resize' }
  onPointerdown: (event: PointerEvent) => void
  onPointermove: (event: PointerEvent) => void
  onPointerup: (event: PointerEvent) => void
  onPointercancel: (event: PointerEvent) => void
  onLostpointercapture: (event: PointerEvent) => void
  onKeydown: (event: KeyboardEvent) => void
  onDblclick: (event: MouseEvent) => void
}

/** Return value of {@link useSplitter}. */
export interface UseSplitterReturn {
  /** Role, tabindex, ARIA value attributes and every pointer/keyboard listener. */
  separatorProps: ComputedRef<SplitSeparatorProps>
  /** `true` while a pointer drag is in progress. */
  dragging: Readonly<Ref<boolean>>
}

/**
 * Drive a resizable split pane's separator in logical inline coordinates.
 *
 * Bind `separatorProps` to the separator element. Pointer drags use
 * `setPointerCapture`, so mouse, touch and pen moves keep reaching the
 * separator outside its box; the drag direction follows the resolved `dir`
 * live, and a direction (or orientation) change mid-drag re-anchors at the
 * current size instead of jumping. Arrow keys mirror in RTL, PageUp/PageDown
 * use `bigStep`, Home/End jump to the bounds, Enter toggles `collapsedSize`,
 * and double-click resets to the size the composable was created with.
 *
 * SSR-safe: setup touches no DOM, and every listener is bound through Vue, so
 * unmounting removes all of them; an active drag is also ended when the
 * enclosing effect scope is disposed.
 *
 * @example
 * const size = ref(240)
 * const { separatorProps, dragging } = useSplitter({ size, min: 120, max: 480 })
 * // <div v-bind="separatorProps" />
 */
export function useSplitter(options: UseSplitOptions): UseSplitterReturn {
  // Inject the scope key directly (as usePagination does) so importing the
  // splitter never pulls in the locale-resolution machinery.
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const dir = computed<Direction>(() => toValue(options.dir) ?? context?.dir.value ?? 'ltr')
  const orientation = computed<SplitOrientation>(() => toValue(options.orientation) ?? 'horizontal')
  const bounds = (): { min: number, max: number } => ({
    min: toValue(options.min) ?? 0,
    max: toValue(options.max) ?? Infinity,
  })

  const dragging = ref(false)
  const initialSize = options.size.value
  let pointerId: number | null = null
  let captureTarget: Element | null = null
  let anchor = 0
  let anchorSize = 0
  let last = 0

  const axis = (event: PointerEvent): number =>
    orientation.value === 'horizontal' ? event.clientX : event.clientY

  function applyPointer(event: PointerEvent): void {
    const { min, max } = bounds()
    let next = splitSize({
      size: anchorSize,
      delta: axis(event) - anchor,
      dir: dir.value,
      orientation: orientation.value,
      min,
      max,
    })
    const points = toValue(options.snap)
    if (points && points.length > 0) next = snapSize(next, points, toValue(options.snapThreshold) ?? 8)
    if (next !== options.size.value) options.size.value = next
    last = axis(event)
  }

  function endDrag(commit: boolean): void {
    if (!dragging.value) return
    dragging.value = false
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
    if (commit) options.onCommit?.(options.size.value)
  }

  function onPointerdown(event: PointerEvent): void {
    if (dragging.value || event.button !== 0) return
    pointerId = event.pointerId
    anchor = last = axis(event)
    const { min, max } = bounds()
    // Anchor at the clamped size so an out-of-bounds model drags from what
    // is actually rendered.
    anchorSize = splitSize({ size: options.size.value, delta: 0, min, max })
    dragging.value = true
    captureTarget = event.currentTarget as Element | null
    if (captureTarget && typeof captureTarget.setPointerCapture === 'function') {
      try {
        captureTarget.setPointerCapture(event.pointerId)
      }
      catch { /* pointer capture unsupported; moves still reach the element */ }
    }
  }

  function onPointermove(event: PointerEvent): void {
    if (!dragging.value || event.pointerId !== pointerId) return
    applyPointer(event)
  }

  function onPointerup(event: PointerEvent): void {
    if (!dragging.value || event.pointerId !== pointerId) return
    applyPointer(event)
    endDrag(true)
  }

  function onPointercancel(event: PointerEvent): void {
    if (!dragging.value || event.pointerId !== pointerId) return
    endDrag(false)
  }

  function onLostpointercapture(event: PointerEvent): void {
    if (!dragging.value || event.pointerId !== pointerId) return
    endDrag(true)
  }

  // A direction or axis flip mid-drag must not reinterpret the accumulated
  // movement: keep the current size and measure new movement from here.
  watch([dir, orientation], () => {
    if (!dragging.value) return
    anchorSize = options.size.value
    anchor = last
  })

  function onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return
    const { min, max } = bounds()
    const next = splitKeyboard(event.key, {
      size: options.size.value,
      step: toValue(options.step) ?? 16,
      bigStep: toValue(options.bigStep) ?? 64,
      dir: dir.value,
      orientation: orientation.value,
      min,
      max,
      collapsedSize: toValue(options.collapsedSize),
    })
    if (next === null) return
    event.preventDefault()
    if (next !== options.size.value) {
      options.size.value = next
      options.onCommit?.(next)
    }
  }

  function onDblclick(event: MouseEvent): void {
    event.preventDefault()
    const { min, max } = bounds()
    const next = splitSize({ size: initialSize, delta: 0, min, max })
    if (next !== options.size.value) {
      options.size.value = next
      options.onCommit?.(next)
    }
  }

  if (getCurrentScope()) onScopeDispose(() => endDrag(false))

  const separatorProps = computed<SplitSeparatorProps>(() => {
    const { min, max } = bounds()
    return {
      ...separatorAria(options.size.value, {
        min,
        max,
        orientation: orientation.value,
        label: toValue(options.label),
      }),
      tabindex: 0,
      style: {
        touchAction: 'none',
        userSelect: 'none',
        cursor: orientation.value === 'horizontal' ? 'col-resize' : 'row-resize',
      },
      onPointerdown,
      onPointermove,
      onPointerup,
      onPointercancel,
      onLostpointercapture,
      onKeydown,
      onDblclick,
    }
  })

  return { separatorProps, dragging: readonly(dragging) }
}
