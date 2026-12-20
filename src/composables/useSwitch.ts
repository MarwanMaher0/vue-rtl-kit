/**
 * useSwitch: reactive state and bindings for an RTL-aware toggle switch.
 *
 * The model is a writable ref, the direction falls back to the nearest
 * `RtlProvider` or `createRtl()` scope, and the thumb translation comes from
 * the pure `switchThumbOffset` rules: left to right in LTR, right to left in
 * RTL. Pointer drags follow the thumb and decide the new state on release.
 * Nothing touches the DOM until a pointer event arrives, so it is SSR-safe.
 */
import type { CSSProperties, ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentScope, hasInjectionContext, inject, isReadonly, onScopeDispose, ref, toValue } from 'vue'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { SwitchAria } from '../switch'
import { SWITCH_TRAVEL, switchAria, switchDragEnd, switchKeyboard, switchThumbOffset } from '../switch'
import type { Direction } from '../types'

/** Options for {@link useSwitch}. */
export interface UseSwitchOptions {
  /** Writable ref holding whether the switch is on. */
  modelValue: Ref<boolean>
  /** Direction; defaults to the nearest `<RtlProvider>` / `createRtl()` scope, then `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Thumb travel in pixels between off and on. Default `20`. */
  travel?: MaybeRefOrGetter<number | undefined>
  /** Disable toggling, dragging, and keyboard interaction. */
  disabled?: MaybeRefOrGetter<boolean | undefined>
  /** Accessible name; omitted from ARIA when absent. */
  label?: MaybeRefOrGetter<string | undefined>
  /** Mark the switch read-only in ARIA and ignore interactions. */
  readOnly?: MaybeRefOrGetter<boolean | undefined>
}

/** Attributes and listeners to bind to the switch root element. */
export interface SwitchRootProps extends SwitchAria {
  dir: Direction
  /** `-1` only while disabled: a read-only switch stays in the tab order so it can be read. */
  tabindex: 0 | -1
  disabled?: boolean
  /** `touch-action: pan-y`: a horizontal touch drag moves the thumb instead of panning the page. */
  style: CSSProperties
  onKeydown: (event: KeyboardEvent) => void
  onPointerdown: (event: PointerEvent) => void
  /** A click that no handled pointer press caused: a `<label for>` click or `element.click()`. */
  onClick: (event: MouseEvent) => void
}

/** Return value of {@link useSwitch}. */
export interface UseSwitchReturn {
  /** Whether the switch is on, following the model ref. */
  checked: ComputedRef<boolean>
  /** Toggle the model unless disabled or read-only; returns the new state. */
  toggle: () => boolean
  /** Translation style for the thumb: `translateX(offset)` in signed physical pixels. */
  thumbStyle: ComputedRef<CSSProperties>
  /** Role, ARIA state, direction, tab stop, and event listeners for the root. */
  rootProps: ComputedRef<SwitchRootProps>
  /** Keyboard handler, also included in `rootProps`. */
  onKeydown: (event: KeyboardEvent) => void
  /** Pointer drag and tap handler, also included in `rootProps`. */
  onPointerdown: (event: PointerEvent) => void
  /**
   * Click handler, also included in `rootProps`. It toggles for a click that is not the echo
   * of a pointer press this switch already handled, so a `<label for>` click toggles once.
   */
  onClick: (event: MouseEvent) => void
}

interface Drag {
  pointerId: number | undefined
  startX: number
  lastX: number
  moved: boolean
  startChecked: boolean
  target: EventTarget | null
  stop: () => void
}

function normalizedTravel(value: number | undefined): number {
  return Number.isFinite(value) ? Math.max(0, value!) : SWITCH_TRAVEL
}

/**
 * Drive an RTL-aware switch with your own markup.
 *
 * Bind `rootProps` to the switch element and `thumbStyle` to the thumb. The
 * thumb rests at the inline start and translates by `checked ? +travel : 0` in
 * LTR or `checked ? -travel : 0` in RTL. Space and Enter toggle, and the
 * horizontal arrow toward the inline end turns it on (ArrowRight in LTR,
 * ArrowLeft in RTL). A primary-button press starts a drag: the thumb follows
 * the pointer, a release past half the travel toward an end selects it, and a
 * plain tap toggles. Listeners are bound through the returned props, so
 * unmount removes them; nothing touches the DOM on the server.
 */
export function useSwitch(options: UseSwitchOptions): UseSwitchReturn {
  const context = hasInjectionContext()
    ? inject(directionScopeKey, null) ?? inject(rtlInstanceKey, null)
    : null
  const dir = computed<Direction>(() => {
    const explicit = toValue(options.dir)
    return (explicit ?? context?.dir.value) === 'rtl' ? 'rtl' : 'ltr'
  })
  const travel = computed(() => normalizedTravel(toValue(options.travel)))
  const disabled = computed(() => Boolean(toValue(options.disabled)))
  const readOnly = computed(() => Boolean(toValue(options.readOnly)))
  const inert = computed(() => disabled.value || readOnly.value)
  const checked = computed(() => Boolean(options.modelValue.value))

  const dragOffset = ref<number | null>(null)
  let drag: Drag | null = null
  let disposed = false
  // The click a browser sends after a handled pointer press must not toggle a second time.
  let suppressClickUntil = 0
  const clock = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now())

  function setChecked(next: boolean): boolean {
    if (inert.value) return checked.value
    if (next !== options.modelValue.value && !isReadonly(options.modelValue)) {
      options.modelValue.value = next
    }
    return checked.value
  }

  function toggle(): boolean {
    if (inert.value) return checked.value
    return setChecked(!checked.value)
  }

  function stopDrag(): void {
    if (!drag) return
    const { stop, target, pointerId, startChecked } = drag
    drag = null
    dragOffset.value = null
    stop()
    if (target && pointerId !== undefined && typeof (target as Element).releasePointerCapture === 'function') {
      try {
        if (typeof (target as Element).hasPointerCapture !== 'function' || (target as Element).hasPointerCapture(pointerId)) {
          (target as Element).releasePointerCapture(pointerId)
        }
      }
      catch { /* capture already released */ }
    }
    // Keep the captured state referenced so a drag aborted by disposal does not toggle.
    void startChecked
  }

  function onKeydown(event: KeyboardEvent): void {
    if (disposed || inert.value || event.defaultPrevented || event.isComposing
      || event.altKey || event.ctrlKey || event.metaKey) return
    const next = switchKeyboard(event.key, { checked: checked.value, dir: dir.value })
    if (next === null) return
    event.preventDefault()
    setChecked(next)
  }

  function onClick(event: MouseEvent): void {
    if (disposed || inert.value || event.defaultPrevented) return
    if (clock() < suppressClickUntil) {
      suppressClickUntil = 0
      return
    }
    toggle()
  }

  function onPointerdown(event: PointerEvent): void {
    if (disposed || inert.value || drag || event.defaultPrevented || event.button !== 0) return
    suppressClickUntil = 0
    const target = event.currentTarget as EventTarget | null
    const node = target as Node | null
    const doc = node && typeof node.ownerDocument !== 'undefined' && node.ownerDocument
      ? node.ownerDocument
      : (typeof document !== 'undefined' ? document : null)
    const view = doc?.defaultView ?? (typeof window !== 'undefined' ? window : null)
    const pointerId = typeof event.pointerId === 'number' ? event.pointerId : undefined
    const startX = Number.isFinite(event.clientX) ? event.clientX : 0

    const matches = (e: PointerEvent): boolean => {
      if (!drag) return false
      if (typeof e.pointerId === 'number' && drag.pointerId !== undefined && e.pointerId !== drag.pointerId) return false
      return true
    }
    const onMove = (e: PointerEvent): void => {
      if (!matches(e)) return
      const x = Number.isFinite(e.clientX) ? e.clientX : drag!.lastX
      if (x !== drag!.lastX || x !== drag!.startX) drag!.moved = true
      drag!.lastX = x
      dragOffset.value = x - drag!.startX
    }
    const onUp = (e: PointerEvent): void => {
      if (!matches(e)) return
      const active = drag!
      const x = Number.isFinite(e.clientX) ? e.clientX : active.lastX
      if (x !== active.startX || active.moved) active.moved = true
      const isTap = !active.moved && x === active.startX
      const next = isTap
        ? !active.startChecked
        : switchDragEnd({ startX: active.startX, currentX: x, dir: dir.value, travel: travel.value, checked: active.startChecked })
      stopDrag()
      if (next !== checked.value) setChecked(next)
      // A click normally follows within a few milliseconds; a drag that ends elsewhere sends none,
      // so the window is short and the next press clears it.
      suppressClickUntil = clock() + 500
    }
    const onCancel = (e: PointerEvent): void => {
      if (matches(e)) stopDrag()
    }

    const targets = new Set<EventTarget>()
    for (const candidate of [target, doc, view]) {
      if (candidate && typeof candidate.addEventListener === 'function') targets.add(candidate)
    }
    for (const candidate of targets) {
      candidate.addEventListener('pointermove', onMove as EventListener)
      candidate.addEventListener('pointerup', onUp as EventListener)
      candidate.addEventListener('pointercancel', onCancel as EventListener)
    }
    drag = {
      pointerId,
      startX,
      lastX: startX,
      moved: false,
      startChecked: checked.value,
      target,
      stop() {
        for (const candidate of targets) {
          candidate.removeEventListener('pointermove', onMove as EventListener)
          candidate.removeEventListener('pointerup', onUp as EventListener)
          candidate.removeEventListener('pointercancel', onCancel as EventListener)
        }
      },
    }
    dragOffset.value = null
    if (target && pointerId !== undefined && typeof (target as Element).setPointerCapture === 'function') {
      try { (target as Element).setPointerCapture(pointerId) }
      catch { /* synthetic or inactive pointer cannot be captured */ }
    }
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      stopDrag()
    })
  }

  const thumbStyle = computed<CSSProperties>(() => {
    const base = switchThumbOffset(checked.value, dir.value, { travel: travel.value })
    let offset = base
    if (dragOffset.value !== null) {
      const lo = dir.value === 'rtl' ? -travel.value : 0
      const hi = dir.value === 'rtl' ? 0 : travel.value
      offset = Math.min(hi, Math.max(lo, base + dragOffset.value))
    }
    return { transform: `translateX(${offset}px)` }
  })

  const rootProps = computed<SwitchRootProps>(() => ({
    ...switchAria(checked.value, {
      label: toValue(options.label),
      disabled: disabled.value,
      readOnly: readOnly.value,
    }),
    dir: dir.value,
    tabindex: disabled.value ? -1 : 0,
    disabled: disabled.value || undefined,
    style: { touchAction: 'pan-y' },
    onKeydown,
    onPointerdown,
    onClick,
  }))

  return { checked, toggle, thumbStyle, rootProps, onKeydown, onPointerdown, onClick }
}
