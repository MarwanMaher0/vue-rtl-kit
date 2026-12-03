// Consumer checks against both published declaration entry points.
import { reactive, ref } from 'vue'
import type { ComputedRef } from 'vue'
import {
  checkVatConsistency,
  decodeZatcaQr,
  encodeZatcaQr,
  useZatcaQr,
  validateVatNumber,
} from 'vue-rtl-kit'
import type {
  DecodedZatcaQr,
  UseZatcaQrReturn,
  VatConsistencyOptions,
  VatConsistencyResult,
  VatNumberInvalidReason,
  VatNumberValidationResult,
  ZatcaInvoice,
  ZatcaInvoiceInput,
  ZatcaQrField,
  ZatcaQrProblem,
  ZatcaQrProblemCode,
} from 'vue-rtl-kit'

const invoice: ZatcaInvoice = {
  sellerName: 'مؤسسة الرياض للتجارة',
  vatNumber: '310122393500003',
  timestamp: new Date(0),
  total: 115,
  vat: '15.00',
}

export const payload: string = encodeZatcaQr(invoice)
export const fromEpoch: string = encodeZatcaQr({ ...invoice, timestamp: 0 })
export const fromIso: string = encodeZatcaQr({ ...invoice, timestamp: '2022-04-25T15:30:00Z', total: '115.00', vat: 15 })

export const decoded: DecodedZatcaQr = decodeZatcaQr(payload)
export const fields: [string, string, string, string, string] =
  [decoded.sellerName, decoded.vatNumber, decoded.timestamp, decoded.total, decoded.vat]
export const problems: ZatcaQrProblem[] = decoded.problems
const [problem] = problems
export const code: ZatcaQrProblemCode | undefined = problem?.code
export const tag: number | undefined = problem?.tag
export const field: ZatcaQrField | undefined = problem?.field
export const offset: number | undefined = problem?.offset
export const fieldNames: ZatcaQrField[] = ['sellerName', 'vatNumber', 'timestamp', 'total', 'vat']

export const vatNumber: VatNumberValidationResult = validateVatNumber('٣١٠١٢٢٣٩٣٥٠٠٠٠٣')
export const reason: VatNumberInvalidReason | undefined = vatNumber.reason
export const normalized: string = vatNumber.normalized

const consistencyOptions: VatConsistencyOptions = { rate: 0.15, tolerance: 0.01 }
export const consistency: VatConsistencyResult = checkVatConsistency(decoded.total, decoded.vat, consistencyOptions)
export const numbers: [boolean, number, number] = [consistency.consistent, consistency.expectedVat, consistency.difference]
export const byDefault: VatConsistencyResult = checkVatConsistency(115, 15)

const draft: ZatcaInvoiceInput = { sellerName: '', total: null }
const form = reactive<ZatcaInvoiceInput>({ ...invoice })
const qr: UseZatcaQrReturn = useZatcaQr(form)
export const state: [ComputedRef<string>, ComputedRef<boolean>, ComputedRef<ZatcaQrProblem[]>] =
  [qr.payload, qr.valid, qr.problems]
export const fromPlain: UseZatcaQrReturn = useZatcaQr(invoice)
export const fromRef: UseZatcaQrReturn = useZatcaQr(ref<ZatcaInvoiceInput | null>(draft))
export const fromGetter: UseZatcaQrReturn = useZatcaQr(() => ({ ...draft, vat: 15 }))
export const fromNothing: UseZatcaQrReturn = useZatcaQr(undefined)

// @ts-expect-error all five fields are required to encode
encodeZatcaQr({ sellerName: 'متجر', vatNumber: '310122393500003', timestamp: 0, total: 115 })
// @ts-expect-error a draft with null fields goes through useZatcaQr, not encodeZatcaQr
encodeZatcaQr(draft)
// @ts-expect-error the timestamp is a Date, a number, or a string
encodeZatcaQr({ ...invoice, timestamp: true })
// @ts-expect-error the seller name is a string
encodeZatcaQr({ ...invoice, sellerName: 42 })
// @ts-expect-error the rate is a number
checkVatConsistency(115, 15, { rate: '15%' })
// @ts-expect-error there is no such field
useZatcaQr({ seller: 'متجر' })
// @ts-expect-error computed state is read-only
qr.payload.value = ''
// @ts-expect-error only the documented problem codes exist
export const unknownCode: ZatcaQrProblemCode = 'checksum'
