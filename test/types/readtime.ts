import type { ComputedRef } from 'vue'
import { ref } from 'vue'
import type {
  CountWordsOptions,
  ReadingTimeOptions,
  ReadingTimeResult,
  ReadingTimeScript,
  UseReadingTimeReturn,
} from 'vue-rtl-kit'
import {
  countWords,
  DEFAULT_WORDS_PER_MINUTE,
  formatReadingTime,
  readingTime,
  useReadingTime,
} from 'vue-rtl-kit'

const countOpts: CountWordsOptions = { locale: 'ar' }
export const wordCount: number = countWords('مرحبا بالعالم', countOpts)
export const scriptKey: ReadingTimeScript = 'arab'
export const arabSpeed: number = DEFAULT_WORDS_PER_MINUTE[scriptKey]
export const formatted: string = formatReadingTime(5, 'ar-EG')

const rtOpts: ReadingTimeOptions = { html: true, locale: 'ar', wordsPerMinute: 180 }
export const estimate: ReadingTimeResult = readingTime('<p>مرحبا</p>', rtOpts)

const source = ref('مرحبا بالعالم')
const reactiveOpts = ref<ReadingTimeOptions | undefined>(undefined)
const api: UseReadingTimeReturn = useReadingTime(source, reactiveOpts)
export const resultRef: ComputedRef<ReadingTimeResult> = api.result
export const wordsRef: ComputedRef<number> = api.words
export const minutesRef: ComputedRef<number> = api.minutes
export const secondsRef: ComputedRef<number> = api.seconds
export const textRef: ComputedRef<string> = api.text

export const fromPlain = useReadingTime('Hello world')
export const fromGetter = useReadingTime(() => source.value, () => ({ html: true }))

// @ts-expect-error ReadingTimeResult computed refs are read-only.
api.words.value = 10
// @ts-expect-error ReadingTimeScript only allows arab, hebr, or latn.
const _badScript: ReadingTimeScript = 'cyrl'
void _badScript
