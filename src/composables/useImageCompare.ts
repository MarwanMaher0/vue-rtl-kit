import type { ComputedRef, CSSProperties, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentScope, hasInjectionContext, inject, onScopeDispose, toValue } from 'vue'
import type { CompareAria } from '../compare'
import { compareAria, compareClip, compareKeyboard, comparePosition } from '../compare'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { Direction } from '../types'

/** Options for {@link useImageCompare}. */
export interface UseImageCompareOptions {
  /** Writable ref holding the split position (`0`–`100`) from the inline start edge. */
  position: Ref<number>
  /** Writing direction; defaults to the nearest `<RtlProvider>` or `createRtl()` scope, then `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Arrow-key step in percentage points. Default `5`. */
  step?: MaybeRefOrGetter<number | undefined>
  /** PageUp / PageDown step in percentage points. Default `20`. */
  bigStep?: MaybeRefOrGetter<number | undefined>
  /** Accessible name of the handle. Default `'Image comparison'` (`'مقارنة الصور'` in Arabic). */
  label?: MaybeRefOrGetter<string | undefined>
  /** Locale for `aria-valuetext`. Defaults to the nearest direction scope locale, then `'en'`. */
  locale?: MaybeRefOrGetter<string | undefined>
  /** Ref to the comparison container whose bounding rect defines the drag track. */
  container?: Ref<HTMLElement | null | undefined>
}

export interface CompareClipStyles {
  before: CSSProperties
  after: CSSProperties
}

export interface CompareHandleProps extends CompareAria {
  tabindex: 0
  onPointerdown: (event: PointerEvent) => void
  onPointermove: (event: PointerEvent) => void
  onPointerup: (event: PointerEvent) => void
  onPointercancel: (event: PointerEvent) => void
  onLostpointercapture: (event: PointerEvent) => void
  onKeydown: (event: KeyboardEvent) => void
}

export interface UseImageCompareReturn {
  /** Logical positioning style for the draggable divider handle. */
  handleStyle: ComputedRef<CSSProperties>
  /** `clip-path` styles for the `before` and `after` layers. */
  clipStyles: ComputedRef<CompareClipStyles>
  /** Slider ARIA attributes plus pointer and keyboard handlers for the handle. */
  handleProps: ComputedRef<CompareHandleProps>
}

function clamp(value: number): number {
  if (Number.isNaN(value) || value <= 0) return 0
  return value >= 100 ? 100 : value
}

/**
 * Reactive state, logical handle style, layer clip styles and pointer/keyboard
 * handle props for a direction-aware before/after image comparison slider.
 *
 * SSR-safe: setup touches no DOM, and active pointer capture is released on
 * scope disposal.
 */
export function useImageCompare(options: UseImageCompareOptions): UseImageCompareReturn {
  const context = hasInjectionContext()
    ? inject(directionScopeKey, null) || inject(rtlInstanceKey, null)
    : null
  const dir = computed<Direction>(() => (toValue(options.dir) || (context && context.dir.value)) === 'rtl' ? 'rtl' : 'ltr')
  const locale = computed<string>(() => toValue(options.locale) || (context && context.locale.value) || 'en')
  const clamped = computed<number>(() => clamp(options.position.value))

  const handleStyle = computed<CSSProperties>(() => ({
    position: 'absolute',
    insetBlock: '0',
    insetInlineStart: `${clamped.value}%`,
    touchAction: 'none',
    userSelect: 'none',
    cursor: 'ew-resize',
  }))

  const clipStyles = computed<CompareClipStyles>(() => {
    const { before, after } = compareClip(clamped.value, dir.value)
    return {
      before: { clipPath: before },
      after: { clipPath: after },
    }
  })

  let dragging = false
  let pointerId: number | null = null
  let captureTarget: Element | null = null

  function measureRect(event: PointerEvent): DOMRect | null {
    const el = options.container?.value ?? (event.currentTarget as HTMLElement | null)?.parentElement
    return el ? el.getBoundingClientRect() : null
  }

  function applyPointer(event: PointerEvent): void {
    const rect = measureRect(event)
    if (!rect || !(rect.width > 0)) return
    options.position.value = comparePosition({ clientX: event.clientX, rect, dir: dir.value })
  }

  function endDrag(): void {
    if (!dragging) return
    dragging = false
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
  }

  const handleProps = computed<CompareHandleProps>(() => ({
    ...compareAria(clamped.value, {
      label: toValue(options.label),
      locale: locale.value,
    }),
    tabindex: 0,
    onPointerdown(event: PointerEvent) {
      if (dragging || event.button !== 0) return
      dragging = true
      pointerId = event.pointerId
      captureTarget = event.currentTarget as Element | null
      if (captureTarget && typeof captureTarget.setPointerCapture === 'function') {
        try {
          captureTarget.setPointerCapture(event.pointerId)
        }
        catch { /* pointer capture unsupported; moves still reach the handle */ }
      }
      applyPointer(event)
    },
    onPointermove(event: PointerEvent) {
      if (!dragging || event.pointerId !== pointerId) return
      applyPointer(event)
    },
    onPointerup(event: PointerEvent) {
      if (!dragging || event.pointerId !== pointerId) return
      applyPointer(event)
      endDrag()
    },
    onPointercancel(event: PointerEvent) {
      if (dragging && event.pointerId === pointerId) endDrag()
    },
    onLostpointercapture(event: PointerEvent) {
      if (dragging && event.pointerId === pointerId) endDrag()
    },
    onKeydown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return
      const next = compareKeyboard(event.key, {
        position: clamped.value,
        dir: dir.value,
        step: toValue(options.step),
        bigStep: toValue(options.bigStep),
      })
      if (next === null) return
      event.preventDefault()
      options.position.value = next
    },
  }))

  if (getCurrentScope()) onScopeDispose(endDrag)

  return { handleStyle, clipStyles, handleProps }
}
