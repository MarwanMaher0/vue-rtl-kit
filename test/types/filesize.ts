/**
 * Compile-time checks for the formatFileSize export and its types, against
 * the built declarations (ESM and CommonJS twins).
 */
import { formatFileSize } from 'vue-rtl-kit'
import type { FileSizeStandard, FormatFileSizeOptions } from 'vue-rtl-kit'

const standard: FileSizeStandard = 'iec'

const options: FormatFileSizeOptions = {
  locale: 'ar-EG',
  standard,
  maximumFractionDigits: 1,
  unitDisplay: 'long',
  numberingSystem: 'arab',
}

export const si: string = formatFileSize(1_500_000)
export const withOptions: string = formatFileSize(1_500_000, options)
export const big: string = formatFileSize(BigInt(2) ** BigInt(60), { standard: 'si', unitDisplay: 'short' })

// @ts-expect-error bytes is number | bigint, not a numeric string
formatFileSize('1024')
// @ts-expect-error standard is 'si' | 'iec'
formatFileSize(1024, { standard: 'binary' })
// @ts-expect-error unitDisplay is 'short' | 'long' | 'narrow'
formatFileSize(1024, { unitDisplay: 'wide' })
// @ts-expect-error maximumFractionDigits is a number
formatFileSize(1024, { maximumFractionDigits: '2' })