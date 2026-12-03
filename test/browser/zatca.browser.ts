import { afterEach, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive } from 'vue'
import { decodeZatcaQr, encodeZatcaQr, useZatcaQr } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

const REFERENCE = 'AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA=='

/** The payload built with the browser's own UTF-8 encoder and its own btoa(). */
function withBrowserCodecs(values: string[]): string {
  const encoder = new TextEncoder()
  let binary = ''
  values.forEach((value, index) => {
    const bytes = encoder.encode(value)
    binary += String.fromCharCode(index + 1, bytes.length, ...bytes)
  })
  return btoa(binary)
}

it('writes the same Base64 text as the browser codecs for Arabic and Latin seller names', () => {
  expect(encodeZatcaQr({
    sellerName: 'Bobs Records',
    vatNumber: '310122393500003',
    timestamp: '2022-04-25T15:30:00Z',
    total: 1000,
    vat: 150,
  })).toBe(REFERENCE)

  for (const sellerName of ['مؤسسة الرياض للتجارة', 'شركة ACME المحدودة', 'Café Zoé', 'Shop 🛒', 'ع']) {
    const payload = encodeZatcaQr({
      sellerName,
      vatNumber: '٣١٠١٢٢٣٩٣٥٠٠٠٠٣',
      timestamp: new Date(Date.UTC(2024, 2, 10, 11, 45, 30)),
      total: 1.005,
      vat: '٠٫١٣',
    })
    expect(payload).toBe(withBrowserCodecs([sellerName, '310122393500003', '2024-03-10T11:45:30Z', '1.01', '0.13']))
    // atob() gives one character per byte: the second is the length of the seller name in UTF-8 bytes.
    expect(atob(payload).charCodeAt(1)).toBe(new TextEncoder().encode(sellerName).length)
    expect(decodeZatcaQr(payload).sellerName).toBe(sellerName)
  }
})

it('reads a payload written by btoa() and reports bytes that are not UTF-8', () => {
  expect(decodeZatcaQr(withBrowserCodecs(['متجر النور', '310122393500003', '2022-04-25T15:30:00Z', '115.00', '15.00']))).toEqual({
    sellerName: 'متجر النور',
    vatNumber: '310122393500003',
    timestamp: '2022-04-25T15:30:00Z',
    total: '115.00',
    vat: '15.00',
    problems: [],
  })
  const decoded = decodeZatcaQr(btoa(String.fromCharCode(1, 2, 0xFF, 0x41, 2, 3, 0x31)))
  expect(decoded.sellerName).toBe('\uFFFDA')
  expect(decoded.vatNumber).toBe('1')
  expect(decoded.problems.map(problem => problem.code)).toEqual([
    'invalid-utf8',
    'truncated',
    'missing-tag',
    'missing-tag',
    'missing-tag',
  ])
})

it('reads a zoneless time as Saudi time whatever zone the browser is in', () => {
  const payload = encodeZatcaQr({
    sellerName: 'متجر النور',
    vatNumber: '310122393500003',
    timestamp: '2022-04-25T18:30',
    total: 115,
    vat: 15,
  })
  expect(decodeZatcaQr(payload).timestamp).toBe('2022-04-25T15:30:00Z')
})

it('updates the payload of a mounted Arabic receipt as the invoice is edited', async () => {
  const invoice = reactive({
    sellerName: 'متجر النور',
    vatNumber: '310122393500003',
    timestamp: '2022-04-25T18:30:00+03:00',
    total: 115 as number | string,
    vat: 15,
  })
  const host = attachHost(document.createElement('div'))
  const app = createApp(defineComponent({
    setup() {
      const { payload, valid, problems } = useZatcaQr(invoice)
      return () => h('section', { dir: 'rtl', lang: 'ar' }, [
        h('h2', invoice.sellerName),
        valid.value
          ? h('code', { dir: 'ltr', 'data-qr': '' }, payload.value)
          : h('p', { role: 'alert' }, problems.value.map(problem => `${problem.field}:${problem.code}`).join(' ')),
      ])
    },
  }))
  app.mount(host)

  const first = host.querySelector('[data-qr]')!.textContent!
  expect(decodeZatcaQr(first)).toMatchObject({ sellerName: 'متجر النور', total: '115.00', problems: [] })

  invoice.sellerName = 'مؤسسة الرياض للتجارة'
  invoice.total = '٢٣٠'
  invoice.vat = 30
  await nextTick()
  const second = host.querySelector('[data-qr]')!.textContent!
  expect(second).not.toBe(first)
  expect(decodeZatcaQr(second)).toMatchObject({ sellerName: 'مؤسسة الرياض للتجارة', total: '230.00', vat: '30.00', problems: [] })
  expect(atob(second).charCodeAt(1)).toBe(38)

  invoice.vatNumber = '310122393500004'
  await nextTick()
  expect(host.querySelector('[data-qr]')).toBeNull()
  expect(host.querySelector('[role="alert"]')!.textContent).toBe('vatNumber:invalid')
  app.unmount()
})
