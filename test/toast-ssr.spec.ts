// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import type { UseToastsReturn } from '../src'
import {
  createRtl,
  createToastQueue,
  RtlProvider,
  swipeDismiss,
  toastAria,
  toastDuration,
  toastPlacement,
  ToastRegion,
  useToasts,
} from '../src'

afterEach(() => {
  vi.restoreAllMocks()
})

it('imports the toast helpers from the root export without a window or document', () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  expect(toastPlacement('bottom-end', 'rtl')).toMatchObject({ block: 'end', inline: 'end', enter: { x: -1, y: 0 } })
  expect(toastDuration('تم حفظ التغييرات')).toBe(3750)
  expect(swipeDismiss(-80, { dir: 'rtl', position: 'bottom-end' })).toBe('dismiss')
  expect(toastAria({ kind: 'error' }).role).toBe('alert')
  const { queue, id } = createToastQueue().add({ text: 'Saved' }, 0)
  expect(queue.tick(queue.nextExpiry!).expired).toEqual([id])
})

it('renders an empty ToastRegion on the server from the direction context', async () => {
  const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
  const app = createSSRApp({ render: () => h(ToastRegion, { position: 'bottom-end' }) })
  app.use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toMatch(/^<div class="rtl-toast-region" role="region" aria-label="الإشعارات" dir="rtl" style="[^"]*"><\/div>$/)
    expect(html).toContain('position:fixed;')
    expect(html).toContain('inset-block:auto 0;')
    expect(html).toContain('inset-inline:auto 0;')
    expect(html).not.toMatch(/[";](?:top|right|bottom|left):/)
  }
  finally {
    rtl.dispose()
  }
})

it('renders toasts pushed during setup without setting a timer or touching the document', async () => {
  const setTimer = vi.spyOn(globalThis, 'setTimeout')
  let toasts!: UseToastsReturn
  const Custom = defineComponent({
    setup() {
      toasts = useToasts({ position: 'top-start', limit: 2 })
      toasts.push({ text: 'قديم' })
      toasts.push({ text: 'تعذّر الحفظ', kind: 'error' })
      toasts.push({ id: 'saved', text: 'تم الحفظ', kind: 'success' })
      toasts.pauseAll()
      toasts.resumeAll()
      return () => h('div', toasts.regionProps.value, toasts.toasts.value.map(toast =>
        h('p', { key: toast.id, ...toasts.itemProps(toast.id) }, toast.text),
      ))
    },
  })
  const app = createSSRApp({ render: () => h(RtlProvider, { dir: 'rtl', locale: 'ar' }, () => h(Custom)) })
  const html = await renderToString(app)

  expect(setTimer).not.toHaveBeenCalled()
  expect(toasts.toasts.value.map(toast => toast.text)).toEqual(['تعذّر الحفظ', 'تم الحفظ'])
  expect(toasts.toasts.value.every(toast => !toast.paused)).toBe(true)
  expect(html).toContain('<div role="region" aria-label="الإشعارات" dir="rtl" style="position:fixed;inset-block:0 auto;inset-inline:0 auto;')
  expect(html).toMatch(/<p role="alert" aria-live="assertive" data-toast-id="toast-2" data-kind="error" tabindex="0" style="[^"]*">تعذّر الحفظ<\/p>/)
  expect(html).toMatch(/<p role="status" aria-live="polite" data-toast-id="saved" data-kind="success" tabindex="0"/)
  expect(html).not.toContain('transform')
  expect(html).not.toContain('onPointerdown')
})

it('uses the detached LTR default outside any app', () => {
  const toasts = useToasts()
  expect(toasts.regionProps.value).toMatchObject({ dir: 'ltr', 'aria-label': 'Notifications' })
  expect(toasts.push('Saved')).toBe('toast-1')
  toasts.clear()
  expect(toasts.toasts.value).toEqual([])
})
