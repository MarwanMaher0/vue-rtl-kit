/**
 * useSwipeRow: reactive state, inline style, and pointer/keyboard handlers for
 * an RTL-aware swipe-to-reveal row.
 *
 * Direction defaults to the nearest `<RtlProvider>` or `createRtl()` scope,
 * then `'ltr'`. Dragging toward the inline end (right in LTR, left in RTL)
 * reveals the start action. Nothing touches the DOM until a pointer event
 * arrives, so setup is SSR-safe.
 */
import type { CSSProperties, ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentInstance, getCurrentScope, hasInjectionContext, inject, isReadonly, onMounted, onScopeDispose, ref, shallowRef, toValue, watch } from 'vue'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { SwipeProgressResult, SwipeRowSide, SwipeRowState } from '../swiperow'
import { swipeKeyboard, swipeProgress, swipeSettle, swipeStyle } from '../swiperow'
import type { Direction } from '../types'

const DEFAULT_MAX_REVEAL = 120
const DEFAULT_THRESHOLD = 0.5
const STALE_VELOCITY_MS = 100
/** Horizontal travel (CSS px) before a press becomes a swipe; below it a tap still clicks. */
const TAKEOVER_DISTANCE = 4
const SETTLE_TRANSITION = 'transform 200ms ease'
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/** Options for {@link useSwipeRow}. */
export interface UseSwipeRowOptions {
  /** Direction; defaults to the nearest `<RtlProvider>` / `createRtl()` scope, then `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Maximum reveal distance in CSS pixels. Default `120`. */
  maxReveal?: MaybeRefOrGetter<number | undefined>
  /** Disable dragging, keyboard interaction, and `open()`. */
  disabled?: MaybeRefOrGetter<boolean | undefined>
  /** Fraction of `maxReveal` required to settle open on release. Default `0.5`. */
  threshold?: MaybeRefOrGetter<number | undefined>
  /** Optional writable ref for controlled state (`'closed' | 'start' | 'end'`). */
  modelValue?: Ref<SwipeRowState>
}

/** Return value of {@link useSwipeRow}. */
export interface UseSwipeRowReturn {
  /** Current settled state: `'closed'`, `'start'`, or `'end'`. */
  state: ComputedRef<SwipeRowState>
  /** Inline style for the sliding foreground row (`transform: translateX(...)`). */
  rowStyle: ComputedRef<CSSProperties>
  /** Pointer-down handler to bind to the foreground row element. */
  onPointerdown: (event: PointerEvent) => void
  /** Keyboard handler to bind to the foreground row or wrapper element. */
  onKeydown: (event: KeyboardEvent) => void
  /** Open the `'start'` or `'end'` action panel (ignored when disabled). */
  open: (side: SwipeRowSide) => void
  /** Close the row back to `'closed'`. */
  close: () => void
  /** Resolved direction (`'ltr' | 'rtl'`). */
  dir: ComputedRef<Direction>
}

interface Drag {
  pointerId: number | undefined
  anchorX: number
  lastX: number
  lastTime: number
  velocity: number
  width: number
  startX: number
  /** True once the press travelled far enough to count as a swipe. */
  swiping: boolean
  target: EventTarget | null
  stop: () => void
}

function normalizeMaxReveal(value: number | undefined): number {
  return Number.isFinite(value) ? Math.max(0, value!) : DEFAULT_MAX_REVEAL
}

function normalizeThreshold(value: number | undefined): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value!)) : DEFAULT_THRESHOLD
}

function normalizeState(value: SwipeRowState | undefined): SwipeRowState {
  return value === 'start' || value === 'end' ? value : 'closed'
}

function eventTime(event: { timeStamp?: number }): number {
  if (typeof event.timeStamp === 'number' && Number.isFinite(event.timeStamp) && event.timeStamp >= 0) {
    return event.timeStamp
  }
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

/**
 * Drive an RTL-aware swipe row with your own markup.
 *
 * Bind `rowStyle`, `onPointerdown`, and `onKeydown` to the foreground row
 * element. Swiping toward the inline end (right in LTR, left in RTL) reveals
 * the start action; `ArrowRight` opens `'start'` in LTR and `'end'` in RTL;
 * `Escape` closes. All global pointer listeners are removed on release,
 * cancel, or scope disposal.
 */
export function useSwipeRow(options: UseSwipeRowOptions = {}): UseSwipeRowReturn {
  const context = hasInjectionContext()
    ? inject(directionScopeKey, null) ?? inject(rtlInstanceKey, null)
    : null

  const dir = computed<Direction>(() => {
    const explicit = toValue(options.dir)
    return (explicit ?? context?.dir.value) === 'rtl' ? 'rtl' : 'ltr'
  })
  const maxReveal = computed(() => normalizeMaxReveal(toValue(options.maxReveal)))
  const threshold = computed(() => normalizeThreshold(toValue(options.threshold)))
  const disabled = computed(() => Boolean(toValue(options.disabled)))

  const localState = ref<SwipeRowState>('closed')
  const state = computed<SwipeRowState>(() =>
    options.modelValue ? normalizeState(options.modelValue.value) : localState.value,
  )

  const activeProgress = shallowRef<SwipeProgressResult | null>(null)
  let drag: Drag | null = null
  let disposed = false
  let clearClickGuard: (() => void) | null = null
  const reducedMotion = ref(false)

  function syncReducedMotion(): void {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    reducedMotion.value = window.matchMedia(REDUCED_MOTION_QUERY).matches
  }
  if (getCurrentInstance()) onMounted(syncReducedMotion)

  function setState(next: SwipeRowState): void {
    const normalized = normalizeState(next)
    if (options.modelValue) {
      if (normalized !== options.modelValue.value && !isReadonly(options.modelValue)) {
        options.modelValue.value = normalized
      }
      return
    }
    localState.value = normalized
  }

  function stopDrag(): void {
    if (!drag) return
    const { stop, target, pointerId } = drag
    drag = null
    activeProgress.value = null
    stop()
    if (target && pointerId !== undefined && typeof (target as Element).releasePointerCapture === 'function') {
      try {
        if (typeof (target as Element).hasPointerCapture !== 'function' || (target as Element).hasPointerCapture(pointerId)) {
          (target as Element).releasePointerCapture(pointerId)
        }
      }
      catch { /* capture already released */ }
    }
  }

  function open(side: SwipeRowSide): void {
    if (disposed || disabled.value || (side !== 'start' && side !== 'end')) return
    stopDrag()
    setState(side)
  }

  function close(): void {
    if (disposed) return
    stopDrag()
    setState('closed')
  }

  function onKeydown(event: KeyboardEvent): void {
    if (disposed || disabled.value || event.defaultPrevented || event.isComposing
      || event.altKey || event.ctrlKey || event.metaKey) return
    const next = swipeKeyboard(event.key, { state: state.value, dir: dir.value })
    if (next === null) return
    event.preventDefault()
    stopDrag()
    setState(next)
  }

  /** Swallow the click a finished swipe would otherwise send to a link or button under the pointer. */
  function guardClick(target: EventTarget | null): void {
    if (!target || typeof target.addEventListener !== 'function') return
    const block = (e: Event): void => {
      e.preventDefault()
      e.stopPropagation()
    }
    const clear = (): void => {
      target.removeEventListener('click', block, true)
      clearTimeout(timer)
      if (clearClickGuard === clear) clearClickGuard = null
    }
    target.addEventListener('click', block, true)
    const timer = setTimeout(clear, 0)
    clearClickGuard = clear
  }

  function onPointerdown(event: PointerEvent): void {
    if (disposed || disabled.value || drag || event.defaultPrevented || event.button !== 0) return
    const eventTarget = event.target as Element | null
    // Links and buttons may start a swipe (it only takes over after a few px);
    // form fields keep their own text selection and caret drags.
    if (eventTarget && typeof eventTarget.closest === 'function' && eventTarget.closest('input,select,textarea,[contenteditable=""],[contenteditable="true"]')) {
      return
    }

    syncReducedMotion()
    clearClickGuard?.()
    const target = event.currentTarget as EventTarget | null
    const node = target as (Node & { getBoundingClientRect?: () => DOMRect }) | null
    const doc = node && typeof node.ownerDocument !== 'undefined' && node.ownerDocument
      ? node.ownerDocument
      : (typeof document !== 'undefined' ? document : null)
    const view = doc?.defaultView ?? (typeof window !== 'undefined' ? window : null)
    const pointerId = typeof event.pointerId === 'number' ? event.pointerId : undefined
    const startX = Number.isFinite(event.clientX) ? event.clientX : 0
    const width = node && typeof node.getBoundingClientRect === 'function'
      ? Math.max(0, node.getBoundingClientRect().width)
      : maxReveal.value

    // Offset the anchor by the current settled reveal so dragging from an open
    // state reuses swipeProgress directly.
    const current = state.value
    const sign = dir.value === 'rtl' ? -1 : 1
    const baseOffset = current === 'start'
      ? maxReveal.value * sign
      : current === 'end'
        ? -maxReveal.value * sign
        : 0
    const anchorX = startX - baseOffset
    const initialTime = eventTime(event)

    const matches = (e: PointerEvent): boolean => {
      if (!drag) return false
      if (typeof e.pointerId === 'number' && drag.pointerId !== undefined && e.pointerId !== drag.pointerId) return false
      return true
    }

    const measure = (x: number): SwipeProgressResult => swipeProgress({
      startX: drag!.anchorX,
      currentX: x,
      dir: dir.value,
      width: drag!.width,
      maxReveal: maxReveal.value,
    })

    const onMove = (e: PointerEvent): void => {
      if (!matches(e)) return
      const x = Number.isFinite(e.clientX) ? e.clientX : drag!.lastX
      const t = eventTime(e)
      const dt = t - drag!.lastTime
      if (dt > 0) {
        drag!.velocity = (x - drag!.lastX) / dt
        drag!.lastTime = t
      }
      drag!.lastX = x
      if (!drag!.swiping) {
        if (Math.abs(x - drag!.startX) < TAKEOVER_DISTANCE) return
        takeOver()
      }
      activeProgress.value = measure(x)
    }

    const onUp = (e: PointerEvent): void => {
      if (!matches(e)) return
      const active = drag!
      if (!active.swiping) {
        // A plain tap: leave the press alone so the click reaches its target.
        stopDrag()
        return
      }
      const x = Number.isFinite(e.clientX) ? e.clientX : active.lastX
      const t = eventTime(e)
      const dt = t - active.lastTime
      let physicalVelocity = active.velocity
      if (x !== active.lastX && dt > 0) {
        physicalVelocity = (x - active.lastX) / dt
      }
      else if (dt > STALE_VELOCITY_MS) {
        physicalVelocity = 0
      }
      const progress = measure(x)
      const signedReveal = progress.side === 'start'
        ? progress.reveal
        : progress.side === 'end'
          ? -progress.reveal
          : 0
      const logicalVelocity = dir.value === 'rtl' ? -physicalVelocity : physicalVelocity
      const next = swipeSettle(signedReveal, logicalVelocity, {
        maxReveal: maxReveal.value,
        threshold: threshold.value,
      })
      stopDrag()
      guardClick(target)
      setState(next)
    }

    const onCancel = (e: PointerEvent): void => {
      if (matches(e)) stopDrag()
    }

    const takeOver = (): void => {
      drag!.swiping = true
      if (target && pointerId !== undefined && typeof (target as Element).setPointerCapture === 'function') {
        try { (target as Element).setPointerCapture(pointerId) }
        catch { /* synthetic or inactive pointer cannot be captured */ }
      }
    }

    const onDragStart = (e: Event): void => { e.preventDefault() }

    const targets = new Set<EventTarget>()
    for (const candidate of [target, doc, view]) {
      if (candidate && typeof candidate.addEventListener === 'function') targets.add(candidate)
    }
    for (const candidate of targets) {
      candidate.addEventListener('pointermove', onMove as EventListener)
      candidate.addEventListener('pointerup', onUp as EventListener)
      candidate.addEventListener('pointercancel', onCancel as EventListener)
    }
    // A native link/image drag would cancel the pointer stream mid-swipe.
    target?.addEventListener('dragstart', onDragStart)

    drag = {
      pointerId,
      anchorX,
      lastX: startX,
      lastTime: initialTime,
      velocity: 0,
      width,
      startX,
      swiping: false,
      target,
      stop() {
        for (const candidate of targets) {
          candidate.removeEventListener('pointermove', onMove as EventListener)
          candidate.removeEventListener('pointerup', onUp as EventListener)
          candidate.removeEventListener('pointercancel', onCancel as EventListener)
        }
        target?.removeEventListener('dragstart', onDragStart)
      },
    }

  }

  watch(disabled, (isDisabled) => {
    if (isDisabled) stopDrag()
  })

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      stopDrag()
      clearClickGuard?.()
    })
  }

  const rowStyle = computed<CSSProperties>(() => {
    const dragging = activeProgress.value
    if (dragging) {
      return {
        ...swipeStyle(dragging.reveal, dragging.side, dir.value),
        touchAction: 'pan-y',
        transition: 'none',
      }
    }
    const current = state.value
    const reveal = current === 'closed' ? 0 : maxReveal.value
    const side = current === 'closed' ? null : current
    return {
      ...swipeStyle(reveal, side, dir.value),
      touchAction: 'pan-y',
      transition: reducedMotion.value ? 'none' : SETTLE_TRANSITION,
    }
  })

  return { state, rowStyle, onPointerdown, onKeydown, open, close, dir }
}
