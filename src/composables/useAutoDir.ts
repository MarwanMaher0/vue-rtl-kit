import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import { detectDirection } from '../bidi'
import type { Direction } from '../types'

/** Compute the first-strong direction of reactive text without using the DOM. */
export function useAutoDir(
  textRef: MaybeRefOrGetter<string | null | undefined>,
  fallback?: MaybeRefOrGetter<Direction | undefined>,
): ComputedRef<Direction> {
  return computed(() => detectDirection(toValue(textRef) ?? '', toValue(fallback)))
}
