// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  createRtl,
  RtlProvider,
  switchAria,
  switchDragEnd,
  switchKeyboard,
  switchThumbOffset,
  ToggleSwitch,
  useSwitch,
} from '../src'
import type { UseSwitchReturn } from '../src'

it('imports the switch helpers from the root export without a window or document', () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  expect(switchThumbOffset(true, 'rtl', { travel: 24 })).toBe(-24)
  expect(switchThumbOffset(true, 'ltr', { travel: 24 })).toBe(24)
  expect(switchDragEnd({ startX: 100, currentX: 90, dir: 'rtl', travel: 20, checked: false })).toBe(true)
  expect(switchKeyboard(' ', { checked: false, dir: 'rtl' })).toBe(true)
  expect(switchAria(true, { label: 'Dark mode', disabled: true })).toEqual({
    'role': 'switch',
    'aria-checked': 'true',
    'aria-label': 'Dark mode',
    'aria-disabled': 'true',
  })
})

it('runs useSwitch during SSR setup without touching a document', async () => {
  const model = ref(false)
  let api!: UseSwitchReturn
  const Custom = defineComponent({
    setup() {
      api = useSwitch({ modelValue: model, travel: 20 })
      return () => h('p', { ...api.rootProps.value }, 'off')
    },
  })
  const html = await renderToString(createSSRApp({ render: () => h(Custom) }))
  expect(api.checked.value).toBe(false)
  expect(api.rootProps.value.role).toBe('switch')
  expect(api.thumbStyle.value.transform).toBe('translateX(0px)')
  expect(html).toContain('role="switch"')
  expect(html).toContain('aria-checked="false"')
  expect(html).toContain('tabindex="0"')
})

it('renders ToggleSwitch to server HTML from the direction context', async () => {
  const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
  const app = createSSRApp({
    render: () => h(ToggleSwitch, { modelValue: true, label: 'الوضع الليلي', travel: 24 }),
  })
  app.use(rtl)
  try {
    const html = await renderToString(app)
    const button = /<button[^>]*class="rtl-switch"[^>]*>/.exec(html)?.[0] ?? ''
    expect(button).toContain('type="button"')
    expect(button).toContain('role="switch"')
    expect(button).toContain('aria-checked="true"')
    expect(button).toContain('aria-label="الوضع الليلي"')
    expect(button).toContain('dir="rtl"')
    expect(button).toContain('tabindex="0"')
    expect(html).toContain('translateX(-24px)')
    expect(html).toContain('rtl-switch-thumb')
    expect(html).not.toContain('onPointerdown')
    expect(html).not.toContain('onKeydown')
  }
  finally {
    rtl.dispose()
  }
})

it('renders an RtlProvider scope and an uncontrolled switch on the server', async () => {
  const setTimer = vi.spyOn(globalThis, 'setTimeout')
  const html = await renderToString(createSSRApp({
    render: () => h(RtlProvider, { dir: 'rtl' }, () => h(ToggleSwitch, { travel: 10 })),
  }))
  expect(setTimer).not.toHaveBeenCalled()
  expect(html).toContain('dir="rtl"')
  expect(html).toContain('aria-checked="false"')
  expect(html).toContain('translateX(0px)')
})
