import type { PropType, SlotsType, VNode, VNodeArrayChildren } from 'vue'
import { Comment, Fragment, Text, computed, defineComponent, h, isVNode, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import type { CarouselAutoplayOptions } from '../composables/useCarousel'
import { useCarousel } from '../composables/useCarousel'
import type { Direction } from '../types'

/** Slot props for the slides slot. */
export interface CarouselSlideSlotProps {
  /** Resolved direction. */
  dir: Direction
}

/** Slot props for the `prev` and `next` control slots. */
export interface CarouselControlSlotProps {
  /** `true` when the step would not move. */
  disabled: boolean
  /** Resolved direction, for callers that draw their own arrow. */
  dir: Direction
  /** The button's accessible name. */
  label: string
}

function chevron(pointsRight: boolean): VNode {
  return h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, [h('path', {
    d: 'M9 3 4 8l5 5',
    transform: pointsRight ? 'translate(16 0) scale(-1 1)' : undefined,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.5,
  })])
}

/**
 * Flatten slot output into one vnode per slide, dropping the fragments,
 * comments and whitespace text nodes that `v-if` / `v-for` leave behind.
 */
function flattenSlides(children: VNodeArrayChildren, out: VNode[] = []): VNode[] {
  for (const child of children) {
    if (Array.isArray(child)) {
      flattenSlides(child, out)
      continue
    }
    if (!isVNode(child)) continue
    if (child.type === Fragment) {
      flattenSlides(child.children as VNodeArrayChildren, out)
      continue
    }
    if (child.type === Comment || child.type === Text) continue
    out.push(child)
  }
  return out
}

/**
 * A direction-aware carousel track.
 *
 * Slides come from the default slot; every slide is wrapped in an element that
 * carries the slide ARIA props. The track sits in an `overflow: hidden`
 * viewport, so off-screen slides are clipped without caller CSS. The track is translated with the signed offset
 * from `slidePosition`, so the same transform drives LTR and RTL and flipping
 * `dir` at runtime only changes its sign. `prev` and `next` stay in logical
 * order and their arrows point toward the inline start / inline end, which is
 * why the arrows swap in RTL instead of the buttons swapping places.
 *
 * The region is a `group` with `aria-roledescription="carousel"`; pass
 * `aria-label` (it falls through to the root) to name it in your own words.
 *
 * @example
 * <CarouselTrack v-model:index="index" :per-view="2" loop dir="rtl" aria-label="Featured">
 *   <img v-for="src in sources" :key="src" :src="src" alt="">
 * </CarouselTrack>
 */
export const CarouselTrack = /*#__PURE__*/ defineComponent({
  name: 'CarouselTrack',
  props: {
    /** Index of the first visible slide (`v-model:index`). Uncontrolled when omitted. */
    index: { type: Number, default: undefined },
    /** Slides visible at once. Default `1`. */
    perView: { type: Number, default: 1 },
    /** Wrap around instead of stopping at the ends. Default `false`. */
    loop: { type: Boolean, default: false },
    /** Autoplay configuration, or `true` for the defaults. */
    autoplay: { type: [Object, Boolean] as PropType<CarouselAutoplayOptions | boolean>, default: undefined },
    /** Direction. Defaults to the nearest direction scope. */
    dir: { type: String as PropType<Direction>, default: undefined },
    /** Accessible name for the previous button. Default `'Previous slide'`. */
    prevLabel: { type: String, default: undefined },
    /** Accessible name for the next button. Default `'Next slide'`. */
    nextLabel: { type: String, default: undefined },
    /** Slide width in pixels. Measured from the first slide when omitted. */
    slideSize: { type: Number, default: undefined },
    /** Gap between slides in pixels. Read from the track's computed style when omitted. */
    gap: { type: Number, default: undefined },
  },
  emits: { 'update:index': (index: number) => index >= 0 },
  slots: Object as SlotsType<{
    default: CarouselSlideSlotProps
    prev: CarouselControlSlotProps
    next: CarouselControlSlotProps
  }>,
  setup(props, { emit, slots }) {
    const localIndex = ref(0)
    const indexModel = computed({
      get: () => props.index ?? localIndex.value,
      set: (value: number) => {
        localIndex.value = value
        emit('update:index', value)
      },
    })

    const trackRef = shallowRef<HTMLElement | null>(null)
    const measuredSize = ref(0)
    const measuredGap = ref(0)

    // The slot is the source of truth for the slide count, and it may only be
    // invoked inside the render function, so the count is published here on the
    // way through. Assigning the same number again never schedules anything.
    const count = ref(0)
    let mounted = false

    const carousel = useCarousel({
      index: indexModel,
      count,
      perView: () => props.perView,
      loop: () => props.loop,
      dir: () => props.dir,
      slideSize: () => props.slideSize ?? measuredSize.value,
      gap: () => props.gap ?? measuredGap.value,
      autoplay: () => props.autoplay,
      onIndexChange(value) {
        // Before the first render the slide count is still 0, so the model is
        // clamped against an empty carousel; those writes are not the caller's.
        if (mounted) indexModel.value = value
      },
    })

    function measure(): void {
      const track = trackRef.value
      const first = track?.firstElementChild as HTMLElement | null | undefined
      if (!track || !first) {
        measuredSize.value = 0
        measuredGap.value = 0
        return
      }
      measuredSize.value = first.offsetWidth || 0
      const parsed = Number.parseFloat(getComputedStyle(track).columnGap || '')
      measuredGap.value = Number.isFinite(parsed) ? parsed : 0
    }

    let observer: ResizeObserver | undefined

    onMounted(() => {
      mounted = true
      measure()
      // Publish the clamped index now that the real slide count is known.
      carousel.goTo(carousel.index.value)
      if (typeof ResizeObserver === 'function' && trackRef.value) {
        observer = new ResizeObserver(() => { measure() })
        observer.observe(trackRef.value)
      }
    })

    onUnmounted(() => {
      mounted = false
      observer?.disconnect()
      observer = undefined
    })

    function control(kind: 'prev' | 'next'): VNode {
      const disabled = !(kind === 'prev' ? carousel.canPrev : carousel.canNext).value
      const label = (kind === 'prev' ? props.prevLabel : props.nextLabel)
        ?? (kind === 'prev' ? 'Previous slide' : 'Next slide')
      // "next" points toward the inline end: right in LTR, left in RTL.
      const pointsRight = (kind === 'next') === (carousel.dir.value !== 'rtl')
      const slotProps: CarouselControlSlotProps = { disabled, dir: carousel.dir.value, label }
      return h('button', {
        type: 'button',
        class: `rtl-carousel-${kind}`,
        'aria-label': label,
        disabled,
        onClick: kind === 'prev' ? carousel.prev : carousel.next,
      }, slots[kind]?.(slotProps) ?? [chevron(pointsRight)])
    }

    return () => {
      const nodes = flattenSlides(
        slots.default?.({ dir: carousel.dir.value }) ?? [],
      )
      if (count.value !== nodes.length) count.value = nodes.length
      const slideCount = nodes.length
      const index = carousel.index.value

      return h('div', {
        ...carousel.rootProps,
        class: 'rtl-carousel',
        dir: carousel.dir.value,
        'data-index': index,
        'data-count': slideCount,
      }, [
        h('div', { class: 'rtl-carousel-viewport', style: { overflow: 'hidden' } }, [h('div', {
          ref: trackRef,
          class: 'rtl-carousel-track',
          style: {
            display: 'flex',
            // The offset step is slideSize + gap, so an explicit gap must be real.
            ...(props.gap === undefined ? {} : { columnGap: `${props.gap}px` }),
            // slidePosition is signed like scrollLeft (negative in RTL), so the
            // same expression moves the track back toward the inline start.
            transform: `translateX(${-carousel.offset.value}px)`,
          },
        }, nodes.map((node, slideIndex) => h('div', {
          key: slideIndex,
          class: 'rtl-carousel-slide',
          style: { flex: '0 0 auto' },
          ...carousel.aria.value.slide(slideIndex),
        }, [node])))]),
        control('prev'),
        control('next'),
      ])
    }
  },
})

export default CarouselTrack
