import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { StepperNav } from '../src'
import type { StepInput } from '../src'

const STEPS: StepInput[] = ['account', 'shipping', 'payment']

describe('StepperNav', () => {
  it('declares lang only for Arabic and leaves it to the page for other locales', () => {
    const english = mount(StepperNav, { props: { steps: STEPS, current: 'account', locale: 'en' } })
    const french = mount(StepperNav, { props: { steps: STEPS, current: 'account', locale: 'fr' } })
    const arabic = mount(StepperNav, { props: { steps: STEPS, current: 'account', locale: 'ar' } })
    try {
      expect(english.get('.rtl-stepper').attributes('lang')).toBeUndefined()
      expect(french.get('.rtl-stepper').attributes('lang')).toBeUndefined()
      expect(arabic.get('.rtl-stepper').attributes('lang')).toBe('ar')
    }
    finally {
      english.unmount()
      french.unmount()
      arabic.unmount()
    }
  })

  it('renders a direction-aware list, connectors, a progress bar and the step content', () => {
    const wrapper = mount(StepperNav, {
      props: { steps: STEPS, current: 'shipping', completed: ['account'], locale: 'ar-EG' },
      slots: { content: ({ state }: { state: { id: string } | null }) => h('p', state?.id ?? 'none') },
    })
    try {
      const root = wrapper.get('.rtl-stepper')
      expect(root.attributes()).toMatchObject({ dir: 'rtl', lang: 'ar' })

      const list = wrapper.get('[role="list"]')
      expect(list.attributes('role')).toBe('list')
      expect(list.attributes('aria-label')).toBe('الخطوات')
      expect(list.findAll('li[role="listitem"]')).toHaveLength(3)
      expect(list.findAll('.rtl-stepper-connector')).toHaveLength(2)
      expect(list.findAll('.rtl-stepper-connector').every(node => node.attributes('aria-hidden') === 'true')).toBe(true)

      const buttons = list.findAll('button')
      expect(buttons.map(button => button.text())).toEqual(['١', '٢', '٣'])
      expect(buttons.map(button => button.attributes('data-step'))).toEqual(['account', 'shipping', 'payment'])
      expect(buttons.map(button => button.attributes('data-status'))).toEqual(['done', 'current', 'upcoming'])
      expect(buttons.every(button => button.attributes('aria-label') === undefined)).toBe(true)
      expect(buttons[1]!.attributes()).toMatchObject({ 'aria-current': 'step', tabindex: '0' })
      expect(buttons[2]!.attributes()).toMatchObject({ 'aria-disabled': 'true', tabindex: '-1' })
      expect(buttons.every(button => button.attributes('type') === 'button')).toBe(true)

      const bar = wrapper.get('[role="progressbar"]')
      expect(bar.attributes()).toMatchObject({
        'aria-valuemin': '0',
        'aria-valuemax': '3',
        'aria-valuenow': '1',
        'aria-label': 'التقدم',
      })
      const fill = bar.get('.rtl-stepper-fill')
      expect(fill.attributes('style')).toContain('transform-origin: right')
      expect(fill.attributes('style')).toContain('scaleX(0.3333333333333333)')

      expect(wrapper.get('.rtl-stepper-content').text()).toBe('shipping')
      expect(wrapper.html()).not.toContain('v-html')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('uses logical properties only for the connectors and the track', () => {
    const wrapper = mount(StepperNav, { props: { steps: STEPS, current: 'account' } })
    try {
      const styles = [
        wrapper.get('.rtl-stepper-connector').attributes('style') ?? '',
        wrapper.get('.rtl-stepper-progress').attributes('style') ?? '',
        wrapper.get('.rtl-stepper-fill').attributes('style') ?? '',
        wrapper.get('[role="list"]').attributes('style') ?? '',
      ].join(' ')
      expect(styles).toContain('inline-size')
      expect(styles).toContain('margin-inline')
      expect(styles).not.toMatch(/(?:^|[\s;])(?:left|right|margin-left|margin-right|padding-left|padding-right|border-left|border-right)\s*:/)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('emits update:current, refuses unreachable steps and answers the keyboard', async () => {
    const wrapper = mount(StepperNav, { props: { steps: STEPS, current: 'account' } })
    try {
      const list = wrapper.get('[role="list"]')
      await wrapper.get('button[data-step="payment"]').trigger('click')
      expect(wrapper.emitted('update:current')).toBeUndefined()

      await list.trigger('keydown', { key: 'ArrowRight' })
      expect(wrapper.emitted('update:current')).toBeUndefined()

      await wrapper.setProps({ completed: ['account', 'shipping'], current: 'shipping' })
      await list.trigger('keydown', { key: 'ArrowRight' })
      expect(wrapper.emitted('update:current')).toEqual([['payment']])
      expect(wrapper.get('[aria-current="step"]').attributes('data-step')).toBe('shipping')

      await wrapper.setProps({ dir: 'rtl' })
      expect(wrapper.get('.rtl-stepper').attributes('dir')).toBe('rtl')
      expect(wrapper.get('.rtl-stepper-fill').attributes('style')).toContain('transform-origin: right')
      await list.trigger('keydown', { key: 'ArrowRight' })
      expect(wrapper.emitted('update:current')).toEqual([['payment'], ['account']])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('manages its own selection when current is not bound', async () => {
    const wrapper = mount(StepperNav, { props: { steps: STEPS, linear: false } })
    try {
      expect(wrapper.get('[aria-current="step"]').attributes('data-step')).toBe('account')
      await wrapper.get('button[data-step="payment"]').trigger('click')
      expect(wrapper.get('[aria-current="step"]').attributes('data-step')).toBe('payment')
      expect(wrapper.emitted('update:current')).toEqual([['payment']])
      await wrapper.get('[role="list"]').trigger('keydown', { key: 'Home' })
      expect(wrapper.get('[aria-current="step"]').attributes('data-step')).toBe('account')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders nothing to navigate when there are no steps', () => {
    const wrapper = mount(StepperNav, { props: { steps: [] } })
    try {
      expect(wrapper.findAll('li')).toHaveLength(0)
      expect(wrapper.find('[role="progressbar"]').exists()).toBe(false)
      expect(wrapper.find('[aria-current]').exists()).toBe(false)
      expect(wrapper.get('[role="list"]').attributes('role')).toBe('list')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('follows a removed current id, appended steps and a direction flip', async () => {
    const wrapper = mount(StepperNav, {
      props: { steps: STEPS, current: 'payment', completed: ['account', 'shipping'] },
    })
    try {
      expect(wrapper.get('[aria-current="step"]').attributes('data-step')).toBe('payment')

      await wrapper.setProps({ steps: ['account', 'shipping'] })
      expect(wrapper.get('[aria-current="step"]').attributes('data-step')).toBe('shipping')
      expect(wrapper.emitted('update:current')).toBeUndefined()

      await wrapper.setProps({ steps: [...STEPS, 'review'] })
      expect(wrapper.findAll('li')).toHaveLength(4)
      expect(wrapper.get('button[data-step="review"]').attributes('aria-disabled')).toBe('true')

      await wrapper.setProps({ dir: 'rtl' })
      await nextTick()
      expect(wrapper.get('.rtl-stepper').attributes('dir')).toBe('rtl')
      expect(wrapper.get('.rtl-stepper-fill').attributes('style')).toContain('transform-origin: right')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('passes slot props while keeping the buttons and their behavior', async () => {
    const step = vi.fn(({ state }: { state: { id: string } }) => h('strong', state.id))
    const content = vi.fn(({ state, dir }: { state: { id: string } | null, dir: string }) => h('em', `${state?.id}:${dir}`))
    const wrapper = mount(StepperNav, {
      props: { steps: STEPS, current: 'shipping', completed: ['account'], linear: false },
      slots: { step, content },
    })
    try {
      expect(wrapper.findAll('button strong').map(node => node.text())).toEqual(['account', 'shipping', 'payment'])
      expect(step).toHaveBeenCalledWith({
        state: expect.objectContaining({ id: 'shipping', index: 1, status: 'current', reachable: true }),
        dir: 'ltr',
      })
      expect(wrapper.get('.rtl-stepper-content em').text()).toBe('shipping:ltr')
      expect(content).toHaveBeenCalledWith({ state: expect.objectContaining({ id: 'shipping' }), dir: 'ltr' })

      await wrapper.get('button[data-step="payment"]').trigger('click')
      expect(wrapper.emitted('update:current')).toEqual([['payment']])
    }
    finally {
      wrapper.unmount()
    }
  })
})
