import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { createRtl, useStepper } from '../src'
import type { StepInput, UseStepperReturn } from '../src'

function press(key: string): { key: string, preventDefault: () => void, defaultPrevented: boolean } {
  const event = { key, defaultPrevented: false, preventDefault: () => { event.defaultPrevented = true } }
  return event
}

const STEPS: StepInput[] = ['account', 'shipping', 'payment', 'review']

describe('useStepper', () => {
  it('derives states, navigation and progress from a writable current ref', () => {
    const steps = ref<StepInput[]>([...STEPS])
    const current = ref('shipping')
    const completed = ref<string[]>(['account'])
    const scope = effectScope()
    try {
      const stepper = scope.run(() => useStepper({ steps, current, completed }))!
      expect(stepper.states.value.map(state => state.status)).toEqual(['done', 'current', 'upcoming', 'upcoming'])
      expect(stepper.states.value.map(state => state.reachable)).toEqual([true, true, false, false])
      expect([stepper.canPrev.value, stepper.canNext.value]).toEqual([true, false])
      expect(stepper.progress.value).toEqual({ ratio: 0.25, percent: 25, scaleX: 0.25, transformOrigin: 'left' })
      expect(stepper.dir.value).toBe('ltr')
      expect(stepper.locale.value).toBe('en')

      // `payment` is locked until `shipping` is completed, so next refuses to move.
      expect(stepper.next()).toBe(false)
      expect(current.value).toBe('shipping')
      expect(stepper.prev()).toBe(true)
      expect(current.value).toBe('account')
      expect(stepper.canPrev.value).toBe(false)
      expect(stepper.prev()).toBe(false)

      expect(stepper.goTo('payment')).toBe(false)
      expect(stepper.goTo('nowhere')).toBe(false)
      expect(stepper.goTo('account')).toBe(false)
      expect(current.value).toBe('account')

      const props = stepper.itemProps('account')
      expect(props).toEqual({
        type: 'button',
        'data-step': 'account',
        'data-status': 'current',
        'aria-current': 'step',
        'aria-disabled': undefined,
        tabindex: 0,
        onClick: expect.any(Function),
      })
      expect(stepper.itemProps('shipping')).toMatchObject({ 'data-status': 'upcoming', tabindex: -1 })
      expect(stepper.itemProps('payment')).toMatchObject({ 'aria-disabled': 'true', tabindex: -1 })
      expect(stepper.itemProps('gone')).toMatchObject({ 'data-status': 'upcoming', 'aria-disabled': undefined })
      props.onClick()
      expect(current.value).toBe('account')

      completed.value = ['account', 'shipping']
      stepper.itemProps('payment').onClick()
      expect(current.value).toBe('payment')
    }
    finally {
      scope.stop()
    }
  })

  it('walks the stepper with the list keydown handler, mirrored in RTL', () => {
    const steps = ref<StepInput[]>([...STEPS])
    const current = ref('account')
    const completed = ref<string[]>([])
    const dir = ref<'ltr' | 'rtl'>('ltr')
    const scope = effectScope()
    try {
      const stepper = scope.run(() => useStepper({ steps, current, completed, dir, linear: false }))!
      expect(stepper.listProps.role).toBe('list')

      const forward = press('ArrowRight')
      stepper.listProps.onKeydown(forward)
      expect(forward.defaultPrevented).toBe(true)
      expect(current.value).toBe('shipping')

      stepper.listProps.onKeydown(press('ArrowLeft'))
      expect(current.value).toBe('account')

      stepper.listProps.onKeydown(press('End'))
      expect(current.value).toBe('review')
      const unhandled = press('ArrowUp')
      stepper.listProps.onKeydown(unhandled)
      expect(unhandled.defaultPrevented).toBe(false)

      stepper.listProps.onKeydown(press('Home'))
      expect(current.value).toBe('account')

      dir.value = 'rtl'
      stepper.listProps.onKeydown(press('ArrowLeft'))
      expect(current.value).toBe('shipping')
      stepper.listProps.onKeydown(press('ArrowRight'))
      expect(current.value).toBe('account')
      expect(stepper.progress.value.transformOrigin).toBe('right')

      // Modifier combos, composition and already-handled events are ignored.
      const ignored = { ...press('ArrowLeft'), ctrlKey: true }
      stepper.listProps.onKeydown(ignored)
      const composing = { ...press('ArrowLeft'), isComposing: true }
      stepper.listProps.onKeydown(composing)
      const prevented = { ...press('ArrowLeft'), defaultPrevented: true }
      stepper.listProps.onKeydown(prevented)
      expect(current.value).toBe('account')
    }
    finally {
      scope.stop()
    }
  })

  it('reports progress from the completed steps', () => {
    const steps = ref<StepInput[]>([...STEPS])
    const current = ref('payment')
    const completed = ref<string[]>(['account', 'shipping'])
    const scope = effectScope()
    try {
      const stepper = scope.run(() => useStepper({ steps, current, completed, dir: 'rtl' }))!
      expect(stepper.progress.value).toEqual({ ratio: 0.5, percent: 50, scaleX: 0.5, transformOrigin: 'right' })
      expect(stepper.states.value.map(state => state.reachable)).toEqual([true, true, true, false])
      expect(stepper.itemProps('payment')['aria-current']).toBe('step')
      expect(stepper.itemProps('review')['aria-disabled']).toBe('true')

      // The active step is `current`, not `done`, so completing it unlocks the
      // next step without inflating the progress bar twice.
      completed.value = ['account', 'shipping', 'payment']
      expect(stepper.progress.value.ratio).toBe(0.5)
      expect(stepper.canNext.value).toBe(true)
      expect(stepper.next()).toBe(true)
      expect(current.value).toBe('review')
      expect(stepper.progress.value.ratio).toBe(0.75)
    }
    finally {
      scope.stop()
    }
  })

  it('calls onChange instead of writing to a read-only source', () => {
    const steps = ref<StepInput[]>([...STEPS])
    const current = ref('account')
    const onChange = vi.fn((id: string) => { current.value = id })
    const scope = effectScope()
    try {
      const stepper = scope.run(() => useStepper({ steps, current: () => current.value, onChange, linear: false }))!
      expect(stepper.goTo('review')).toBe(true)
      expect(onChange).toHaveBeenCalledWith('review')
      expect(current.value).toBe('review')
      expect(stepper.goTo('nope')).toBe(false)
      expect(onChange).toHaveBeenCalledTimes(1)
    }
    finally {
      scope.stop()
    }
  })

  it('survives zero steps, a removed current id, steps added on the last step and a direction flip', async () => {
    const steps = ref<StepInput[]>([])
    const current = ref<string | null>('account')
    const completed = ref<string[]>([])
    const dir = ref<'ltr' | 'rtl'>('ltr')
    const scope = effectScope()
    try {
      const stepper = scope.run(() => useStepper({ steps, current, completed, dir }))!

      // Zero steps: nothing to show, nothing to navigate to, no progress.
      expect(stepper.states.value).toEqual([])
      expect(stepper.current.value).toBeNull()
      expect([stepper.canNext.value, stepper.canPrev.value]).toEqual([false, false])
      expect(stepper.progress.value.ratio).toBe(0)
      expect(stepper.next()).toBe(false)
      expect(stepper.prev()).toBe(false)
      expect(stepper.goTo('account')).toBe(false)

      // The current id comes back with the steps.
      steps.value = [...STEPS]
      expect(stepper.current.value).toBe('account')
      expect(stepper.states.value[0]!.status).toBe('current')

      // The current step disappears: the stepper falls back to the furthest
      // reachable step without writing to the model.
      current.value = 'payment'
      completed.value = ['account', 'shipping']
      expect(stepper.current.value).toBe('payment')
      steps.value = ['account', 'shipping', 'review']
      expect(stepper.current.value).toBe('review')
      expect(current.value).toBe('payment')
      expect(stepper.states.value.map(state => state.status)).toEqual(['done', 'done', 'current'])

      // A step appended while the flow sits on its last step stays locked.
      const sitting = ref('review')
      const appended = scope.run(() => useStepper({ steps, current: sitting, completed }))!
      steps.value = ['account', 'shipping', 'review', 'confirm']
      expect(appended.current.value).toBe('review')
      expect(appended.states.value.map(state => state.reachable)).toEqual([true, true, true, false])
      expect(appended.canNext.value).toBe(false)
      completed.value = ['account', 'shipping', 'review']
      expect(appended.canNext.value).toBe(true)
      expect(appended.next()).toBe(true)
      expect(sitting.value).toBe('confirm')

      // The same for the resolved fallback: it follows the frontier.
      expect(stepper.current.value).toBe('confirm')
      expect(stepper.canNext.value).toBe(false)
      expect(stepper.canPrev.value).toBe(true)
      expect(current.value).toBe('payment')

      // A direction flip mirrors the keys and the fill without touching the model.
      const before = stepper.progress.value
      dir.value = 'rtl'
      await nextTick()
      expect(stepper.dir.value).toBe('rtl')
      expect(stepper.progress.value).toEqual({ ...before, transformOrigin: 'right' })
      stepper.listProps.onKeydown(press('ArrowLeft'))
      expect(current.value).toBe('payment')
      stepper.listProps.onKeydown(press('ArrowRight'))
      expect(current.value).toBe('review')
      expect(stepper.current.value).toBe('review')
    }
    finally {
      scope.stop()
    }
  })

  it('takes its direction and locale from the nearest direction scope', async () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
    const current = ref('account')
    let stepper!: UseStepperReturn
    const wrapper = mount(defineComponent({
      setup() {
        stepper = useStepper({ steps: STEPS, current, linear: false })
        return () => h('div')
      },
    }), { global: { plugins: [rtl] } })
    try {
      expect(stepper.dir.value).toBe('rtl')
      expect(stepper.locale.value).toBe('ar')
      expect(stepper.progress.value.transformOrigin).toBe('right')

      rtl.setLocale('en')
      await nextTick()
      expect(stepper.dir.value).toBe('ltr')
      expect(stepper.locale.value).toBe('en')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })
})
