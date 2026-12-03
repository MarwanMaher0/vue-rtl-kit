import { describe, expect, it } from 'vitest'
import { computed, effectScope, isReadonly, isRef, nextTick, reactive, ref, shallowRef, watch } from 'vue'
import { decodeZatcaQr, encodeZatcaQr, useZatcaQr } from '../src'
import type { ZatcaInvoice, ZatcaInvoiceInput } from '../src'

const REFERENCE = 'AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA=='

const sample = (): ZatcaInvoice => ({
  sellerName: 'Bobs Records',
  vatNumber: '310122393500003',
  timestamp: '2022-04-25T15:30:00Z',
  total: 1000,
  vat: 150,
})

describe('useZatcaQr', () => {
  it('returns three read-only computed refs for a plain invoice', () => {
    const { payload, valid, problems, ...rest } = useZatcaQr(sample())
    expect(rest).toEqual({})
    for (const field of [payload, valid, problems]) {
      expect(isRef(field)).toBe(true)
      expect(isReadonly(field)).toBe(true)
    }
    expect(payload.value).toBe(REFERENCE)
    expect(valid.value).toBe(true)
    expect(problems.value).toEqual([])
  })

  it('follows every field of a reactive invoice object', () => {
    const invoice = reactive<ZatcaInvoiceInput>(sample())
    const { payload, valid, problems } = useZatcaQr(invoice)
    expect(payload.value).toBe(REFERENCE)

    invoice.sellerName = 'مؤسسة الرياض للتجارة'
    expect(decodeZatcaQr(payload.value).sellerName).toBe('مؤسسة الرياض للتجارة')
    expect(Buffer.from(payload.value, 'base64')[1]).toBe(38)
    expect(valid.value).toBe(true)

    invoice.vatNumber = '٣٩٩٩٩٩٩٩٩٩٠٠٠٠٣'
    expect(decodeZatcaQr(payload.value).vatNumber).toBe('399999999900003')

    invoice.timestamp = new Date(Date.UTC(2024, 2, 10, 11, 45, 30))
    expect(decodeZatcaQr(payload.value).timestamp).toBe('2024-03-10T11:45:30Z')

    invoice.total = '١١٥'
    invoice.vat = 15
    expect(decodeZatcaQr(payload.value)).toEqual({
      sellerName: 'مؤسسة الرياض للتجارة',
      vatNumber: '399999999900003',
      timestamp: '2024-03-10T11:45:30Z',
      total: '115.00',
      vat: '15.00',
      problems: [],
    })
    expect(payload.value).toBe(encodeZatcaQr(invoice as ZatcaInvoice))
    expect(problems.value).toEqual([])
  })

  it('empties the payload and lists the problems while the invoice cannot be printed', () => {
    const invoice = reactive<ZatcaInvoiceInput>(sample())
    const { payload, valid, problems } = useZatcaQr(invoice)

    invoice.vatNumber = '31012239350000'
    expect([payload.value, valid.value]).toEqual(['', false])
    expect(problems.value).toEqual([{ code: 'invalid', tag: 2, field: 'vatNumber' }])

    invoice.sellerName = '   '
    invoice.total = null
    invoice.vat = Number.NaN
    invoice.timestamp = 'tomorrow'
    expect([payload.value, valid.value]).toEqual(['', false])
    expect(problems.value).toEqual([
      { code: 'empty', tag: 1, field: 'sellerName' },
      { code: 'invalid', tag: 2, field: 'vatNumber' },
      { code: 'invalid', tag: 3, field: 'timestamp' },
      { code: 'empty', tag: 4, field: 'total' },
      { code: 'invalid', tag: 5, field: 'vat' },
    ])

    invoice.sellerName = 'ع'.repeat(128)
    expect(problems.value[0]).toEqual({ code: 'too-long', tag: 1, field: 'sellerName' })

    Object.assign(invoice, sample())
    expect([payload.value, valid.value, problems.value]).toEqual([REFERENCE, true, []])
  })

  it('agrees with encodeZatcaQr: a payload exactly when it does not throw', () => {
    const invoice = reactive<ZatcaInvoiceInput>(sample())
    const { payload, valid } = useZatcaQr(invoice)
    const edits: ZatcaInvoiceInput[] = [
      {},
      { total: '1.005' },
      { total: '1,005' },
      { total: 12 },
      { vatNumber: '310122393500004' },
      { vatNumber: '310 122 393 500 003' },
      { timestamp: '2022-04-25' },
      { timestamp: '2022-04-25T18:30' },
      { sellerName: '' },
      { sellerName: 'متجر' },
    ]
    for (const edit of edits) {
      Object.assign(invoice, edit)
      let encoded = ''
      try {
        encoded = encodeZatcaQr(invoice as ZatcaInvoice)
      }
      catch (error) {
        expect(error).toBeInstanceOf(RangeError)
      }
      expect({ edit, payload: payload.value, valid: valid.value }).toEqual({ edit, payload: encoded, valid: encoded !== '' })
    }
  })

  it('follows a ref that is replaced and a ref that is edited in place', () => {
    const source = ref<ZatcaInvoiceInput | null>(null)
    const { payload, valid, problems } = useZatcaQr(source)
    expect([payload.value, valid.value]).toEqual(['', false])
    expect(problems.value.map(problem => [problem.code, problem.field])).toEqual([
      ['empty', 'sellerName'],
      ['empty', 'vatNumber'],
      ['empty', 'timestamp'],
      ['empty', 'total'],
      ['empty', 'vat'],
    ])

    source.value = sample()
    expect([payload.value, valid.value]).toEqual([REFERENCE, true])

    source.value.total = 2000
    expect(decodeZatcaQr(payload.value).total).toBe('2000.00')

    source.value = undefined as unknown as null
    expect([payload.value, valid.value]).toEqual(['', false])
  })

  it('follows a getter over separate form refs', () => {
    const sellerName = ref('')
    const total = ref<number | null>(null)
    const rate = ref(0.15)
    const vat = computed(() => (total.value == null ? null : total.value * rate.value / (1 + rate.value)))
    const { payload, valid, problems } = useZatcaQr(() => ({
      sellerName: sellerName.value,
      vatNumber: '310122393500003',
      timestamp: 1650900600000,
      total: total.value,
      vat: vat.value,
    }))
    expect(valid.value).toBe(false)
    expect(problems.value.map(problem => problem.field)).toEqual(['sellerName', 'total', 'vat'])

    sellerName.value = 'متجر النور'
    total.value = 230
    expect(valid.value).toBe(true)
    expect(decodeZatcaQr(payload.value)).toEqual({
      sellerName: 'متجر النور',
      vatNumber: '310122393500003',
      timestamp: '2022-04-25T15:30:00Z',
      total: '230.00',
      vat: '30.00',
      problems: [],
    })

    rate.value = 0.05
    expect(decodeZatcaQr(payload.value).vat).toBe('10.95')
  })

  it('recomputes only when the invoice changes and notifies watchers', async () => {
    const invoice = reactive<ZatcaInvoiceInput>(sample())
    const { payload, problems } = useZatcaQr(invoice)
    const seen: string[] = []
    const scope = effectScope()
    scope.run(() => watch(payload, value => seen.push(value)))

    const first = problems.value
    expect(problems.value).toBe(first)
    invoice.total = 1000
    await nextTick()
    expect(seen).toEqual([])
    expect(problems.value).toBe(first)

    invoice.total = 2000
    await nextTick()
    expect(seen).toHaveLength(1)
    expect(decodeZatcaQr(seen[0]!).total).toBe('2000.00')

    invoice.total = 'x'
    await nextTick()
    expect(seen).toHaveLength(2)
    expect(seen[1]).toBe('')
    scope.stop()
  })

  it('reads a shallow ref only when it is replaced', () => {
    const source = shallowRef<ZatcaInvoiceInput>(sample())
    const { payload } = useZatcaQr(source)
    expect(payload.value).toBe(REFERENCE)
    source.value.total = 5
    expect(payload.value).toBe(REFERENCE)
    source.value = { ...source.value }
    expect(decodeZatcaQr(payload.value).total).toBe('5.00')
  })

  it('works outside setup() and for a source that is not an invoice', () => {
    for (const source of [null, undefined, 'text', 7, []]) {
      const { payload, valid, problems } = useZatcaQr(source as unknown as ZatcaInvoiceInput)
      expect([payload.value, valid.value, problems.value.length]).toEqual(['', false, 5])
    }
  })
})
