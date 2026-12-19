import type { PropType, SlotsType, VNode } from 'vue'
import { computed, defineComponent, h, onMounted, onUpdated, shallowRef, watch } from 'vue'
import { useMarquee } from '../composables/useMarquee'
import { isClient } from '../env'
import type { MarqueeFlow, MarqueeLive } from '../marquee'
import { marqueeAria } from '../marquee'
import type { Direction } from '../types'

/** Slot props passed to the default slot of {@link MarqueeTrack}. */
export interface MarqueeSlotProps {
  /** Resolved writing direction. */
  dir: Direction
  /** Whether the marquee is currently paused. */
  paused: boolean
  /** Zero-based copy index (`0` is primary; `1+` are decorative repeats). */
  copy: number
}

const STYLE_ATTR = 'data-rtl-marquee'
const KEYFRAMES_CSS = '@keyframes rtl-marquee-left{from{transform:translate3d(0,0,0)}to{transform:translate3d(var(--rtl-marquee-shift,0px),0,0)}}@keyframes rtl-marquee-right{from{transform:translate3d(var(--rtl-marquee-shift,0px),0,0)}to{transform:translate3d(0,0,0)}}'

const FOCUSABLE = 'a[href],area[href],button,input,select,textarea,summary,iframe,audio[controls],video[controls],[contenteditable],[tabindex]'

// Where `inert` is missing, take everything focusable inside the hidden copies out of the tab order.
function quarantineHiddenCopies(root: HTMLElement | null): void {
  if (!root || typeof HTMLElement === 'undefined' || 'inert' in HTMLElement.prototype) return
  root.querySelectorAll('.rtl-marquee-copy[aria-hidden="true"]').forEach((copy) => {
    copy.querySelectorAll(FOCUSABLE).forEach((el) => {
      if (el.getAttribute('tabindex') !== '-1') el.setAttribute('tabindex', '-1')
    })
  })
}

function ensureMarqueeKeyframes(): void {
  if (!isClient || typeof document === 'undefined' || !document.head) return
  if (document.head.querySelector(`style[${STYLE_ATTR}]`)) return
  const style = document.createElement('style')
  style.setAttribute(STYLE_ATTR, '')
  style.textContent = KEYFRAMES_CSS
  document.head.appendChild(style)
}

/**
 * A direction-aware marquee track.
 *
 * Repeats the default slot enough times to fill the container without gaps,
 * scrolls toward the inline end by default (right to left in Arabic / RTL),
 * marks repeated copies `aria-hidden`, injects its `@keyframes` stylesheet
 * once per document using logical properties only, and stops completely under
 * `prefers-reduced-motion: reduce` or during SSR.
 */
export const MarqueeTrack = /*#__PURE__*/ defineComponent({
  name: 'MarqueeTrack',
  props: {
    /** Travel speed in pixels per second. Default `60`. */
    speed: { type: Number, default: 60 },
    /** Logical flow direction (`'end'` or `'start'`). Default `'end'`. */
    flow: { type: String as PropType<MarqueeFlow>, default: 'end' },
    /** Direction override. Defaults to the nearest direction scope, then `'ltr'`. */
    dir: { type: String as PropType<Direction>, default: undefined },
    /** Accessible name (`aria-label`) for the marquee region. */
    label: { type: String, default: undefined },
    /** Pause while the pointer is over the marquee. Default `true`. */
    pauseOnHover: { type: Boolean, default: true },
    /** Pause while keyboard focus is inside the marquee. Default `true`. */
    pauseOnFocus: { type: Boolean, default: true },
    /** Gap between repeated copies, in pixels. Default `24`. */
    gap: { type: Number, default: 24 },
    /** `aria-live` politeness. Default `'off'`. */
    live: { type: String as PropType<MarqueeLive>, default: 'off' },
  },
  slots: Object as SlotsType<{
    default: MarqueeSlotProps
  }>,
  setup(props, { slots, expose }) {
    const rootRef = shallowRef<HTMLElement | null>(null)
    const contentRef = shallowRef<HTMLElement | null>(null)

    const marquee = useMarquee({
      speed: () => props.speed,
      flow: () => props.flow,
      dir: () => props.dir,
      gap: () => props.gap,
      pauseOnHover: () => props.pauseOnHover,
      pauseOnFocus: () => props.pauseOnFocus,
    })

    const aria = computed(() => marqueeAria({
      label: props.label,
      live: props.live,
    }))

    expose({
      pause: marquee.pause,
      resume: marquee.resume,
      toggle: marquee.toggle,
      paused: marquee.paused,
    })

    onMounted(() => {
      if (!marquee.reducedMotion.value) ensureMarqueeKeyframes()
      marquee.measure(contentRef.value, rootRef.value)
      quarantineHiddenCopies(rootRef.value)
    })
    onUpdated(() => quarantineHiddenCopies(rootRef.value))

    if (isClient) {
      watch(marquee.reducedMotion, (reduced) => {
        if (!reduced) ensureMarqueeKeyframes()
      })
    }

    return (): VNode => {
      const copies = marquee.copies.value
      const dir = marquee.dir.value
      const paused = marquee.paused.value
      const safeGap = Number.isFinite(props.gap) && props.gap >= 0 ? props.gap : 0

      const items: VNode[] = []
      for (let index = 0; index < copies; index++) {
        items.push(h('div', {
          key: index,
          ref: index === 0 ? contentRef : undefined,
          class: 'rtl-marquee-copy',
          style: {
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0,
          },
          ...aria.value.copy(index),
        }, slots.default?.({ dir, paused, copy: index })))
      }

      return h('div', {
        ref: rootRef,
        class: 'rtl-marquee',
        dir,
        'data-direction': marquee.direction.value,
        'data-paused': paused ? 'true' : 'false',
        style: {
          overflow: 'hidden',
          inlineSize: '100%',
        },
        ...aria.value.region,
        ...marquee.rootProps,
      }, [
        h('div', {
          class: 'rtl-marquee-track',
          style: {
            display: 'flex',
            flexWrap: 'nowrap',
            inlineSize: 'max-content',
            columnGap: `${safeGap}px`,
            ...marquee.style.value,
          },
        }, items),
      ])
    }
  },
})

export default MarqueeTrack
