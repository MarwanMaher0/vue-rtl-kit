import type { PropType } from 'vue'
import { computed, defineComponent, h, ref } from 'vue'
import { useSwitch } from '../composables/useSwitch'
import { switchThumbOffset } from '../switch'
import type { Direction } from '../types'

/** Props accepted by {@link ToggleSwitch}. */
export interface ToggleSwitchProps {
  /** Whether the switch is on (`v-model`). Omit to manage it internally. */
  modelValue?: boolean
  /** Direction; defaults to the nearest `<RtlProvider>` / `createRtl()` scope, then `'ltr'`. */
  dir?: Direction
  /** Disable toggling, dragging, and keyboard interaction. */
  disabled?: boolean
  /** Accessible name for the switch. */
  label?: string
  /** Thumb travel in pixels between off and on. Default `20`. */
  travel?: number
}

const THUMB = 20

/**
 * An RTL-aware toggle switch (`role="switch"`).
 *
 * Bind `v-model` to a boolean. The thumb rests at the inline start and slides
 * toward the inline end when checked: to the right in LTR and to the left in
 * RTL. Space and Enter toggle, the arrow toward the inline end turns it on,
 * and pointer drags follow the thumb. Direction defaults to the nearest
 * direction scope. The component uses only logical positioning for its base
 * layout, so no stylesheet is required.
 */
export const ToggleSwitch = /*#__PURE__*/ defineComponent({
  name: 'ToggleSwitch',
  props: {
    modelValue: { type: Boolean, default: undefined },
    dir: { type: String as PropType<Direction>, default: undefined },
    disabled: Boolean,
    label: { type: String, default: undefined },
    travel: { type: Number, default: undefined },
  },
  emits: {
    'update:modelValue': (value: boolean) => typeof value === 'boolean',
  },
  setup(props, { emit }) {
    const local = ref(false)
    const model = computed<boolean>({
      get: () => props.modelValue ?? local.value,
      set(next) {
        if (props.modelValue === undefined) local.value = next
        emit('update:modelValue', next)
      },
    })
    const { checked, thumbStyle, rootProps } = useSwitch({
      modelValue: model,
      dir: () => props.dir,
      disabled: () => props.disabled,
      label: () => props.label,
      travel: () => props.travel,
    })

    const distance = Math.abs(switchThumbOffset(true, 'ltr', { travel: props.travel }))

    return () => h('button', {
      ...rootProps.value,
      type: 'button',
      class: 'rtl-switch',
      style: {
        // Let a horizontal touch drag move the thumb; vertical swipes still scroll the page.
        touchAction: 'pan-y',
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        flexShrink: 0,
        boxSizing: 'border-box',
        inlineSize: `${distance + THUMB}px`,
        blockSize: `${THUMB}px`,
        padding: 0,
        margin: 0,
        // Transparent, so it costs nothing normally and shows as a visible edge in forced-colors mode.
        border: '1px solid transparent',
        borderRadius: '999px',
        background: checked.value ? '#2563eb' : '#9ca3af',
        cursor: props.disabled ? 'not-allowed' : 'pointer',
        appearance: 'none',
        verticalAlign: 'middle',
      },
    }, [
      h('span', {
        class: 'rtl-switch-thumb',
        'aria-hidden': 'true',
        'data-checked': checked.value ? 'true' : 'false',
        style: {
          position: 'absolute',
          // The root has a 1px border; start at its outer edge so the thumb spans the whole track.
          insetBlockStart: '-1px',
          insetInlineStart: '-1px',
          display: 'block',
          boxSizing: 'border-box',
          inlineSize: `${THUMB}px`,
          blockSize: `${THUMB}px`,
          border: '1px solid transparent',
          borderRadius: '50%',
          background: '#fff',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.3)',
          ...thumbStyle.value,
        },
      }),
    ])
  },
})

export default ToggleSwitch
