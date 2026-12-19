import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, getCurrentScope, hasInjectionContext, inject, onScopeDispose, ref, shallowRef, toValue, watchEffect } from 'vue'
import { isClient } from '../env'
import { directionScopeKey } from '../keys'
import type { MarqueeDirection, MarqueeFlow, MarqueeStyleObject } from '../marquee'
import { marqueeDirection, marqueeDuration, marqueeLoop, marqueeStyle } from '../marquee'
import type { Direction } from '../types'

/** Minimal DOM element or measurement mock accepted by {@link UseMarqueeReturn.measure}. */
export interface MarqueeMeasureTarget {
  offsetWidth?: number
  getBoundingClientRect?: () => { width: number }
}

/** Focus event shape accepted by {@link MarqueeRootProps.onFocusout}. */
export type MarqueeFocusEvent = Partial<Pick<FocusEvent, 'currentTarget' | 'relatedTarget'>>

/** Pointer and focus handlers to bind on the marquee root element. */
export interface MarqueeRootProps {
  onPointerenter: () => void
  onPointerleave: () => void
  onMouseenter: () => void
  onMouseleave: () => void
  onFocusin: () => void
  onFocusout: (event?: MarqueeFocusEvent) => void
}

/** Options for {@link useMarquee}. */
export interface UseMarqueeOptions {
  /** Travel speed in pixels per second. Default `60`. */
  speed?: MaybeRefOrGetter<number | undefined>
  /** Logical travel direction (`'end'` or `'start'`). Default `'end'`. */
  flow?: MaybeRefOrGetter<MarqueeFlow | undefined>
  /** Direction ref, getter, or value. Defaults to the nearest direction scope, then `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Gap between repeated copies in pixels. Default `24`. */
  gap?: MaybeRefOrGetter<number | undefined>
  /** Minimum number of copies when looping. Default `2`. */
  minCopies?: MaybeRefOrGetter<number | undefined>
  /** Pause while the pointer is over the marquee. Default `true`. */
  pauseOnHover?: MaybeRefOrGetter<boolean | undefined>
  /** Pause while focus is inside the marquee. Default `true`. */
  pauseOnFocus?: MaybeRefOrGetter<boolean | undefined>
  /**
   * Override the reduced-motion preference. When omitted, reads and watches
   * `window.matchMedia('(prefers-reduced-motion: reduce)')` in the browser.
   */
  reducedMotion?: MaybeRefOrGetter<boolean | undefined>
  /** Optional `@keyframes` name override. */
  name?: MaybeRefOrGetter<string | undefined>
}

/** Return value of {@link useMarquee}. */
export interface UseMarqueeReturn {
  /** Number of copies to render (`1` on the server, under reduced motion, or before measurement). */
  copies: ComputedRef<number>
  /** Inline style object for the animated marquee track. */
  style: ComputedRef<MarqueeStyleObject>
  /** `true` when paused manually, by hover/focus, on a hidden tab, under reduced motion, or on the server. */
  paused: ComputedRef<boolean>
  /** Pause the marquee manually. */
  pause: () => void
  /** Resume a manually paused marquee. */
  resume: () => void
  /** Toggle manual pause state. */
  toggle: () => void
  /** Measure the primary content copy and its container, and observe both for resize. */
  measure: (content: MarqueeMeasureTarget | null | undefined, container: MarqueeMeasureTarget | null | undefined) => void
  /** Resolved writing direction. */
  dir: ComputedRef<Direction>
  /** Resolved physical scroll direction (`'left'` or `'right'`). */
  direction: ComputedRef<MarqueeDirection>
  /** Pixel distance of one loop cycle (`contentWidth + gap`), or `0` before measurement. */
  distance: ComputedRef<number>
  /** Loop duration in seconds, clamped to `5..240`. */
  duration: ComputedRef<number>
  /** Resolved reduced-motion preference. */
  reducedMotion: ComputedRef<boolean>
  /** Pointer and focus handlers to spread onto the marquee container. */
  rootProps: MarqueeRootProps
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function readElementWidth(target: MarqueeMeasureTarget | null | undefined): number {
  if (!target) return 0
  if (typeof target.getBoundingClientRect === 'function') {
    const rectWidth = target.getBoundingClientRect().width
    if (Number.isFinite(rectWidth) && rectWidth > 0) return rectWidth
  }
  if (typeof target.offsetWidth === 'number' && Number.isFinite(target.offsetWidth) && target.offsetWidth > 0) {
    return target.offsetWidth
  }
  return 0
}

function isDomElement(value: MarqueeMeasureTarget): value is Element {
  return typeof Element !== 'undefined' && value instanceof Element
}

/**
 * Headless direction-aware marquee state.
 *
 * Resolves physical direction from `flow` and the active direction context,
 * measures content and container widths with a `ResizeObserver`, pauses on
 * hover, focus, or when the tab is hidden, and disables motion completely on
 * the server or under `prefers-reduced-motion: reduce`. All observers and
 * listeners disconnect when the enclosing component or scope is disposed.
 */
export function useMarquee(options: UseMarqueeOptions = {}): UseMarqueeReturn {
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const dir = computed<Direction>(() => toValue(options.dir) ?? context?.dir.value ?? 'ltr')
  const flow = computed<MarqueeFlow>(() => toValue(options.flow) ?? 'end')
  const speed = computed(() => toValue(options.speed))
  const gap = computed(() => toValue(options.gap))
  const minCopies = computed(() => toValue(options.minCopies))
  const pauseOnHover = computed(() => toValue(options.pauseOnHover) ?? true)
  const pauseOnFocus = computed(() => toValue(options.pauseOnFocus) ?? true)
  const keyframeName = computed(() => toValue(options.name))

  const mediaReduced = ref(false)
  let mediaQuery: MediaQueryList | undefined

  function onMediaChange(event: MediaQueryListEvent): void {
    mediaReduced.value = event.matches
  }

  if (isClient && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY)
      mediaReduced.value = mediaQuery.matches === true
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', onMediaChange)
      }
      else if (typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(onMediaChange)
      }
    }
    catch {
      mediaReduced.value = false
    }
  }

  const reducedMotion = computed(() => {
    const override = toValue(options.reducedMotion)
    return override !== undefined ? Boolean(override) : mediaReduced.value
  })

  const contentWidth = ref(0)
  const containerWidth = ref(0)
  const manualPaused = ref(false)
  const hovered = ref(false)
  const focused = ref(false)
  const hidden = ref(false)

  const targets = shallowRef<{
    content: MarqueeMeasureTarget | null
    container: MarqueeMeasureTarget | null
  }>({ content: null, container: null })

  function readWidths(content: MarqueeMeasureTarget, container: MarqueeMeasureTarget): void {
    contentWidth.value = readElementWidth(content)
    containerWidth.value = readElementWidth(container)
  }

  function syncVisibility(): void {
    hidden.value = typeof document !== 'undefined' && document.visibilityState === 'hidden'
  }

  let stopActive: (() => void) | undefined

  if (isClient) {
    stopActive = watchEffect((onCleanup) => {
      if (reducedMotion.value) {
        hidden.value = false
        return
      }

      if (typeof document !== 'undefined') {
        syncVisibility()
        document.addEventListener('visibilitychange', syncVisibility)
      }

      const { content, container } = targets.value
      let observer: ResizeObserver | undefined

      if (content && container) {
        readWidths(content, container)
        if (typeof ResizeObserver === 'function') {
          observer = new ResizeObserver(() => {
            readWidths(content, container)
          })
          if (isDomElement(content)) observer.observe(content)
          if (isDomElement(container) && container !== content) observer.observe(container)
        }
      }

      onCleanup(() => {
        observer?.disconnect()
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', syncVisibility)
        }
      })
    }, { flush: 'sync' })

    if (getCurrentScope()) {
      onScopeDispose(() => {
        stopActive?.()
        if (mediaQuery) {
          if (typeof mediaQuery.removeEventListener === 'function') {
            mediaQuery.removeEventListener('change', onMediaChange)
          }
          else if (typeof mediaQuery.removeListener === 'function') {
            mediaQuery.removeListener(onMediaChange)
          }
        }
      })
    }
  }

  function measure(
    content: MarqueeMeasureTarget | null | undefined,
    container: MarqueeMeasureTarget | null | undefined,
  ): void {
    if (!isClient) return
    const nextContent = content ?? null
    const nextContainer = container ?? null
    targets.value = { content: nextContent, container: nextContainer }
    if (!nextContent || !nextContainer) {
      contentWidth.value = 0
      containerWidth.value = 0
    }
  }

  const loop = computed(() => {
    if (!isClient || reducedMotion.value) {
      return { copies: 1, distance: 0, shift: 0 }
    }
    return marqueeLoop({
      contentWidth: contentWidth.value,
      containerWidth: containerWidth.value,
      gap: gap.value,
      minCopies: minCopies.value,
    })
  })

  const copies = computed(() => loop.value.copies)
  const distance = computed(() => loop.value.distance)
  const direction = computed<MarqueeDirection>(() => marqueeDirection(flow.value, dir.value))
  const duration = computed(() => marqueeDuration({
    distance: distance.value,
    speed: speed.value,
  }))

  const paused = computed(() => (
    !isClient
    || reducedMotion.value
    || manualPaused.value
    || hidden.value
    || (pauseOnHover.value && hovered.value)
    || (pauseOnFocus.value && focused.value)
  ))

  const style = computed<MarqueeStyleObject>(() => {
    if (!isClient || reducedMotion.value) {
      return marqueeStyle({
        direction: direction.value,
        duration: duration.value,
        paused: true,
        reducedMotion: true,
        name: keyframeName.value,
      })
    }

    const base = marqueeStyle({
      direction: direction.value,
      duration: duration.value,
      paused: paused.value,
      reducedMotion: false,
      name: keyframeName.value,
    })

    const dist = distance.value
    base['--rtl-marquee-shift'] = dist > 0 ? `-${dist}px` : '0px'
    if (dir.value === 'rtl' && dist > 0) {
      // Shift the RTL flex track one cycle toward inline-start so translate3d
      // stays within [-distance, 0] with full viewport coverage on both edges.
      base.marginInlineStart = `-${dist}px`
    }
    return base
  })

  function pause(): void {
    manualPaused.value = true
  }

  function resume(): void {
    manualPaused.value = false
  }

  function toggle(): void {
    manualPaused.value = !manualPaused.value
  }

  function handleHoverStart(): void {
    if (!pauseOnHover.value) return
    hovered.value = true
  }

  function handleHoverEnd(): void {
    hovered.value = false
  }

  function handleFocusin(): void {
    if (!pauseOnFocus.value) return
    focused.value = true
  }

  function handleFocusout(event?: MarqueeFocusEvent): void {
    const current = event?.currentTarget
    const related = event?.relatedTarget
    if (
      current && related
      && typeof (current as Node).contains === 'function'
      && (current as Node).contains(related as Node)
    ) {
      return
    }
    focused.value = false
  }

  const rootProps: MarqueeRootProps = {
    onPointerenter: handleHoverStart,
    onPointerleave: handleHoverEnd,
    onMouseenter: handleHoverStart,
    onMouseleave: handleHoverEnd,
    onFocusin: handleFocusin,
    onFocusout: handleFocusout,
  }

  return {
    copies,
    style,
    paused,
    pause,
    resume,
    toggle,
    measure,
    dir,
    direction,
    distance,
    duration,
    reducedMotion,
    rootProps,
  }
}
