import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, hasInjectionContext, inject, isReadonly, isRef, toValue } from 'vue'
import { directionScopeKey } from '../keys'
import type { ProgressInlineResult, StepIdList, StepInput, StepState, StepStatesOptions, StepStatus } from '../stepper'
import { progressInline, stepKeyboard, stepperDirection, stepStates } from '../stepper'
import type { Direction } from '../types'

/** The keyboard event shape {@link UseStepperReturn.listProps} needs. */
export type StepperKeyEvent = Pick<KeyboardEvent, 'key' | 'preventDefault'>
  & Partial<Pick<KeyboardEvent, 'defaultPrevented' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing'>>

/** Options for {@link useStepper}. */
export interface UseStepperOptions {
  /** The steps, in logical order. A ref, a getter, or a plain array. */
  steps: MaybeRefOrGetter<readonly StepInput[]>
  /**
   * The active step id. A writable ref is written to on navigation; pass a
   * getter plus `onChange` to keep the state somewhere else.
   */
  current: MaybeRefOrGetter<string | null | undefined>
  /** Whether steps unlock in order. Default `true`. */
  linear?: MaybeRefOrGetter<boolean | undefined>
  /** Direction override. Defaults to the nearest direction scope, then the locale. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Locale for the generated step labels. Defaults to the nearest scope, then `'en'`. */
  locale?: MaybeRefOrGetter<string | undefined>
  /** Ids of completed steps. */
  completed?: MaybeRefOrGetter<StepIdList | undefined>
  /** Ids of steps holding an error. */
  errors?: MaybeRefOrGetter<StepIdList | undefined>
  /** Ids of optional steps. */
  optional?: MaybeRefOrGetter<StepIdList | undefined>
  /** Handle navigation requests instead of writing to `current`. */
  onChange?: (id: string) => void
}

/** Ready-to-bind attributes and handlers for one step control. */
export interface StepperItemProps {
  type: 'button'
  'data-step': string
  'data-status': StepStatus
  'aria-current': 'step' | undefined
  'aria-disabled': 'true' | undefined
  tabindex: 0 | -1
  onClick: () => void
}

/** Ready-to-bind attributes and handlers for the step list container. */
export interface StepperListProps {
  role: 'list'
  onKeydown: (event: StepperKeyEvent) => void
}

/** Reactive stepper state and bindings returned by {@link useStepper}. */
export interface UseStepperReturn {
  /** Resolved state of every step, in logical order. */
  states: ComputedRef<StepState[]>
  /** The active step id: the given id, the first step when none is given, or the furthest reachable step when the given id is gone. */
  current: ComputedRef<string | null>
  /** Resolved direction. */
  dir: ComputedRef<Direction>
  /** Resolved locale. */
  locale: ComputedRef<string>
  /** Move to the next reachable step. Returns whether the request was accepted. */
  next: () => boolean
  /** Move to the previous reachable step. Returns whether the request was accepted. */
  prev: () => boolean
  /** Move to a step by id. Refuses unknown and unreachable steps. */
  goTo: (id: string) => boolean
  /** Whether {@link UseStepperReturn.next} has somewhere to go. */
  canNext: ComputedRef<boolean>
  /** Whether {@link UseStepperReturn.prev} has somewhere to go. */
  canPrev: ComputedRef<boolean>
  /** Attributes and handlers for one step control. */
  itemProps: (id: string) => StepperItemProps
  /** Attributes and handlers for the step list container. */
  listProps: StepperListProps
  /** Direction-aware progress of the completed steps. */
  progress: ComputedRef<ProgressInlineResult>
}

/**
 * Manage a direction-aware wizard or stepper.
 *
 * Steps keep their logical order; `dir` positions them. The inline-end arrow
 * moves forward and the inline-start arrow moves back, so the same keys walk
 * the wizard the way the fill grows. Navigation refuses unknown and unreachable
 * steps: in linear mode a step unlocks only once every required step before it
 * is completed.
 *
 * The composable touches no DOM API and sets no listener, so it is safe during
 * SSR. Direction resolves from `dir`, then the nearest `<RtlProvider>` /
 * `createRtl()` scope, then the resolved locale.
 *
 * @example
 * const { states, next, prev, canNext, itemProps, listProps } = useStepper({
 *   steps: stepsRef,
 *   current: currentRef,
 * })
 */
export function useStepper(options: UseStepperOptions): UseStepperReturn {
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const locale = computed(() => toValue(options.locale) ?? context?.locale.value ?? 'en')
  const dir = computed<Direction>(() => toValue(options.dir) ?? context?.dir.value ?? stepperDirection(locale.value))
  const linear = computed(() => toValue(options.linear) ?? true)
  const source = options.current

  const list = (): readonly StepInput[] => {
    const steps = toValue(options.steps)
    return Array.isArray(steps) ? steps : []
  }

  const baseOptions = (): StepStatesOptions => ({
    current: null,
    completed: toValue(options.completed),
    errors: toValue(options.errors),
    optional: toValue(options.optional),
    linear: linear.value,
  })

  /**
   * The resolved steps. The active id comes from `current` when it still names
   * a step; a `current` id that is gone falls back to the furthest reachable
   * step, so removing a step mid-flow never leaves the stepper without a
   * current step and never writes to the model behind the caller's back. No id
   * at all (`null` or `undefined`) starts the flow on the first step.
   */
  const states = computed<StepState[]>(() => {
    const steps = list()
    const base = baseOptions()
    const id = toValue(source) ?? null
    const first = stepStates(steps, { ...base, current: id })
    if (first.length === 0 || first.some(state => state.status === 'current')) return first
    const reachable = first.filter(state => state.reachable)
    const fallback = (id === null ? first[0] : reachable[reachable.length - 1] ?? first[0])!
    return stepStates(steps, { ...base, current: fallback.id })
  })

  const current = computed<string | null>(() =>
    states.value.find(state => state.status === 'current')?.id ?? null)

  const move = (key: string): string | null =>
    stepKeyboard(key, { states: states.value, current: current.value, dir: dir.value })

  const nextId = computed(() => move(dir.value === 'rtl' ? 'ArrowLeft' : 'ArrowRight'))
  const prevId = computed(() => move(dir.value === 'rtl' ? 'ArrowRight' : 'ArrowLeft'))

  function canGoTo(id: string): boolean {
    const state = states.value.find(candidate => candidate.id === id)
    return Boolean(state && state.reachable && state.id !== current.value)
  }

  function goTo(id: string): boolean {
    if (!canGoTo(id)) return false
    if (options.onChange) options.onChange(id)
    else if (isRef(source) && !isReadonly(source)) (source as Ref<string | null | undefined>).value = id
    return true
  }

  const next = (): boolean => (nextId.value === null ? false : goTo(nextId.value))
  const prev = (): boolean => (prevId.value === null ? false : goTo(prevId.value))

  const progress = computed<ProgressInlineResult>(() => progressInline(
    states.value.filter(state => state.status === 'done').length,
    { min: 0, max: states.value.length, dir: dir.value },
  ))

  function itemProps(id: string): StepperItemProps {
    const state = states.value.find(candidate => candidate.id === id)
    return {
      type: 'button',
      'data-step': id,
      'data-status': state?.status ?? 'upcoming',
      'aria-current': state?.status === 'current' ? 'step' : undefined,
      'aria-disabled': state?.reachable === false ? 'true' : undefined,
      tabindex: state?.status === 'current' ? 0 : -1,
      onClick: () => { goTo(id) },
    }
  }

  const listProps: StepperListProps = {
    role: 'list',
    onKeydown(event: StepperKeyEvent): void {
      if (event.defaultPrevented || event.isComposing
        || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const target = move(event.key)
      if (target === null) return
      event.preventDefault()
      goTo(target)
    },
  }

  return {
    states,
    current,
    dir,
    locale,
    next,
    prev,
    goTo,
    canNext: computed(() => nextId.value !== null),
    canPrev: computed(() => prevId.value !== null),
    itemProps,
    listProps,
    progress,
  }
}
