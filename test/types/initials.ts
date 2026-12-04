/**
 * Compile-time checks for getInitials, initialsColor and useInitials against
 * the built declarations (ESM and CommonJS twins).
 */
import { computed, ref } from 'vue'
import type { ComputedRef } from 'vue'
import {
  getInitials,
  INITIALS_COLOR_BUCKETS,
  INITIALS_SKIP_WORDS,
  initialsColor,
  useInitials,
} from 'vue-rtl-kit'
import type { InitialsOptions, InitialsResult, UseInitialsOptions, UseInitialsReturn } from 'vue-rtl-kit'

const options: InitialsOptions = {
  max: 3,
  separator: ' ',
  skipWords: new Set(['سيدي']),
}

export const result: InitialsResult = getInitials('عبد الرحمن')
export const text: string = result.text
export const letters: string[] = result.letters
export const dir: 'rtl' | 'ltr' = result.dir
export const withOptions: InitialsResult = getInitials('أحمد علي محمود', options)
export const omitted: InitialsResult = getInitials('Jane Doe')
export const undefinedOptions: InitialsResult = getInitials('Jane Doe', undefined)

export const bucket: number = initialsColor('محمد')
export const paletted: string = initialsColor('محمد', ['#e', '#d', '#c', '#b'])
export const booleans: boolean = initialsColor('محمد', [true, false])
export const buckets: number = INITIALS_COLOR_BUCKETS
export const skipWords: ReadonlySet<string> = INITIALS_SKIP_WORDS

// @ts-expect-error name is a string
getInitials(42)
// @ts-expect-error name is required
getInitials()
// @ts-expect-error max is a number
getInitials('محمد', { max: '3' })
// @ts-expect-error separator is a string
getInitials('محمد', { separator: 1 })
// @ts-expect-error skipWords is a set of strings
getInitials('محمد', { skipWords: ['بن'] })
// @ts-expect-error unknown option: useInitials carries the palette, getInitials does not
getInitials('محمد', { palette: [] })
// @ts-expect-error name is a string
initialsColor(42)
// @ts-expect-error palette entries are values, not indices
initialsColor('محمد', 3)

const name = ref('فاطمة الزهراء')
const nullable = ref<string | null | undefined>(null)
const reactiveOptions = ref<UseInitialsOptions<string> | undefined>(undefined)

const api: UseInitialsReturn<string> = useInitials(name, { palette: ['#336699', '#993366'] })
export const initials: ComputedRef<InitialsResult> = api.initials
export const direction: ComputedRef<'rtl' | 'ltr'> = api.dir
export const color: ComputedRef<string | number> = api.color
export const initialsText: string = api.initials.value.text

export const noPalette: ComputedRef<number> = useInitials(name).color
export const fromGetter: UseInitialsReturn<never> = useInitials(() => name.value, () => ({ max: 2 }))
export const fromRef: UseInitialsReturn<string> = useInitials(nullable, reactiveOptions)
export const fromString: UseInitialsReturn<never> = useInitials('نور')
export const fromComputed: UseInitialsReturn<never> = useInitials(computed(() => name.value), computed(() => undefined))

// @ts-expect-error initials is a read-only computed ref
api.initials.value = { text: '', letters: [], dir: 'ltr' }
// @ts-expect-error color is a read-only computed ref
api.color.value = '#336699'
// @ts-expect-error the name is a string, a ref or a getter of one
useInitials(42)
// @ts-expect-error the name is required
useInitials()
// @ts-expect-error max is a number
useInitials(name, { max: '3' })
// @ts-expect-error unknown option
useInitials(name, { lowercase: false })