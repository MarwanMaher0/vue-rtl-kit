/**
 * Compile-time checks for convertLayout, guessLayoutMistake and useLayoutFix
 * against the built declarations (ESM and CommonJS twins).
 */
import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import { convertLayout, guessLayoutMistake, useLayoutFix } from 'vue-rtl-kit'
import type {
  ConvertLayoutOptions,
  GuessLayoutMistakeOptions,
  KeyboardLayout,
  LayoutMistake,
  UseLayoutFixReturn,
} from 'vue-rtl-kit'

const layout: KeyboardLayout = 'us'
const options: ConvertLayoutOptions = { from: layout, to: 'ar' }

export const converted: string = convertLayout(';jhf', options)
export const back: string = convertLayout('كتاب', { from: 'ar', to: 'us' })
export const digits: string = convertLayout('2024', { from: 'us', to: 'ar' })
// Options may be omitted: both layouts default to { from: 'us', to: 'ar' }.
export const defaulted: string = convertLayout(';jhf')
export const defaultedUndefined: string = convertLayout(';jhf', undefined)

// @ts-expect-error text is a string, not a number
convertLayout(2024, options)
// @ts-expect-error from is required
convertLayout('q', { to: 'ar' })
// @ts-expect-error to is required
convertLayout('q', { from: 'us' })
// @ts-expect-error only the US and Arabic layouts are supported
convertLayout('q', { from: 'fr', to: 'ar' })
// @ts-expect-error only the US and Arabic layouts are supported
convertLayout('q', { from: 'us', to: 'de' })

const guessOptions: GuessLayoutMistakeOptions = { minLength: 4, words: ['خضار'] }
export const guess: LayoutMistake = guessLayoutMistake(';jhf', guessOptions)
export const mistaken: boolean = guess.mistaken
export const from: KeyboardLayout = guess.from
export const to: KeyboardLayout = guess.to
export const suggestion: string = guess.converted
export const score: number = guess.score
export const noOptions: LayoutMistake = guessLayoutMistake('مرحبا', undefined)
// The text may be missing altogether: the answer is the neutral one.
const nullableText: string | null | undefined = null
export const fromNull: LayoutMistake = guessLayoutMistake(null)
export const fromUndefined: LayoutMistake = guessLayoutMistake(undefined)
export const fromNullableText: LayoutMistake = guessLayoutMistake(nullableText)

// @ts-expect-error minLength is a number
guessLayoutMistake('q', { minLength: '3' })
// @ts-expect-error words holds strings
guessLayoutMistake('q', { words: [1] })
// @ts-expect-error unknown option
guessLayoutMistake('q', { locale: 'ar' })

const query = ref(';jhf')
const nullable = ref<string | null | undefined>(null)

const api: UseLayoutFixReturn = useLayoutFix(query)
export const mistakenRef: ComputedRef<boolean> = api.mistaken
export const suggestionRef: ComputedRef<string> = api.suggestion
export const applied: string = api.apply()

const withOptions: UseLayoutFixReturn = useLayoutFix(query, guessOptions)
const fromGetter: UseLayoutFixReturn = useLayoutFix(() => query.value, { minLength: 6 })
const fromNullable: UseLayoutFixReturn = useLayoutFix(nullable)
export const all = [withOptions, fromGetter, fromNullable]

// @ts-expect-error source is a string, a ref or a getter of one
useLayoutFix(42)