import type { PropType, SlotsType, VNode } from 'vue'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useStepper } from '../composables/useStepper'
import type { StepInput, StepState } from '../stepper'
import { stepNumber } from '../stepper'
import type { Direction } from '../types'

/** Slot props of the `step` slot. */
export interface StepperStepSlotProps {
  /** The resolved step: `id`, `index`, `status` and `reachable`. */
  state: StepState
  /** Resolved direction. */
  dir: Direction
}

/** Slot props of the `content` slot. */
export interface StepperContentSlotProps {
  /** The active step, or `null` when the stepper has no steps. */
  state: StepState | null
  /** Resolved direction. */
  dir: Direction
}

/** Logical-property styles shared by the rendered parts. */
const LIST_STYLE = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '0.25rem',
} as const

const ITEM_STYLE = { display: 'flex', alignItems: 'center' } as const

const CONNECTOR_STYLE = {
  flex: 'none',
  inlineSize: '1.5rem',
  blockSize: '1px',
  marginInline: '0.25rem',
  background: 'currentColor',
  opacity: 0.4,
} as const

const TRACK_STYLE = {
  overflow: 'hidden',
  inlineSize: '100%',
  blockSize: '0.25rem',
  marginBlock: '0.5rem',
  background: 'color-mix(in srgb, currentColor 25%, transparent)',
} as const

/**
 * Direction-aware wizard navigation with connectors and a progress bar.
 *
 * Steps keep their logical order and `dir` positions them. The progress fill
 * grows from the inline start (the right edge in RTL), connectors use logical
 * properties only, and unreachable steps stay focusable but refuse navigation.
 * Safe to render on the server. Import it locally; it is not registered
 * globally.
 */
export const StepperNav = /*#__PURE__*/ defineComponent({
  name: 'StepperNav',
  props: {
    steps: { type: Array as PropType<readonly StepInput[]>, required: true },
    current: { type: String as PropType<string | null>, default: undefined },
    linear: { type: Boolean, default: true },
    dir: { type: String as PropType<Direction>, default: undefined },
    locale: { type: String, default: undefined },
    completed: { type: Array as PropType<readonly string[]>, default: undefined },
    errors: { type: Array as PropType<readonly string[]>, default: undefined },
    optional: { type: Array as PropType<readonly string[]>, default: undefined },
    label: { type: String, default: undefined },
  },
  emits: ['update:current'],
  slots: Object as SlotsType<{
    step: StepperStepSlotProps
    content: StepperContentSlotProps
  }>,
  setup(props, { emit, slots }) {
    const local = ref<string | null>(null)
    const root = ref<HTMLElement | null>(null)
    const stepper = useStepper({
      steps: () => props.steps,
      current: () => (props.current === undefined ? local.value : props.current),
      linear: () => props.linear,
      dir: () => props.dir,
      locale: () => props.locale,
      completed: () => props.completed,
      errors: () => props.errors,
      optional: () => props.optional,
      onChange(id) {
        if (props.current === undefined) local.value = id
        emit('update:current', id)
        // Keep the roving tab stop under the pointer and the keyboard: a
        // request always starts inside the stepper, so focus follows the new
        // current step once it has rendered.
        nextTick(() => root.value?.querySelector<HTMLElement>('[aria-current="step"]')?.focus())
      },
    })

    return () => {
      const states = stepper.states.value
      const dir = stepper.dir.value
      const locale = stepper.locale.value
      const arabic = /^ar(?:[-_]|$)/i.test(locale.trim())
      // Only Arabic is declared; other locales leave `lang` to the page.
      const lang = arabic ? 'ar' : undefined
      const total = states.length
      const currentState = states.find(state => state.status === 'current') ?? null
      const progress = stepper.progress.value
      const done = states.filter(state => state.status === 'done').length

      const items = states.map((state, position): VNode => {
        const content = slots.step?.({ state, dir }) ?? stepNumber(state.index + 1, locale)

        return h('li', {
          key: state.id,
          class: 'rtl-stepper-item',
          role: 'listitem',
          style: ITEM_STYLE,
        }, [
          h('button', { ...stepper.itemProps(state.id), class: 'rtl-stepper-button' }, content),
          position < total - 1
            ? h('span', {
                class: 'rtl-stepper-connector',
                'aria-hidden': 'true',
                style: CONNECTOR_STYLE,
              })
            : null,
        ])
      })

      const children: VNode[] = [
        h('div', {
          class: 'rtl-stepper-list',
          'aria-label': props.label ?? (arabic ? 'الخطوات' : 'Steps'),
          style: LIST_STYLE,
          ...stepper.listProps,
        }, items),
      ]

      if (total > 0) {
        children.push(h('div', {
          class: 'rtl-stepper-progress',
          role: 'progressbar',
          'aria-valuemin': 0,
          'aria-valuemax': total,
          'aria-valuenow': done,
          'aria-label': arabic ? 'التقدم' : 'Progress',
          style: TRACK_STYLE,
        }, [
          h('div', {
            class: 'rtl-stepper-fill',
            style: {
              inlineSize: '100%',
              blockSize: '100%',
              transform: `scaleX(${progress.scaleX})`,
              transformOrigin: progress.transformOrigin,
              background: 'currentColor',
            },
          }),
        ]))
      }

      const panel = slots.content?.({ state: currentState, dir })
      if (panel) children.push(h('div', { class: 'rtl-stepper-content' }, panel))

      return h('div', { class: 'rtl-stepper', dir, lang, ref: root }, children)
    }
  },
})
