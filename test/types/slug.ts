/**
 * Compile-time checks for the slugify and useSlug exports and their types,
 * against the built declarations (ESM and CommonJS twins).
 */
import { computed, ref } from 'vue'
import type { ComputedRef } from 'vue'
import { slugify, useSlug } from 'vue-rtl-kit'
import type { SlugDigits, SlugMode, SlugOptions, UseSlugReturn } from 'vue-rtl-kit'

const mode: SlugMode = 'ascii'
const digits: SlugDigits = 'native'

const options: SlugOptions = {
  mode,
  separator: '_',
  maxLength: 60,
  lowercase: false,
  digits,
  fallback: 'untitled',
}

export const plain: string = slugify('مرحبا بالعالم')
export const withOptions: string = slugify('مرحبا بالعالم', options)
export const unicode: string = slugify('أخبار ٢٠٢٤', { mode: 'unicode', digits: 'latin' })
export const noOptions: string = slugify('مرحبا', undefined)

// @ts-expect-error text is a string, not a number
slugify(2024)
// @ts-expect-error text is a string, not null
slugify(null)
// @ts-expect-error text is required
slugify()
// @ts-expect-error mode is 'unicode' | 'ascii'
slugify('مرحبا', { mode: 'latin' })
// @ts-expect-error digits is 'latin' | 'native'
slugify('مرحبا', { digits: 'arab' })
// @ts-expect-error separator is a string
slugify('مرحبا', { separator: 1 })
// @ts-expect-error maxLength is a number
slugify('مرحبا', { maxLength: '80' })
// @ts-expect-error lowercase is a boolean
slugify('مرحبا', { lowercase: 'yes' })
// @ts-expect-error fallback is a string
slugify('مرحبا', { fallback: null })
// @ts-expect-error unknown option
slugify('مرحبا', { locale: 'ar' })

const title = ref('مرحبا بالعالم')
const nullableTitle = ref<string | null | undefined>(null)

const api: UseSlugReturn = useSlug(title)
export const slug: ComputedRef<string> = api.slug
export const isManual: ComputedRef<boolean> = api.isManual
export const slugValue: string = api.slug.value
export const manualValue: boolean = api.isManual.value
const setManualResult: void = api.setManual('يدوي')
const resetResult: void = api.reset()
export const results = [setManualResult, resetResult]

export const fromGetter: UseSlugReturn = useSlug(() => title.value, options)
export const fromString: UseSlugReturn = useSlug('مرحبا', () => options)
export const fromNullable: UseSlugReturn = useSlug(nullableTitle, ref(options))
export const fromComputed: UseSlugReturn = useSlug(computed(() => title.value), computed(() => undefined))
export const { slug: destructured, setManual, reset } = useSlug(title, { mode: 'ascii' })

// @ts-expect-error slug is a read-only computed ref
api.slug.value = 'يدوي'
// @ts-expect-error isManual is a read-only computed ref
api.isManual.value = true
// @ts-expect-error setManual takes a string
api.setManual(42)
// @ts-expect-error setManual needs a value
api.setManual()
// @ts-expect-error the source is a string, a ref or a getter of one
useSlug(42)
// @ts-expect-error the source is required
useSlug()
// @ts-expect-error mode is 'unicode' | 'ascii'
useSlug(title, { mode: 'latin' })
// @ts-expect-error the options getter returns SlugOptions
useSlug(title, () => ({ digits: 'arab' }))
