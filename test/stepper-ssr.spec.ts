// @vitest-environment node
/**
 * Stepper rendering with no `window` and no `document`. Importing the module,
 * building the state and rendering the component must not touch the DOM.
 */
import { describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  createRtl,
  progressInline,
  StepperNav,
  stepKeyboard,
  stepStates,
  stepperAria,
  stepProgressLabel,
  useStepper,
} from '../src'

describe('stepper SSR', () => {
  it('imports and computes stepper state without a window or a document', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const states = stepStates(['account', 'shipping', 'payment'], {
      current: 'shipping',
      completed: ['account'],
    })
    expect(states.map(state => state.status)).toEqual(['done', 'current', 'upcoming'])
    expect(stepKeyboard('ArrowLeft', { states, current: 'shipping', dir: 'rtl' })).toBeNull()
    expect(stepperAria(states[0]!, { total: 3, locale: 'ar' })['aria-label']).toBe('الخطوة ١ من ٣ خطوات')
    expect(stepProgressLabel(0, 3)).toBe('Step 1 of 3')
    expect(progressInline(50, { dir: 'rtl' })).toEqual({
      ratio: 0.5,
      percent: 50,
      scaleX: 0.5,
      transformOrigin: 'right',
    })
  })

  it('runs useStepper inside a server render', async () => {
    const current = ref('shipping')
    const app = createSSRApp(defineComponent({
      setup() {
        const stepper = useStepper({
          steps: ['account', 'shipping', 'payment'],
          current,
          completed: ['account'],
          dir: () => 'rtl',
          locale: () => 'ar',
        })
        return () => h('ol', stepper.listProps, stepper.states.value.map(state =>
          h('li', { key: state.id }, h('button', stepper.itemProps(state.id), state.id))))
      },
    }))
    const html = await renderToString(app)

    expect(html).toMatch(/<ol role="list">/)
    expect(html.match(/aria-current="step"/g)).toHaveLength(1)
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(1)
    expect(html).toContain('data-status="current"')
  })

  it('renders StepperNav from the root export without a window or document', async () => {
    const app = createSSRApp({
      render: () => h(StepperNav, {
        steps: ['account', 'shipping', 'payment'],
        current: 'shipping',
        completed: ['account'],
        locale: 'ar-MA',
      }),
    })
    const html = await renderToString(app)

    expect(html).toMatch(/<div class="rtl-stepper" dir="rtl" lang="ar">/)
    expect(html).toMatch(/<div class="rtl-stepper-list"[^>]*role="list"/)
    expect(html).toContain('aria-label="الخطوات"')
    expect(html.match(/<li [^>]*role="listitem"/g)).toHaveLength(3)
    expect(html.match(/class="rtl-stepper-connector"/g)).toHaveLength(2)
    expect(html).toMatch(/<button[^>]*aria-current="step"[^>]*>٢<\/button>/)
    expect(html).toContain('role="progressbar"')
    expect(html).toContain('transform-origin:right')
    expect(html).not.toContain('undefined')
  })

  it('renders an empty stepper and a scope-driven direction on the server', async () => {
    const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
    const app = createSSRApp({
      render: () => h('div', [
        h(StepperNav, { steps: [] }),
        h(StepperNav, { steps: ['a', 'b'] }),
      ]),
    })
    app.use(rtl)
    try {
      const html = await renderToString(app)
      expect(html.match(/role="progressbar"/g)).toHaveLength(1)
      expect(html.match(/<li /g)).toHaveLength(2)
      expect(html).toContain('<div class="rtl-stepper-list"')
      expect(html.match(/<div class="rtl-stepper" dir="rtl" lang="ar">/g)).toHaveLength(2)
      expect(html).toContain('aria-label="الخطوات"')
    }
    finally {
      rtl.dispose()
    }
  })
})
