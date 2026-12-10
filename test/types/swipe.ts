// Consumer checks against both published declaration entry points.
import { ref } from 'vue'
import { classifySwipe, edgeSwipe, useSwipe } from 'vue-rtl-kit'
import type {
  ClassifySwipeOptions,
  EdgeSwipeOptions,
  EdgeSwipeResult,
  SwipeAxis,
  SwipeLogical,
  SwipePhysical,
  SwipePoint,
  SwipeResult,
  UseSwipeOptions,
  UseSwipeReturn,
} from 'vue-rtl-kit'

const points: SwipePoint[] = [
  { x: 200, y: 10, t: 0 },
  { x: 100, y: 12, t: 120 },
]

const options: ClassifySwipeOptions = { dir: 'rtl', threshold: 30, velocity: 0.4, maxAngle: 25 }
const swipe: SwipeResult | null = classifySwipe(points, options)

export const axis: SwipeAxis | undefined = swipe?.axis
export const physical: SwipePhysical | undefined = swipe?.physical
export const logical: SwipeLogical | undefined = swipe?.logical
export const distance: number | undefined = swipe?.distance
export const velocity: number | undefined = swipe?.velocity

const edgeOptions: EdgeSwipeOptions = { dir: 'ltr', edge: 'start', size: 32, width: 400 }
const edge: EdgeSwipeResult | null = edgeSwipe(points, edgeOptions)

export const edgeName: 'start' | 'end' | undefined = edge?.edge
export const edgeLogical: 'start' | 'end' | undefined = edge?.logical
export const edgePhysical: 'left' | 'right' | undefined = edge?.physical

const track = ref<HTMLElement | null>(null)
const useOptions: UseSwipeOptions = {
  dir: () => 'rtl' as const,
  axis: 'x',
  threshold: 20,
  velocity: 0.2,
  maxAngle: 35,
  onSwipe: (result: SwipeResult) => void result.logical,
  preventScroll: true,
  mouse: false,
}
const state: UseSwipeReturn = useSwipe(track, useOptions)

export const swiping: boolean = state.swiping.value
export const direction: SwipePhysical | null = state.direction.value
export const lastLogical: SwipeLogical | null = state.logical.value
export const deltaX: number = state.deltaX.value
export const deltaY: number = state.deltaY.value
export const last: SwipeResult | null = state.lastSwipe.value

// @ts-expect-error Only the two writing directions are supported.
classifySwipe(points, { dir: 'auto' })
// @ts-expect-error The edge must be a logical edge, not a physical side.
edgeSwipe(points, { dir: 'ltr', edge: 'left' })
// @ts-expect-error The axis is x, y, or both.
useSwipe(track, { axis: 'diagonal' })
// @ts-expect-error The composable exposes readonly refs, not writable ones.
state.swiping.value = true
