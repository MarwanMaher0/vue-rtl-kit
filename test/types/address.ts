// Consumer checks against both published declaration entry points.
import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import {
  formatAddress,
  formatAddressText,
  parseSaudiShortAddress,
  useAddress,
  validatePostalCode,
} from 'vue-rtl-kit'
import type {
  AddressCountry,
  FormatAddressOptions,
  FormatAddressTextOptions,
  PostalAddress,
  PostalCodeReason,
  PostalCodeValidationResult,
  SaudiShortAddressResult,
  UseAddressOptions,
  UseAddressReturn,
} from 'vue-rtl-kit'

const country: AddressCountry = 'SA'
const address: PostalAddress = {
  recipient: 'Abdullah',
  shortAddress: 'RRRD2929',
  buildingNumber: '8228',
  street: 'King Fahd Rd',
  city: 'Riyadh',
  postalCode: '12214',
  secondaryNumber: '2345',
}
const formatOptions: FormatAddressOptions = { country, locale: 'ar-SA', lines: 4, isolate: true }
const textOptions: FormatAddressTextOptions = { ...formatOptions, separator: '\n' }
const useOptions: UseAddressOptions = { country: 'EG', locale: 'ar-EG', separator: '\n' }

export const lines: string[] = formatAddress(address, formatOptions)
export const text: string = formatAddressText(address, textOptions)
export const parsed: SaudiShortAddressResult = parseSaudiShortAddress('rrrd 2929')
export const postal: PostalCodeValidationResult = validatePostalCode('12214', country)
export const reason: PostalCodeReason | undefined = postal.reason

const source = ref<PostalAddress>(address)
const state: UseAddressReturn = useAddress(source, useOptions)
export const reactiveLines: ComputedRef<string[]> = state.lines
export const reactiveText: ComputedRef<string> = state.text
export const reactiveFallback: UseAddressReturn = useAddress(() => null)
