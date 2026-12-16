/**
 * Compile-time checks for parseArabicName, formatArabicName, nameSortKey and
 * useArabicName against the built declarations (ESM and CommonJS twins).
 */
import { computed, ref } from 'vue'
import type { ComputedRef } from 'vue'
import { formatArabicName, nameSortKey, parseArabicName, useArabicName } from 'vue-rtl-kit'
import type {
  ArabicNameOrder,
  ArabicNameParticle,
  ArabicNameParticleKind,
  ArabicNameStyle,
  FormatArabicNameOptions,
  NameSortKeyOptions,
  ParseArabicNameOptions,
  ParsedArabicName,
  UseArabicNameOptions,
  UseArabicNameReturn,
} from 'vue-rtl-kit'

const style: ArabicNameStyle = 'gulf'
const parseOptions: ParseArabicNameOptions = { style }
export const parsed: ParsedArabicName = parseArabicName('محمد بن سلمان آل سعود', parseOptions)
export const omitted: ParsedArabicName = parseArabicName('John Smith')
export const given: string = parsed.given
export const middle: string[] = parsed.middle
export const family: string = parsed.family
export const kunya: string = parsed.kunya
export const confidence: number = parsed.confidence
export const parts: string[] = parsed.parts
export const particle: ArabicNameParticle | undefined = parsed.particles[0]
export const kind: ArabicNameParticleKind = 'nasab'
export const kinds: ArabicNameParticleKind[] = ['kunya', 'prefix', 'compound']

const order: ArabicNameOrder = 'family-given'
const formatOptions: FormatArabicNameOptions = { order, short: true, initials: false }
export const formatted: string = formatArabicName(parsed, formatOptions)
export const plain: string = formatArabicName(parsed)
const sortOptions: NameSortKeyOptions = { locale: 'ar-SA' }
export const key: string = nameSortKey(parsed, sortOptions)
export const defaultKey: string = nameSortKey(parsed)

// @ts-expect-error the name is a string
parseArabicName(42)
// @ts-expect-error the name is required
parseArabicName()
// @ts-expect-error unknown style
parseArabicName('محمد', { style: 'iraq' })
// @ts-expect-error unknown particle kind
export const badKind: ArabicNameParticleKind = 'title'
// @ts-expect-error formatArabicName takes a parsed name, not a string
formatArabicName('محمد')
// @ts-expect-error unknown order
formatArabicName(parsed, { order: 'last-first' })
// @ts-expect-error short is a boolean
formatArabicName(parsed, { short: 'yes' })
// @ts-expect-error locale is a string
nameSortKey(parsed, { locale: 1 })

const full = ref('عبد الرحمن خالد العتيبي')
const nullable = ref<string | null | undefined>(null)
const reactiveOptions = ref<UseArabicNameOptions | undefined>({ style: 'levant', order: 'full', locale: 'ar' })

const api: UseArabicNameReturn = useArabicName(full, { short: true })
export const parsedRef: ComputedRef<ParsedArabicName> = api.parsed
export const formattedRef: ComputedRef<string> = api.formatted
export const sortKeyRef: ComputedRef<string> = api.sortKey
export const fromGetter: UseArabicNameReturn = useArabicName(() => full.value, () => ({ initials: true }))
export const fromNullable: UseArabicNameReturn = useArabicName(nullable, reactiveOptions)
export const fromString: UseArabicNameReturn = useArabicName('سارة')
export const fromComputed: UseArabicNameReturn = useArabicName(computed(() => full.value), computed(() => undefined))

// @ts-expect-error formatted is a read-only computed ref
api.formatted.value = ''
// @ts-expect-error the name is a string, a ref or a getter of one
useArabicName(42)
// @ts-expect-error the name is required
useArabicName()
// @ts-expect-error unknown option
useArabicName(full, { lowercase: true })
