import type { PropType, SlotsType, VNode } from 'vue'
import { defineComponent, h } from 'vue'
import type { UseToastsReturn } from '../composables/useToasts'
import { createToastsState } from '../composables/useToasts'
import type { Toast, ToastPosition } from '../toast'
import type { Direction } from '../types'

export interface ToastSlotProps {
  toast: Toast
  /** Remove this toast now. */
  dismiss: () => void
}

/** What a template ref to `<ToastRegion>` exposes. */
export interface ToastRegionExposed extends Pick<UseToastsReturn, 'push' | 'dismiss' | 'clear' | 'pauseAll' | 'resumeAll'> {
  /** The toasts on screen, oldest first. Reactive, and already unwrapped. */
  readonly toasts: readonly Toast[]
}

const component = /*#__PURE__*/ defineComponent({
  name: 'ToastRegion',
  props: {
    limit: { type: Number, default: undefined },
    position: { type: String as PropType<ToastPosition>, default: undefined },
    dir: { type: String as PropType<Direction>, default: undefined },
    label: { type: String, default: undefined },
  },
  slots: Object as SlotsType<{ toast: ToastSlotProps }>,
  setup(props, { expose, slots }) {
    const { api, placement, regionProps, itemProps } = createToastsState({
      limit: () => props.limit,
      position: () => props.position,
      dir: () => props.dir,
      label: () => props.label,
    })
    expose(api)

    // Slide in from the edge the region sits on. Nothing moves when motion is
    // reduced or the engine has no Web Animations API.
    function enter(vnode: VNode): void {
      const el = vnode.el as HTMLElement
      const { x, y } = placement.value.enter
      if (el.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.animate({ opacity: [0, 1], transform: [`translate(${x * 100}%,${y * 100}%)`, 'none'] }, 200)
      }
    }

    return () => h('div', { class: 'rtl-toast-region', ...regionProps.value }, api.toasts.value.map(toast =>
      h('div', {
        key: toast.id,
        class: 'rtl-toast',
        ...itemProps(toast.id),
        onVnodeMounted: enter,
      }, slots.toast
        ? slots.toast({ toast, dismiss: () => api.dismiss(toast.id) })
        // The count follows the text in its own direction: "تم الحفظ ×2".
        : h('span', { dir: 'auto' }, toast.count > 1 ? `${toast.text} ×${toast.count}` : toast.text)),
    ))
  },
})

/**
 * A fixed region that stacks toasts at a logical corner. Push toasts through
 * a template ref; style them with the `toast` slot or the `rtl-toast` classes.
 */
export const ToastRegion = component as typeof component & (new () => InstanceType<typeof component> & ToastRegionExposed)

export default ToastRegion
