// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  createRtl,
  drawerEdgeZone,
  drawerGesture,
  DrawerPanel,
  drawerPlacement,
  focusTrapStep,
  RtlProvider,
  scrollLockInfo,
  useDrawer,
} from '../src'

it('runs all pure drawer helpers on the server without window or document', () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  expect(drawerPlacement('start', 'rtl')).toEqual({
    physical: 'right',
    insets: { insetBlock: '0', insetInline: '0 auto' },
    enterSign: 1,
  })
  expect(drawerGesture({ dx: 150, dy: 0, velocity: 0.2, size: 300, side: 'start', dir: 'rtl' })).toBe('close')
  expect(drawerEdgeZone(390, 400, 'start', 'rtl')).toBe(true)
  expect(focusTrapStep('Tab', false, { index: 2, count: 3 })).toBe(0)
  expect(focusTrapStep('Tab', false, { index: 0, count: 0 })).toBe(-1)
  expect(scrollLockInfo({ innerWidth: 1280, clientWidth: 1265, dir: 'rtl' })).toEqual({ gutter: 15, side: 'left' })
})

it('renders an open DrawerPanel on the server using logical insets from createRtl', async () => {
  const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
  const app = createSSRApp({
    render: () => h(DrawerPanel, { modelValue: true, side: 'start', label: 'القائمة' }, () => h('nav', 'الرئيسية')),
  })
  app.use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toContain('class="rtl-drawer-backdrop"')
    expect(html).toContain('class="rtl-drawer-panel"')
    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-modal="true"')
    expect(html).toContain('aria-label="القائمة"')
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('data-side="start"')
    expect(html).toContain('data-physical-side="right"')
    expect(html).toContain('inset-block:0;')
    expect(html).toContain('inset-inline:0 auto;')
    expect(html).not.toMatch(/[";](?:top|right|bottom|left):/)
    expect(html).toContain('<nav>الرئيسية</nav>')
  }
  finally {
    rtl.dispose()
  }
})

it('renders nothing on the server when DrawerPanel is closed', async () => {
  const app = createSSRApp({
    render: () => h(DrawerPanel, { modelValue: false, side: 'start', dir: 'rtl' }, () => 'Hidden'),
  })
  const html = await renderToString(app)
  expect(html).toBe('<!---->')
})

it('renders custom markup with useDrawer on the server from RtlProvider', async () => {
  const Custom = defineComponent({
    setup() {
      const open = ref(true)
      const { panelProps, backdropProps } = useDrawer({ open, side: 'end', modal: true })
      return () => h('div', [
        h('div', backdropProps.value),
        h('aside', panelProps.value, 'تصفية'),
      ])
    },
  })
  const app = createSSRApp({
    render: () => h(RtlProvider, { dir: 'rtl' }, () => h(Custom)),
  })
  const html = await renderToString(app)
  expect(html).toContain('dir="rtl"')
  expect(html).toContain('data-physical-side="left"')
  expect(html).toContain('inset-inline:auto 0;')
  expect(html).not.toMatch(/[";](?:top|right|bottom|left):/)
  expect(html).not.toContain('onPointerdown')
})
