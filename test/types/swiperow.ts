import { h, ref } from 'vue'
import type { ComputedRef, CSSProperties } from 'vue'
import {
  SWIPE_ROW_MIN_VELOCITY,
  swipeKeyboard,
  swipeProgress,
  SwipeRow,
  swipeSettle,
  swipeStyle,
  useSwipeRow,
} from 'vue-rtl-kit'
import type {
  Direction,
  SwipeKeyboardOptions,
  SwipeProgressOptions,
  SwipeProgressResult,
  SwipeRowActionSlotProps,
  SwipeRowDefaultSlotProps,
  SwipeRowProps,
  SwipeRowSide,
  SwipeRowState,
  SwipeRowStyle,
  SwipeSettleOptions,
  UseSwipeRowOptions,
  UseSwipeRowReturn,
} from 'vue-rtl-kit'

export const minVelocity: number = SWIPE_ROW_MIN_VELOCITY
const progressOptions: SwipeProgressOptions = { startX: 200, currentX: 120, dir: 'rtl', width: 320, maxReveal: 120 }
export const progress: SwipeProgressResult = swipeProgress(progressOptions)
export const side: SwipeRowSide | null = progress.side
const settleOptions: SwipeSettleOptions = { maxReveal: 120, threshold: 0.5 }
export const settled: SwipeRowState = swipeSettle(progress.reveal, 0.2, settleOptions)
const keyOptions: SwipeKeyboardOptions = { state: settled, dir: 'rtl' }
export const nextState: SwipeRowState | null = swipeKeyboard('ArrowRight', keyOptions)
export const style: SwipeRowStyle = swipeStyle(progress.reveal, side, 'rtl')

const dir = ref<Direction>('rtl')
const options: UseSwipeRowOptions = {
  dir,
  maxReveal: () => 120,
  disabled: ref(false),
}
export const row: UseSwipeRowReturn = useSwipeRow(options)
export const state: ComputedRef<SwipeRowState> = row.state
export const rowStyle: ComputedRef<CSSProperties> = row.rowStyle
row.onPointerdown(new MouseEvent('pointerdown') as PointerEvent)
row.onKeydown(new KeyboardEvent('keydown', { key: 'Escape' }))
row.open('start')
row.close()
useSwipeRow()

const model = ref<SwipeRowState>('closed')
const props: SwipeRowProps = { dir: 'rtl', maxReveal: 100, modelValue: model.value }
export const view = h(SwipeRow, {
  ...props,
  'onUpdate:modelValue': (value: SwipeRowState) => { model.value = value },
})

export function checkSlots(instance: InstanceType<typeof SwipeRow>): void {
  const defaultProps: SwipeRowDefaultSlotProps = { state: 'closed', open: () => {}, close: () => {} }
  const actionProps: SwipeRowActionSlotProps = { state: 'start', close: () => {} }
  instance.$slots.default?.(defaultProps)
  instance.$slots.start?.(actionProps)
  instance.$slots.end?.(actionProps)
}

// @ts-expect-error Direction must be 'ltr' or 'rtl'.
swipeProgress({ startX: 0, currentX: 10, dir: 'auto' })
// @ts-expect-error maxReveal is required for swipeSettle.
swipeSettle(50, 0, { threshold: 0.5 })
// @ts-expect-error Unknown state is not accepted.
swipeKeyboard('Escape', { state: 'open', dir: 'ltr' })
// @ts-expect-error Invalid side is not accepted.
swipeStyle(80, 'left', 'rtl')
// @ts-expect-error open takes 'start' or 'end', not 'closed'.
row.open('closed')
// @ts-expect-error SwipeRow modelValue only accepts SwipeRowState.
h(SwipeRow, { modelValue: 'open' })
