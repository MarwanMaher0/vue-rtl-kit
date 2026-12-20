import type { ComputedRef } from 'vue'
import { h, ref } from 'vue'
import {
  drawerEdgeZone,
  drawerGesture,
  DrawerPanel,
  drawerPlacement,
  focusTrapStep,
  scrollLockInfo,
  useDrawer,
} from 'vue-rtl-kit'
import type {
  Direction,
  DrawerBackdropProps,
  DrawerEdgeZoneOptions,
  DrawerEnterSign,
  DrawerGestureInput,
  DrawerGestureOptions,
  DrawerGestureResult,
  DrawerInsets,
  DrawerKeyEvent,
  DrawerPanelProps,
  DrawerPanelSlotProps,
  DrawerPhysicalSide,
  DrawerPlacement,
  DrawerSide,
  DrawerSwipeHandlers,
  FocusTrapState,
  ScrollLockInfo,
  ScrollLockInput,
  UseDrawerOptions,
  UseDrawerReturn,
} from 'vue-rtl-kit'

export const side: DrawerSide = 'start'
export const placement: DrawerPlacement = drawerPlacement(side, 'rtl')
export const physical: DrawerPhysicalSide = placement.physical
export const insets: DrawerInsets = placement.insets
export const insetBlock: '0' | '0 auto' | 'auto 0' = insets.insetBlock
export const insetInline: '0' | '0 auto' | 'auto 0' = insets.insetInline
export const enterSign: DrawerEnterSign = placement.enterSign
export const fallbackPlacement: DrawerPlacement = drawerPlacement()

const gestureInput: DrawerGestureInput = { dx: 140, dy: 0, velocity: 0.3, size: 300, side: 'start', dir: 'rtl' }
const gestureOptions: DrawerGestureOptions = { threshold: 0.4, minVelocity: 0.5 }
export const gestureResult: DrawerGestureResult = drawerGesture(gestureInput, gestureOptions)

const zoneOptions: DrawerEdgeZoneOptions = { size: 24 }
export const inZone: boolean = drawerEdgeZone(390, 400, 'start', 'rtl', zoneOptions)

const trapState: FocusTrapState = { index: 1, count: 3 }
export const nextIndex: number = focusTrapStep('Tab', false, trapState)

const lockInput: ScrollLockInput = { innerWidth: 1280, clientWidth: 1265, dir: 'rtl' }
export const lock: ScrollLockInfo = scrollLockInfo(lockInput)
export const gutter: number = lock.gutter
export const padSide: 'left' | 'right' = lock.side

const open = ref(true)
const dir = ref<Direction>('rtl')
export const drawerOptions: UseDrawerOptions = {
  open,
  side: () => 'start',
  dir,
  modal: true,
  closeOnEscape: true,
  closeOnBackdrop: true,
  label: 'القائمة',
  threshold: 0.4,
  minVelocity: 0.5,
}
export const drawer: UseDrawerReturn = useDrawer(drawerOptions)
export const panelProps: DrawerPanelProps = drawer.panelProps.value
export const backdropProps: DrawerBackdropProps = drawer.backdropProps.value
export const swipeHandlers: DrawerSwipeHandlers = drawer.swipeHandlers
export const dragging: ComputedRef<boolean> = drawer.dragging
export const resolvedDir: ComputedRef<Direction> = drawer.dir
export const keyHandler: (event: DrawerKeyEvent) => void = drawer.onKeydown
export const customVNode = h('div', [
  h('div', drawer.backdropProps.value),
  h('aside', drawer.panelProps.value, 'Menu'),
])

export const panelVNode = h(DrawerPanel, {
  modelValue: true,
  'onUpdate:modelValue': (_v: boolean) => {},
  side: 'start',
  modal: true,
  dir: 'rtl',
  closeOnEscape: true,
  closeOnBackdrop: true,
  label: 'القائمة',
})

export function checkSlots(instance: InstanceType<typeof DrawerPanel>): void {
  const slotProps: DrawerPanelSlotProps = { close: () => {}, side: 'start', physical: 'right', dir: 'rtl' }
  instance.$slots.default?.(slotProps)
}

// @ts-expect-error Physical sides are not accepted by drawerPlacement.
drawerPlacement('right', 'rtl')
// @ts-expect-error Direction must be 'ltr' or 'rtl'.
drawerPlacement('start', 'auto')
// @ts-expect-error Physical sides are not accepted by DrawerPanel.
h(DrawerPanel, { modelValue: true, side: 'left' })
// @ts-expect-error Insets are logical; there is no physical left property.
export const badLeft: string = placement.insets.left
// @ts-expect-error open ref is required in useDrawer.
useDrawer({ side: 'start' })
