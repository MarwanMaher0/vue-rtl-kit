import type { ComputedRef } from 'vue'
import { h, ref } from 'vue'
import { createToastQueue, swipeDismiss, toastAria, toastDuration, toastPlacement, ToastRegion, useToasts } from 'vue-rtl-kit'
import type {
  Direction,
  SwipeDismissResult,
  Toast,
  ToastAddResult,
  ToastAria,
  ToastInput,
  ToastInsets,
  ToastItemProps,
  ToastKind,
  ToastPlacement,
  ToastPosition,
  ToastQueue,
  ToastQueueStep,
  ToastRegionExposed,
  ToastRegionProps,
  ToastSlotProps,
  UseToastsOptions,
  UseToastsReturn,
} from 'vue-rtl-kit'

export const position: ToastPosition = 'bottom-end'
export const placement: ToastPlacement = toastPlacement(position, 'rtl')
export const insets: ToastInsets = placement.insets
export const insetBlock: '0 auto' | 'auto 0' = insets.insetBlock
export const insetInline: '0 auto' | 'auto 0' | '0' = insets.insetInline
export const inline: 'start' | 'center' | 'end' = placement.inline
export const offset: -1 | 0 | 1 = placement.enter.x
export const fallback: ToastPlacement = toastPlacement()

export const duration: number = toastDuration('تم حفظ التغييرات', { base: 2000, perWord: 300, min: 2000, max: 8000 })

const input: ToastInput = { text: 'Saved', kind: 'success', duration: 4000, sticky: false, data: { undo: true } }
export const queue: ToastQueue = createToastQueue({ limit: 3, dedupe: true })
export const added: ToastAddResult = queue.add(input, 0)
export const evicted: string[] = added.evicted
export const deduped: boolean = added.deduped
export const toast: Toast | undefined = added.queue.toasts[0]
export const paused: ToastQueueStep = added.queue.pause(added.id, 100)
export const resumed: ToastQueueStep = paused.queue.resume(added.id, 200)
export const ticked: ToastQueueStep = resumed.queue.tick(5000)
export const expired: string[] = ticked.expired
export const dismissed: ToastQueue = added.queue.dismiss(added.id).queue
export const nextExpiry: number | null = added.queue.nextExpiry
export const resized: { queue: ToastQueue, evicted: string[] } = added.queue.setLimit(1)

export const outcome: SwipeDismissResult = swipeDismiss(-80, { dir: 'rtl', position, threshold: 60 })
export const aria: ToastAria = toastAria({ kind: 'error' })
export const role: 'status' | 'alert' = toastAria(toast!).role
const kind: ToastKind = 'warning'
export const live: 'polite' | 'assertive' = toastAria({ kind })['aria-live']

const dir = ref<Direction>('rtl')
export const options: UseToastsOptions = { limit: () => 3, dir, position: ref<ToastPosition>('top-start'), label: 'الإشعارات', threshold: 80 }
export const toasts: UseToastsReturn = useToasts(options)
export const list: ComputedRef<readonly Toast[]> = toasts.toasts
export const id: string = toasts.push('Saved')
toasts.push({ text: 'Failed', kind: 'error' })
toasts.dismiss(id)
toasts.pauseAll()
toasts.resumeAll()
toasts.clear()
export const regionProps: ToastRegionProps = toasts.regionProps.value
export const itemProps: ToastItemProps = toasts.itemProps(id)
export const custom = h('div', toasts.regionProps.value, [h('div', toasts.itemProps(id), 'Saved')])
useToasts({ dir: () => 'ltr' })
useToasts()

export const region = h(ToastRegion, { limit: 3, position: 'bottom-end', dir: 'rtl', label: 'الإشعارات' })

export function slots(instance: InstanceType<typeof ToastRegion>): void {
  const props: ToastSlotProps = { toast: toast!, dismiss: () => {} }
  instance.$slots.toast?.(props)
}

export function exposed(instance: InstanceType<typeof ToastRegion>): string {
  const api: ToastRegionExposed = instance
  const shown: readonly Toast[] = instance.toasts
  instance.pauseAll()
  instance.resumeAll()
  instance.dismiss(shown[0]?.id ?? '')
  api.clear()
  return instance.push({ text: 'Saved', kind: 'success' })
}

export const regionRef = ref<InstanceType<typeof ToastRegion> | null>(null)
regionRef.value?.push('Saved')

// @ts-expect-error A queue toast is read-only.
toast!.count = 2
// @ts-expect-error Physical positions are not accepted.
toastPlacement('top-right', 'ltr')
// @ts-expect-error A toast needs its text.
queue.add({ kind: 'info' }, 0)
// @ts-expect-error The clock is the caller's.
queue.add(input)
// @ts-expect-error Only the four kinds are supported.
toastAria({ kind: 'fatal' })
// @ts-expect-error The direction is 'rtl' or 'ltr'.
swipeDismiss(10, { dir: 'auto' })
// @ts-expect-error The region takes a logical position.
h(ToastRegion, { position: 'bottom-right' })
// @ts-expect-error Insets are logical; there is no physical side to read.
export const left: string = placement.insets.left
// @ts-expect-error The region has no physical position to bind either.
export const top: string = regionProps.top
