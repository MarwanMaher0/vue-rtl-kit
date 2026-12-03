/**
 * Compile-time checks for romanizeArabic and useRomanize against the built
 * declarations (ESM and CommonJS twins).
 */
import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import { romanizeArabic, useRomanize } from 'vue-rtl-kit'
import type { RomanizeOptions, RomanizeScheme } from 'vue-rtl-kit'

const scheme: RomanizeScheme = 'icao'
const options: RomanizeOptions = { scheme }

export const passport: string = romanizeArabic('عبد العزيز', options)
export const display: string = romanizeArabic('عبد العزيز', { scheme: 'simple' })
// Options may be omitted: the scheme defaults to 'simple'.
export const defaulted: string = romanizeArabic('مروان')
export const emptyOptions: string = romanizeArabic('مروان', {})
export const undefinedOptions: string = romanizeArabic('مروان', undefined)

// @ts-expect-error text is a string
romanizeArabic(42)
// @ts-expect-error only the icao and simple schemes exist
romanizeArabic('مروان', { scheme: 'iso' })
// @ts-expect-error unknown option
romanizeArabic('مروان', { locale: 'ar' })

const name = ref('سلوى')
const nullable = ref<string | null | undefined>(null)
const schemeRef = ref<RomanizeScheme>('simple')

export const latin: ComputedRef<string> = useRomanize(name)
export const fromOptions: ComputedRef<string> = useRomanize(name, options)
export const fromGetter: ComputedRef<string> = useRomanize(() => name.value, () => ({ scheme: schemeRef.value }))
export const fromRef: ComputedRef<string> = useRomanize(nullable, ref<RomanizeOptions | undefined>(undefined))
export const fromString: ComputedRef<string> = useRomanize('علي', { scheme: 'icao' })

// @ts-expect-error source is a string, a ref or a getter of one
useRomanize(42)
// @ts-expect-error only the icao and simple schemes exist
useRomanize(name, { scheme: 'ala-lc' })
// @ts-expect-error the result is read-only
latin.value = 'Salwa'
