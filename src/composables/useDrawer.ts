import type { ComponentPublicInstance, ComputedRef, CSSProperties, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentScope, hasInjectionContext, inject, nextTick, onScopeDispose, shallowRef, toValue, watch } from 'vue'
import type {
  DrawerPhysicalSide,
  DrawerPlacement,
  DrawerSide,
} from '../drawer'
import { drawerGesture, drawerPlacement, focusTrapStep, scrollLockInfo } from '../drawer'
import { isClient } from '../env'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { Direction } from '../types'

export type DrawerKeyEvent = Pick<KeyboardEvent, 'key' | 'preventDefault'>
  & Partial<Pick<KeyboardEvent, 'shiftKey' | 'defaultPrevented' | 'isComposing'>>

export interface UseDrawerOptions {
  /** Reactive open state (e.g. a `ref(false)` or writable `computed`). */
  open: Ref<boolean>
  /** Logical edge the drawer attaches to. Default `'start'`. */
  side?: MaybeRefOrGetter<DrawerSide | undefined>
  /** Direction override. Defaults to the nearest `<RtlProvider>` or `createRtl()` direction, then `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Modal drawers trap focus, lock body scroll, and close on backdrop click. Default `true`. */
  modal?: MaybeRefOrGetter<boolean | undefined>
  /** Close when Escape is pressed. Default `true`. */
  closeOnEscape?: MaybeRefOrGetter<boolean | undefined>
  /** Close when the backdrop is clicked (modal drawers only). Default `true`. */
  closeOnBackdrop?: MaybeRefOrGetter<boolean | undefined>
  /** Accessible name for the drawer panel. */
  label?: MaybeRefOrGetter<string | undefined>
  /** Swipe close threshold as a fraction of panel size. Default `0.4`. */
  threshold?: number
  /** Minimum swipe release velocity (px/ms) to close on a flick. Default `0.5`. */
  minVelocity?: number
}

export interface DrawerSwipeHandlers {
  onPointerdown: (event: PointerEvent) => void
  onPointermove: (event: PointerEvent) => void
  onPointerup: (event: PointerEvent) => void
  onPointercancel: (event: PointerEvent) => void
}

export interface DrawerPanelProps extends DrawerSwipeHandlers {
  role: 'dialog'
  'aria-modal'?: 'true'
  'aria-label'?: string
  dir: Direction
  tabindex: -1
  'data-side': DrawerSide
  'data-physical-side': DrawerPhysicalSide
  'data-state': 'open' | 'closed'
  ref: (el: Element | ComponentPublicInstance | null) => void
  style: CSSProperties
  onKeydown: (event: DrawerKeyEvent) => void
}

export interface DrawerBackdropProps {
  'aria-hidden': 'true'
  'data-state': 'open' | 'closed'
  style: CSSProperties
  onClick: (event: MouseEvent) => void
}

export interface UseDrawerReturn extends DrawerSwipeHandlers {
  /** Resolved physical side, logical insets, and off-screen entrance sign. */
  placement: ComputedRef<DrawerPlacement>
  /** Resolved reading direction. */
  dir: ComputedRef<Direction>
  /** `true` while the drawer is being dragged with a pointer. */
  dragging: ComputedRef<boolean>
  /** Props to spread onto the drawer panel element. */
  panelProps: ComputedRef<DrawerPanelProps>
  /** Props to spread onto the backdrop element. */
  backdropProps: ComputedRef<DrawerBackdropProps>
  /** Keyboard handler for Escape and modal Tab focus trapping. */
  onKeydown: (event: DrawerKeyEvent) => void
  /** Pointer swipe handlers grouped for `v-on` / `v-bind` on a panel or drag handle. */
  swipeHandlers: DrawerSwipeHandlers
}

interface DragState {
  pointer: number
  startX: number
  startY: number
  dx: number
  dy: number
  startTime: number
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
const INTERACTIVE = 'a,button,input,select,textarea,[contenteditable]'
const FALLBACK_SIZE = 300

function getFocusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    el => !el.hasAttribute('hidden') && !el.closest('[inert]'),
  )
}

/**
 * Direction-aware drawer and sheet state for custom markup: logical insets,
 * mirrored swipe dismissal, Escape handling, modal focus trapping with focus
 * restoration, and direction-aware scrollbar-gutter lock. Safe during SSR.
 */
export function useDrawer(options: UseDrawerOptions): UseDrawerReturn {
  const context = hasInjectionContext()
    ? inject(directionScopeKey, null) || inject(rtlInstanceKey, null)
    : null
  const dir = computed<Direction>(() => (toValue(options.dir) || (context && context.dir.value)) === 'rtl' ? 'rtl' : 'ltr')
  const side = computed<DrawerSide>(() => {
    const value = toValue(options.side)
    return value === 'end' || value === 'top' || value === 'bottom' ? value : 'start'
  })
  const isModal = computed(() => toValue(options.modal) !== false)
  const closeOnEscape = computed(() => toValue(options.closeOnEscape) !== false)
  const closeOnBackdrop = computed(() => toValue(options.closeOnBackdrop) !== false)
  const placement = computed(() => drawerPlacement(side.value, dir.value))

  const drag = shallowRef<DragState>()
  const dragging = computed(() => drag.value !== undefined)
  let panelEl: HTMLElement | null = null
  let previousFocus: HTMLElement | null = null
  let scrollLocked = false
  let prevOverflow = ''
  let prevPadProp: 'paddingLeft' | 'paddingRight' = 'paddingRight'
  let prevPadValue = ''
  let listeningEscape = false

  function setPanelRef(el: Element | ComponentPublicInstance | null): void {
    if (!isClient) return
    if (el instanceof HTMLElement) {
      panelEl = el
    }
    else if (el && '$el' in el && el.$el instanceof HTMLElement) {
      panelEl = el.$el
    }
    else {
      panelEl = null
    }
  }

  function lockScroll(): void {
    if (!isClient || scrollLocked || !document.body) return
    const docDir: Direction = (document.documentElement.dir || dir.value) === 'rtl' ? 'rtl' : 'ltr'
    const { gutter, side: padSide } = scrollLockInfo({
      innerWidth: window.innerWidth,
      clientWidth: document.documentElement.clientWidth,
      dir: docDir,
    })
    prevOverflow = document.body.style.overflow
    prevPadProp = padSide === 'left' ? 'paddingLeft' : 'paddingRight'
    prevPadValue = document.body.style[prevPadProp]
    document.body.style.overflow = 'hidden'
    if (gutter > 0) document.body.style[prevPadProp] = `${gutter}px`
    scrollLocked = true
  }

  function unlockScroll(): void {
    if (!isClient || !scrollLocked || !document.body) return
    document.body.style.overflow = prevOverflow
    document.body.style[prevPadProp] = prevPadValue
    scrollLocked = false
  }

  function restoreFocus(): void {
    const target = previousFocus
    previousFocus = null
    if (isClient && target && target.isConnected && typeof target.focus === 'function') {
      target.focus()
    }
  }

  function onKeydown(event: DrawerKeyEvent): void {
    if (event.defaultPrevented || event.isComposing || !options.open.value) return
    if (event.key === 'Escape') {
      if (!closeOnEscape.value) return
      event.preventDefault()
      options.open.value = false
      return
    }
    if (event.key === 'Tab' && isModal.value && isClient && panelEl) {
      const items = getFocusables(panelEl)
      const index = items.indexOf(document.activeElement as HTMLElement)
      const next = focusTrapStep(event.key, !!event.shiftKey, { index, count: items.length })
      event.preventDefault()
      if (next >= 0) items[next]!.focus()
      else panelEl.focus()
    }
  }

  function onDocumentKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') onKeydown(event)
  }

  function setEscapeListener(active: boolean): void {
    if (!isClient || active === listeningEscape) return
    if (active) document.addEventListener('keydown', onDocumentKeydown)
    else document.removeEventListener('keydown', onDocumentKeydown)
    listeningEscape = active
  }

  if (isClient) {
    watch([options.open, isModal, closeOnEscape], ([open, modal, esc], prev) => {
      const wasOpen = prev ? prev[0] : false
      const wasModal = prev ? prev[1] : false
      setEscapeListener(open && esc)
      if (open && modal) {
        lockScroll()
        if (!wasOpen || !wasModal) {
          previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
          nextTick(() => {
            if (!options.open.value || !isModal.value || !panelEl) return
            if (!panelEl.contains(document.activeElement)) {
              const first = getFocusables(panelEl)[0]
              ;(first || panelEl).focus()
            }
          })
        }
      }
      else {
        unlockScroll()
        if (wasOpen && wasModal && !open) restoreFocus()
      }
      if (!open) drag.value = undefined
    }, { immediate: true })

    if (getCurrentScope()) {
      onScopeDispose(() => {
        setEscapeListener(false)
        unlockScroll()
        drag.value = undefined
      })
    }
  }

  function onPointerdown(event: PointerEvent): void {
    if (!options.open.value || event.button || drag.value) return
    const target = event.target as Element | null
    if (target && typeof target.closest === 'function' && target.closest(INTERACTIVE)) return
    drag.value = {
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dx: 0,
      dy: 0,
      startTime: Date.now(),
    }
    try {
      (event.currentTarget as Element | null)?.setPointerCapture?.(event.pointerId)
    }
    catch {
      // Synthetic events and older engines have no active pointer to capture.
    }
  }

  function onPointermove(event: PointerEvent): void {
    const current = drag.value
    if (!current || current.pointer !== event.pointerId) return
    drag.value = {
      ...current,
      dx: event.clientX - current.startX,
      dy: event.clientY - current.startY,
    }
  }

  function onPointerup(event: PointerEvent): void {
    const current = drag.value
    if (!current || current.pointer !== event.pointerId) return
    drag.value = undefined
    const dx = event.clientX - current.startX
    const dy = event.clientY - current.startY
    const { physical } = placement.value
    const horizontal = physical === 'left' || physical === 'right'
    const dt = Math.max(1, Date.now() - current.startTime)
    const velocity = (horizontal ? dx : dy) / dt
    let size = FALLBACK_SIZE
    if (panelEl) {
      const rect = panelEl.getBoundingClientRect()
      const measured = horizontal ? rect.width : rect.height
      if (measured > 0) size = measured
    }
    const result = drawerGesture(
      { dx, dy, velocity, size, side: side.value, dir: dir.value },
      { threshold: options.threshold, minVelocity: options.minVelocity },
    )
    if (result === 'close') options.open.value = false
  }

  function onPointercancel(event: PointerEvent): void {
    if (drag.value && drag.value.pointer === event.pointerId) drag.value = undefined
  }

  const swipeHandlers: DrawerSwipeHandlers = {
    onPointerdown,
    onPointermove,
    onPointerup,
    onPointercancel,
  }

  const panelProps = computed<DrawerPanelProps>(() => {
    const { physical, insets, enterSign } = placement.value
    const horizontal = physical === 'left' || physical === 'right'
    const current = drag.value
    let transform: string | undefined
    if (current) {
      const primary = horizontal ? current.dx : current.dy
      const travel = Math.max(0, primary * enterSign) * enterSign
      transform = horizontal ? `translateX(${travel}px)` : `translateY(${travel}px)`
    }
    const label = toValue(options.label)
    const style: CSSProperties = {
      position: 'fixed',
      ...insets,
      touchAction: horizontal ? 'pan-y' : 'pan-x',
    }
    if (current) {
      style.transform = transform
      style.transition = 'none'
    }
    const props: DrawerPanelProps = {
      role: 'dialog',
      dir: dir.value,
      tabindex: -1,
      'data-side': side.value,
      'data-physical-side': physical,
      'data-state': options.open.value ? 'open' : 'closed',
      ref: setPanelRef,
      style,
      onKeydown,
      ...swipeHandlers,
    }
    if (isModal.value) props['aria-modal'] = 'true'
    if (label) props['aria-label'] = label
    return props
  })

  const backdropProps = computed<DrawerBackdropProps>(() => ({
    'aria-hidden': 'true',
    'data-state': options.open.value ? 'open' : 'closed',
    style: {
      position: 'fixed',
      insetBlock: '0',
      insetInline: '0',
    },
    onClick() {
      if (isModal.value && closeOnBackdrop.value && options.open.value) {
        options.open.value = false
      }
    },
  }))

  return {
    placement,
    dir,
    dragging,
    panelProps,
    backdropProps,
    onKeydown,
    swipeHandlers,
    ...swipeHandlers,
  }
}
