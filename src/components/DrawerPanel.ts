import type { PropType, SlotsType, VNode } from 'vue'
import { computed, defineComponent, h } from 'vue'
import { useDrawer } from '../composables/useDrawer'
import type { DrawerPhysicalSide, DrawerSide } from '../drawer'
import type { Direction } from '../types'

export interface DrawerPanelSlotProps {
  /** Close the drawer (`emit('update:modelValue', false)`). */
  close: () => void
  /** Logical side (`'start'`, `'end'`, `'top'`, or `'bottom'`). */
  side: DrawerSide
  /** Physical viewport edge resolved from `side` and `dir`. */
  physical: DrawerPhysicalSide
  /** Resolved reading direction. */
  dir: Direction
}

/**
 * A direction-aware drawer or sheet panel positioned with logical CSS
 * properties. `'start'` sits at the right edge in RTL and the left edge in LTR.
 * Import locally; `createRtl()` does not register it globally.
 */
export const DrawerPanel = /*#__PURE__*/ defineComponent({
  name: 'DrawerPanel',
  inheritAttrs: false,
  props: {
    /** Open state (`v-model`). Default `false`. */
    modelValue: { type: Boolean, default: false },
    /** Logical edge the drawer attaches to. Default `'start'`. */
    side: { type: String as PropType<DrawerSide>, default: 'start' },
    /** Modal mode: renders a backdrop, locks scroll, and traps focus. Default `true`. */
    modal: { type: Boolean, default: true },
    /** Direction override; defaults to the nearest `<RtlProvider>` or `createRtl()` scope. */
    dir: { type: String as PropType<Direction>, default: undefined },
    /** Close on Escape. Default `true`. */
    closeOnEscape: { type: Boolean, default: true },
    /** Close when clicking the backdrop (modal mode). Default `true`. */
    closeOnBackdrop: { type: Boolean, default: true },
    /** Accessible name for the drawer panel. */
    label: { type: String, default: undefined },
  },
  emits: {
    'update:modelValue': (open: boolean) => typeof open === 'boolean',
  },
  slots: Object as SlotsType<{ default: DrawerPanelSlotProps }>,
  setup(props, { attrs, emit, slots }) {
    const open = computed<boolean>({
      get: () => props.modelValue,
      set: value => emit('update:modelValue', value),
    })

    const { placement, dir, panelProps, backdropProps } = useDrawer({
      open,
      side: () => props.side,
      dir: () => props.dir,
      modal: () => props.modal,
      closeOnEscape: () => props.closeOnEscape,
      closeOnBackdrop: () => props.closeOnBackdrop,
      label: () => props.label,
    })

    function enter(vnode: VNode): void {
      const el = vnode.el as HTMLElement | null
      if (!el || typeof el.animate !== 'function') return
      if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const { physical, enterSign } = placement.value
      const horizontal = physical === 'left' || physical === 'right'
      const from = horizontal ? `translateX(${enterSign * 100}%)` : `translateY(${enterSign * 100}%)`
      el.animate({ transform: [from, 'none'] }, 200)
    }

    return () => {
      if (!open.value) return null
      const panel = h('div', {
        ...attrs,
        ...panelProps.value,
        class: ['rtl-drawer-panel', attrs.class],
        style: [attrs.style, panelProps.value.style],
        onVnodeMounted: enter,
      }, slots.default?.({
        close: () => {
          open.value = false
        },
        side: props.side,
        physical: placement.value.physical,
        dir: dir.value,
      }))
      if (!props.modal) return panel
      return [
        h('div', {
          class: 'rtl-drawer-backdrop',
          ...backdropProps.value,
        }),
        panel,
      ]
    }
  },
})

export default DrawerPanel
