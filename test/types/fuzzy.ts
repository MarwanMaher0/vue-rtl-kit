import type { ComputedRef } from 'vue'
import { ref } from 'vue'
import type {
  ArabicDistanceCosts,
  ArabicDistanceOptions,
  FuzzyMatchOptions,
  FuzzyMatchResult,
  FuzzyRange,
  SuggestClosestOptions,
} from 'vue-rtl-kit'
import {
  arabicDistance,
  fuzzyMatch,
  fuzzyScore,
  suggestClosest,
  useFuzzyMatch,
} from 'vue-rtl-kit'

const costs: ArabicDistanceCosts = { insert: 1, delete: 1, substitute: 1, swap: 1, confusable: 0.2, ignorable: 0 }
const distanceOpts: ArabicDistanceOptions = { maxDistance: 2, costs }
export const distance: number = arabicDistance('محمد', 'محمود', distanceOpts)
export const bounded: number = arabicDistance('محمد', 'محمود', { maxDistance: 1 })
export const unbounded: number = arabicDistance('محمد', null)
export const score: number = fuzzyScore('محمد', 'مُحَمَّدٌ')

const ranges: FuzzyRange[] = [{ start: 0, end: 4 }]
export const fromStrings: FuzzyMatchResult<string>[] = fuzzyMatch('محمد', ['محمد', 'خالد'])
export const firstRange: FuzzyRange | undefined = fromStrings[0]?.ranges[0]
export const firstScore: number | undefined = fromStrings[0]?.score
export const firstIndex: number | undefined = fromStrings[0]?.index
export const rangeStart: number = ranges[0]!.start
export const rangeEnd: number = ranges[0]!.end

interface Person {
  name: string
}

const people: Person[] = [{ name: 'محمد علي' }]
const matchOpts: FuzzyMatchOptions<Person> = { getText: person => person.name, threshold: 0.5, limit: 5, minLength: 2 }
export const fromObjects: FuzzyMatchResult<Person>[] = fuzzyMatch('محمد', people, matchOpts)
export const matchedItem: Person | undefined = fromObjects[0]?.item

const suggestOpts: SuggestClosestOptions = { maxDistance: 1 }
export const suggestion: string | null = suggestClosest('محمود', ['محمد', 'خالد'], suggestOpts)
export const fromSet: string | null = suggestClosest('محمود', new Set(['محمد']))

const items = ref<Person[]>(people)
const query = ref('محمد')
const options = ref<FuzzyMatchOptions<Person> | undefined>(matchOpts)
export const matches: ComputedRef<FuzzyMatchResult<Person>[]> = useFuzzyMatch(items, query, options)
export const fromGetter = useFuzzyMatch(() => items.value, () => query.value, () => matchOpts)
export const fromPlain = useFuzzyMatch(people, 'محمد', matchOpts)
export const fromNullable = useFuzzyMatch(ref<Person[] | null | undefined>(null), ref<string | null>(null))

// @ts-expect-error useFuzzyMatch results are read-only.
matches.value = []
// @ts-expect-error a FuzzyRange offset is a number, not a string.
const _badRange: FuzzyRange = { start: '0', end: 4 }
void _badRange
// @ts-expect-error a distance cost is a number, not a string.
const _badCost: ArabicDistanceCosts = { substitute: 'cheap' }
void _badCost
// @ts-expect-error arabicDistance does not accept a number.
arabicDistance(42, 'محمد')
// @ts-expect-error fuzzyMatch items must be an array.
fuzzyMatch('محمد', 'محمد')
// @ts-expect-error suggestClosest dictionary entries must be strings.
suggestClosest('محمد', [42])
