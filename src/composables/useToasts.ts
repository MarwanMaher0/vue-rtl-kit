import type { ComputedRef, CSSProperties, MaybeRefOrGetter } from 'vue'
import { computed, getCurrentScope, hasInjectionContext, inject, onScopeDispose, shallowRef, toValue, watch } from 'vue'
import { isClient } from '../env'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { Toast, ToastAria, ToastInput, ToastKind, ToastPlacement, ToastPosition, ToastQueue } from '../toast'
import { createToastQueue, swipeDismiss, toastAria, toastPlacement } from '../toast'
import type { Direction } from '../types'

export interface UseToastsOptions {
  /** Toasts shown at once. Default `3`. */
  limit?: MaybeRefOrGetter<number | undefined>
  /** Defaults to the nearest `<RtlProvider>` or `createRtl()` direction, then `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Default `'top-end'`. */
  position?: MaybeRefOrGetter<ToastPosition | undefined>
  /** Accessible name of the region. Default `Notifications`, or `الإشعارات` in an Arabic locale. */
  label?: MaybeRefOrGetter<string | undefined>
  /** Merge a toast with the same kind and text into the one on screen. Default `true`. */
  dedupe?: boolean
  /** Pixels a swipe must travel toward the edge to dismiss. Default `60`. */
  threshold?: number
}

export interface ToastRegionProps {
  role: 'region'
  'aria-label': string
  dir: Direction
  style: CSSProperties
}

export interface ToastItemProps extends ToastAria {
  'data-toast-id': string
  'data-kind': ToastKind | undefined
  tabindex: 0
  style: CSSProperties
  onPointerdown: (event: PointerEvent) => void
  onPointermove: (event: PointerEvent) => void
  onPointerup: (event: PointerEvent) => void
  onPointercancel: (event: PointerEvent) => void
  onPointerenter: (event: PointerEvent) => void
  onPointerleave: (event: PointerEvent) => void
  onFocusin: (event: FocusEvent) => void
  onFocusout: (event: FocusEvent) => void
  onKeydown: (event: KeyboardEvent) => void
}

export interface UseToastsReturn {
  /** Oldest first. */
  toasts: ComputedRef<readonly Toast[]>
  /** Resolved logical insets and entrance offset for the current position and direction. */
  placement: ComputedRef<ToastPlacement>
  /** Show a toast and return its id; a string is shorthand for `{ text }`. */
  push: (toast: ToastInput | string) => string
  dismiss: (id: string) => void
  clear: () => void
  /** Stop every countdown until `resumeAll()`; each toast keeps its remaining time. */
  pauseAll: () => void
  resumeAll: () => void
  /** Bind to the element that contains the toasts. */
  regionProps: ComputedRef<ToastRegionProps>
  /**
   * Bind to the element of one toast. While it is dragged the style carries an
   * inline `transition: none`, so a `transform` transition from your CSS
   * animates the snap-back and nothing else.
   */
  itemProps: (id: string) => ToastItemProps
}

interface Drag {
  id: string
  pointer: number
  start: number
  delta: number
}

// Reasons a countdown is held, as bit flags. The first three belong to one
// toast; the last two are stored under the empty id and hold every toast.
const HOVER = 1
const FOCUS = 2
const DRAG = 4
const ALL = 8
const HIDDEN = 16
const EVERY = ''
const MAX_DELAY = 2 ** 31 - 1

/** @internal Shared with ToastRegion, which exposes `api` through a template ref. */
export function createToastsState(options: UseToastsOptions = {}) {
  const context = hasInjectionContext()
    ? inject(directionScopeKey, null) || inject(rtlInstanceKey, null)
    : null
  const dir = computed<Direction>(() => (toValue(options.dir) || (context && context.dir.value)) === 'rtl' ? 'rtl' : 'ltr')
  const placement = computed(() => toastPlacement(toValue(options.position), dir.value))

  const queue = shallowRef(createToastQueue({ limit: toValue(options.limit), dedupe: options.dedupe }))
  const drag = shallowRef<Drag>()
  const holds = new Map<string, number>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let due: number | null = null
  // Nothing is ever scheduled on the server.
  let stopped = !isClient

  /** Keep a single timer armed for the earliest expiry. */
  function schedule(): void {
    const at = stopped ? null : queue.value.nextExpiry
    if (at === due) return
    clearTimeout(timer)
    due = at
    if (at === null) return
    timer = setTimeout(() => {
      due = null
      commit(queue.value.tick(Date.now()).queue)
    }, Math.min(MAX_DELAY, at - Date.now()))
  }

  /** Apply the holds to `next`, publish it and re-arm the timer. */
  function commit(next: ToastQueue = queue.value): void {
    const now = Date.now()
    const has = (id: string): boolean => next.toasts.some(toast => toast.id === id)
    holds.forEach((_, id) => {
      if (id && !has(id)) holds.delete(id)
    })
    if (drag.value && !has(drag.value.id)) drag.value = undefined
    for (const { id, paused } of next.toasts) {
      const held = !!(holds.get(EVERY) || holds.get(id))
      if (held !== paused) next = (held ? next.pause(id, now) : next.resume(id, now)).queue
    }
    queue.value = next
    schedule()
  }

  function hold(id: string, reason: number, on: boolean): void {
    const flags = holds.get(id) || 0
    holds.set(id, on ? flags | reason : flags & ~reason)
    commit()
  }

  function dismiss(id: string): void {
    commit(queue.value.dismiss(id).queue)
  }

  function endDrag(): void {
    const current = drag.value
    drag.value = undefined
    if (current) hold(current.id, DRAG, false)
  }

  watch(() => toValue(options.limit), limit => commit(queue.value.setLimit(limit!).queue))

  if (isClient) {
    const onVisibility = (): void => hold(EVERY, HIDDEN, document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    onVisibility()
    if (getCurrentScope()) {
      onScopeDispose(() => {
        stopped = true
        document.removeEventListener('visibilitychange', onVisibility)
        schedule()
      })
    }
  }

  const regionProps = computed<ToastRegionProps>(() => {
    const { inline, insets } = placement.value
    return {
      role: 'region',
      'aria-label': toValue(options.label)
        || (context && /^ar\b/i.test(context.locale.value) ? 'الإشعارات' : 'Notifications'),
      dir: dir.value,
      style: {
        position: 'fixed',
        ...insets,
        // One column; `start`, `center` and `end` follow the region's direction.
        display: 'grid',
        justifyItems: inline,
        // Only the toasts take pointer input, so the page under the gaps stays usable.
        pointerEvents: 'none',
      },
    }
  })

  function itemProps(id: string): ToastItemProps {
    const toast = queue.value.toasts.find(toast => toast.id === id)
    const { x } = placement.value.enter
    // Handlers outlive the render that created them, so they read the drag when they run.
    const mine = (event?: PointerEvent): Drag | undefined => {
      const current = drag.value
      return current && current.id === id && (!event || current.pointer === event.pointerId) ? current : undefined
    }
    const shown = mine()
    return {
      ...toastAria(toast || {}),
      'data-toast-id': id,
      'data-kind': toast && toast.kind,
      tabindex: 0,
      style: {
        pointerEvents: 'auto',
        touchAction: 'pan-y',
        // The toast follows the pointer only toward its edge. No transition while it does.
        transform: shown && `translateX(${x ? Math.max(0, shown.delta * x) * x : shown.delta}px)`,
        transition: shown && 'none',
      },
      onPointerdown(event) {
        // A press on a control inside the toast belongs to that control.
        if (event.button || drag.value || (event.target as Element).closest('a,button,input,select,textarea')) return
        drag.value = { id, pointer: event.pointerId, start: event.clientX, delta: 0 }
        hold(id, DRAG, true)
        try {
          (event.currentTarget as Element).setPointerCapture(event.pointerId)
        }
        catch {
          // Synthetic events and old engines have no pointer to capture.
        }
      },
      onPointermove(event) {
        const current = mine(event)
        if (current) drag.value = { ...current, delta: event.clientX - current.start }
      },
      onPointerup(event) {
        const current = mine(event)
        if (!current) return
        endDrag()
        const result = swipeDismiss(event.clientX - current.start, {
          dir: dir.value,
          position: toValue(options.position),
          threshold: options.threshold,
        })
        if (result === 'dismiss') dismiss(id)
      },
      onPointercancel(event) {
        if (mine(event)) endDrag()
      },
      onPointerenter: () => hold(id, HOVER, true),
      onPointerleave: () => hold(id, HOVER, false),
      onFocusin: () => hold(id, FOCUS, true),
      onFocusout(event) {
        // Focus moving between controls of the same toast is not a blur.
        if (!(event.currentTarget as Node).contains(event.relatedTarget as Node | null)) hold(id, FOCUS, false)
      },
      onKeydown(event) {
        if (event.key !== 'Escape' || event.defaultPrevented) return
        // Claim the key, so an enclosing dialog does not close as well.
        event.preventDefault()
        dismiss(id)
      },
    }
  }

  return {
    /** What ToastRegion exposes through a template ref. */
    api: {
      toasts: computed(() => queue.value.toasts),
      push(toast: ToastInput | string): string {
        const result = queue.value.add(typeof toast === 'string' ? { text: toast } : toast, Date.now())
        commit(result.queue)
        return result.id
      },
      dismiss,
      clear(): void {
        commit(queue.value.toasts.reduce((next, toast) => next.dismiss(toast.id).queue, queue.value))
      },
      pauseAll: (): void => hold(EVERY, ALL, true),
      resumeAll: (): void => hold(EVERY, ALL, false),
    },
    placement,
    regionProps,
    itemProps,
  }
}

/**
 * Toast state for your own markup: a queue with one timer for the next
 * expiry, direction-aware placement, and the props that give each toast swipe
 * dismissal, hover and focus pause, and Escape. Nothing is scheduled on the
 * server, countdowns stop while the tab is hidden, and the timer is cleared
 * with the calling component or effect scope.
 */
export function useToasts(options?: UseToastsOptions): UseToastsReturn {
  const { api, placement, regionProps, itemProps } = createToastsState(options)
  return { ...api, placement, regionProps, itemProps }
}
