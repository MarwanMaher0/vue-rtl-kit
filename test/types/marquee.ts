import type { ComputedRef } from 'vue'
import { h, ref } from 'vue'
import {
  MarqueeTrack,
  marqueeAria,
  marqueeDirection,
  marqueeDuration,
  marqueeKeyframes,
  marqueeLoop,
  marqueeStyle,
  useMarquee,
} from 'vue-rtl-kit'
import type {
  MarqueeAria,
  MarqueeCopyProps,
  MarqueeDirection,
  MarqueeFlow,
  MarqueeLoopResult,
  MarqueeRegionProps,
  MarqueeStyleObject,
  UseMarqueeOptions,
  UseMarqueeReturn,
} from 'vue-rtl-kit'

export const flow: MarqueeFlow = 'end'
export const dirResult: MarqueeDirection = marqueeDirection(flow, 'rtl')
export const loop: MarqueeLoopResult = marqueeLoop({
  contentWidth: 200,
  containerWidth: 500,
  gap: 24,
  minCopies: 2,
})
export const copiesCount: number = loop.copies
export const distancePx: number = loop.distance
export const shiftPct: number = loop.shift
export const seconds: number = marqueeDuration({ distance: loop.distance, speed: 60 })
export const cssRule: string = marqueeKeyframes('ticker', { direction: dirResult, distance: loop.distance })
export const trackStyle: MarqueeStyleObject = marqueeStyle({
  direction: dirResult,
  duration: seconds,
  paused: false,
  reducedMotion: false,
})
export const aria: MarqueeAria = marqueeAria({ label: 'Headlines', live: 'off' })
export const region: MarqueeRegionProps = aria.region
export const role: 'marquee' = region.role
export const copyProps: MarqueeCopyProps = aria.copy(1)

const dirRef = ref<'ltr' | 'rtl'>('rtl')
const reducedRef = ref(false)
export const options: UseMarqueeOptions = {
  speed: 60,
  flow: () => 'end',
  dir: dirRef,
  pauseOnHover: true,
  pauseOnFocus: true,
  reducedMotion: reducedRef,
}
export const marquee: UseMarqueeReturn = useMarquee(options)
export const copies: ComputedRef<number> = marquee.copies
export const style: ComputedRef<MarqueeStyleObject> = marquee.style
export const paused: ComputedRef<boolean> = marquee.paused
marquee.pause()
marquee.resume()
marquee.toggle()
marquee.measure(null, null)

export const vnode = h(MarqueeTrack, {
  speed: 60,
  flow: 'end',
  dir: 'rtl',
  label: 'Breaking news',
  pauseOnHover: true,
})

export function slots(component: InstanceType<typeof MarqueeTrack>): void {
  component.$slots.default?.({ dir: 'rtl', paused: false, copy: 0 })
}

// @ts-expect-error flow must be 'start' or 'end'.
marqueeDirection('up', 'rtl')
// @ts-expect-error dir must be 'ltr' or 'rtl'.
marqueeDirection('end', 'auto')
// @ts-expect-error contentWidth and containerWidth are required.
marqueeLoop({ contentWidth: 200 })
// @ts-expect-error distance is required.
marqueeDuration({ speed: 60 })
// @ts-expect-error direction must be 'left' or 'right'.
marqueeKeyframes('ticker', { direction: 'up', distance: 100 })
// @ts-expect-error copies is read-only.
marquee.copies.value = 3
// @ts-expect-error paused is read-only: call pause()/resume()/toggle().
marquee.paused.value = true
