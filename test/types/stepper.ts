import type { ComputedRef, Ref } from 'vue'
import { h, ref } from 'vue'
import {
  progressInline,
  stepKeyboard,
  stepStates,
  stepperAria,
  stepProgressLabel,
  StepperNav,
  useStepper,
} from 'vue-rtl-kit'
import type {
  ProgressInlineOptions,
  ProgressInlineResult,
  StepInput,
  StepKeyboardOptions,
  StepperAriaAttrs,
  StepperContentSlotProps,
  StepperItemProps,
  StepperKeyEvent,
  StepperListProps,
  StepperStepSlotProps,
  StepStatesOptions,
  StepState,
  StepStatus,
  UseStepperOptions,
  UseStepperReturn,
} from 'vue-rtl-kit'

export const progressOptions: ProgressInlineOptions = { min: 0, max: 10, dir: 'rtl' }
export const progress: ProgressInlineResult = progressInline(5, progressOptions)
export const origin: 'left' | 'right' = progress.transformOrigin
export const ratio: number = progress.ratio

export const steps: StepInput[] = ['account', { id: 'shipping', optional: true }, 'payment']
export const stateOptions: StepStatesOptions = {
  current: 'account',
  completed: new Set(['account']),
  errors: [],
  optional: ['shipping'],
  linear: true,
}
export const states: StepState[] = stepStates(steps, stateOptions)
export const status: StepStatus = states[0]!.status
export const keyboardOptions: StepKeyboardOptions = { states, current: 'account', dir: 'rtl' }
export const target: string | null = stepKeyboard('ArrowLeft', keyboardOptions)
export const aria: StepperAriaAttrs = stepperAria(states[0]!, { total: 3, label: 'Account' })
export const label: string = stepProgressLabel(0, 3, 'ar')

const current = ref<string | null>('account')
export const options: UseStepperOptions = {
  steps: ref<StepInput[]>(steps),
  current,
  linear: ref(false),
  dir: () => 'rtl',
  onChange: (id: string) => { current.value = id },
}
export const stepper: UseStepperReturn = useStepper(options)
export const stepperStates: ComputedRef<StepState[]> = stepper.states
export const canNext: ComputedRef<boolean> = stepper.canNext
export const currentId: ComputedRef<string | null> = stepper.current
export const item: StepperItemProps = stepper.itemProps('account')
export const list: StepperListProps = stepper.listProps
export const keydown: (event: StepperKeyEvent) => void = list.onKeydown
export const moved: boolean = stepper.goTo('payment')
export const currentRef: Ref<string | null> = current

export const nav = h(StepperNav, {
  steps,
  current: 'account',
  linear: false,
  dir: 'rtl',
  'onUpdate:current': (id: string) => { current.value = id },
})

export const stepSlot: StepperStepSlotProps = { state: states[0]!, dir: 'rtl' }
export const contentSlot: StepperContentSlotProps = { state: states[0] ?? null, dir: 'rtl' }

export function slots(component: InstanceType<typeof StepperNav>): void {
  component.$slots.step?.(stepSlot)
  component.$slots.content?.(contentSlot)
}

// @ts-expect-error Only "ltr" and "rtl" are directions.
progressInline(1, { dir: 'auto' })
// @ts-expect-error The current step id is required.
stepStates(steps, { completed: [] })
// @ts-expect-error "pending" is not a step status.
export const unknownStatus: StepStatus = 'pending'
// @ts-expect-error A step id is a string.
stepper.goTo(1)
// @ts-expect-error The steps prop is required.
h(StepperNav, { current: 'account' })
