import { ref } from 'vue'
import { justifyLine, kashidaPoints, stretchWord, useKashidaJustify } from 'vue-rtl-kit'
import type { KashidaJustifyOptions } from 'vue-rtl-kit'

export const points: number[] = kashidaPoints('بسم')
export const word: string = stretchWord('بسم', 2)
export const fitted: { text: string, added: number } = justifyLine(word, 5, value => value.length)
const options: KashidaJustifyOptions = { targetUnits: 300 }
const heading = useKashidaJustify(ref<HTMLElement | null>(null), ref(word), options)
export const rendered: string = heading.value

// @ts-expect-error The rendered value is read-only; edit the source instead.
heading.value = 'عنوان'
// @ts-expect-error measure must return a numeric width.
justifyLine(word, 5, value => value)
