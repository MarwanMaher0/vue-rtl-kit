import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { StepperNav } from '../../src'
import { attachHost, removeHosts } from './hosts'

const STEPS = ['account', 'shipping', 'payment', 'review']

describe('StepperNav in real Chromium', () => {
  afterEach(removeHosts)

  it('grows the progress fill from the right edge in dir="rtl" and from the left in dir="ltr"', async () => {
    const host = attachHost(document.createElement('section'))
    host.dir = 'ltr'
    host.style.inlineSize = '320px'
    const dir = ref<'ltr' | 'rtl'>('rtl')
    const completed = ref<string[]>(['account'])
    const current = ref('payment')
    const wrapper = mount(defineComponent({
      setup() {
        return () => h(StepperNav, {
          steps: STEPS,
          current: current.value,
          completed: completed.value,
          dir: dir.value,
          locale: 'ar',
          'onUpdate:current': (id: string) => { current.value = id },
        })
      },
    }), { attachTo: host })

    const root = wrapper.get('.rtl-stepper').element
    const track = wrapper.get('[role="progressbar"]').element
    const fill = wrapper.get('.rtl-stepper-fill').element
    const trackRect = (): DOMRect => track.getBoundingClientRect()
    const fillRect = (): DOMRect => fill.getBoundingClientRect()
    const buttons = (): HTMLElement[] => wrapper.findAll('button').map(button => button.element)

    try {
      expect(getComputedStyle(root).direction).toBe('rtl')
      expect((fill as HTMLElement).style.transformOrigin).toContain('right')
      expect(trackRect().width).toBeGreaterThan(0)
      // The resolved transform origin sits on the right edge of the track.
      expect(Number.parseFloat(getComputedStyle(fill).transformOrigin)).toBeCloseTo(trackRect().width, 1)

      // One of four steps done: a quarter of the bar, anchored to the right edge.
      expect(fillRect().width).toBeCloseTo(trackRect().width * 0.25, 1)
      expect(fillRect().right).toBeCloseTo(trackRect().right, 1)
      expect(fillRect().left).toBeCloseTo(trackRect().right - trackRect().width * 0.25, 1)

      // The steps themselves run right to left, and so do their connectors.
      expect(buttons()[0]!.getBoundingClientRect().left)
        .toBeGreaterThan(buttons()[1]!.getBoundingClientRect().left)
      const connectors = wrapper.findAll('.rtl-stepper-connector').map(node => node.element)
      expect(connectors).toHaveLength(3)
      expect(connectors[0]!.getBoundingClientRect().left)
        .toBeGreaterThan(connectors[1]!.getBoundingClientRect().left)
      for (const connector of connectors) {
        const style = (connector as HTMLElement).style
        expect(style.cssText).toContain('margin-inline')
        expect(style.cssText).not.toMatch(/margin-(?:left|right)/)
        expect(getComputedStyle(connector).marginInlineStart).toBe('4px')
        expect(getComputedStyle(connector).marginInlineEnd).toBe('4px')
      }

      // Half done: the fill still ends at the right edge and doubles in width.
      completed.value = ['account', 'shipping']
      await nextTick()
      expect(fillRect().width).toBeCloseTo(trackRect().width * 0.5, 1)
      expect(fillRect().right).toBeCloseTo(trackRect().right, 1)

      // Flipping the direction moves the anchor to the left edge without a re-mount.
      dir.value = 'ltr'
      await nextTick()
      expect(getComputedStyle(root).direction).toBe('ltr')
      expect((fill as HTMLElement).style.transformOrigin).toContain('left')
      expect(Number.parseFloat(getComputedStyle(fill).transformOrigin)).toBeCloseTo(0, 1)
      expect(fillRect().left).toBeCloseTo(trackRect().left, 1)
      expect(fillRect().right).toBeCloseTo(trackRect().left + trackRect().width * 0.5, 1)
      expect(buttons()[0]!.getBoundingClientRect().left)
        .toBeLessThan(buttons()[1]!.getBoundingClientRect().left)

      // Nothing done: the fill collapses onto the inline start edge.
      completed.value = []
      await nextTick()
      expect(fillRect().width).toBeCloseTo(0, 1)
      expect(fillRect().left).toBeCloseTo(trackRect().left, 1)

      // Three of four done (the active step is never counted as done): the
      // fill grows from the left edge and stops three quarters along.
      completed.value = ['account', 'shipping', 'review']
      await nextTick()
      expect(fillRect().width).toBeCloseTo(trackRect().width * 0.75, 1)
      expect(fillRect().left).toBeCloseTo(trackRect().left, 1)
      expect(fillRect().right).toBeCloseTo(trackRect().left + trackRect().width * 0.75, 1)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('walks the steps with visual arrow keys and keeps a single tab stop', async () => {
    const host = attachHost(document.createElement('section'))
    host.dir = 'ltr'
    const dir = ref<'ltr' | 'rtl'>('rtl')
    const current = ref('shipping')
    const changed: string[] = []
    const wrapper = mount(defineComponent({
      setup() {
        return () => h('div', [
          h('button', { type: 'button', id: 'before' }, 'Before'),
          h(StepperNav, {
            steps: STEPS,
            current: current.value,
            completed: ['account', 'shipping'],
            dir: dir.value,
            locale: 'ar',
            'onUpdate:current': (id: string) => {
              changed.push(id)
              current.value = id
            },
          }),
          h('button', { type: 'button', id: 'after' }, 'After'),
        ])
      },
    }), { attachTo: host })

    const step = (id: string): HTMLButtonElement =>
      wrapper.get<HTMLButtonElement>(`button[data-step="${id}"]`).element
    const press = async (keys: string): Promise<void> => {
      await userEvent.keyboard(keys)
      await nextTick()
      await nextTick()
    }

    try {
      expect(getComputedStyle(wrapper.get('.rtl-stepper').element).direction).toBe('rtl')
      step('shipping').focus()
      expect(document.activeElement).toBe(step('shipping'))
      expect(wrapper.findAll('[tabindex="0"]').map(node => node.element)).toEqual([step('shipping')])

      await press('{ArrowLeft}')
      expect(document.activeElement?.getAttribute('data-step')).toBe('payment')
      expect(step('payment').getAttribute('aria-current')).toBe('step')
      await press('{ArrowRight}')
      expect(document.activeElement?.getAttribute('data-step')).toBe('shipping')
      await press('{End}')
      // `review` is locked until `payment` is completed, so End stops there.
      expect(document.activeElement?.getAttribute('data-step')).toBe('payment')
      expect(step('review').getAttribute('aria-disabled')).toBe('true')
      await press('{Home}')
      expect(document.activeElement?.getAttribute('data-step')).toBe('account')

      dir.value = 'ltr'
      await nextTick()
      expect(getComputedStyle(wrapper.get('.rtl-stepper').element).direction).toBe('ltr')
      await press('{ArrowRight}')
      expect(document.activeElement?.getAttribute('data-step')).toBe('shipping')
      expect(changed).toEqual(['payment', 'shipping', 'payment', 'account', 'shipping'])
    }
    finally {
      wrapper.unmount()
    }
  })
})
