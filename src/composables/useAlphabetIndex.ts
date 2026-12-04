import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { AlphabetIndexOptions, AlphabetSection } from '../alphaindex'
import { indexSections } from '../alphaindex'

export interface UseAlphabetIndexOptions<T> extends AlphabetIndexOptions<T> {
  /** Resolve a rendered section. Called only by `scrollTo` in the browser. */
  sectionElement?: (letter: string) => Element | null | undefined
}

export interface AlphabetJumpLetter {
  letter: string
  enabled: boolean
}

export interface UseAlphabetIndexReturn<T> {
  sections: ComputedRef<AlphabetSection<T>[]>
  letters: ComputedRef<AlphabetJumpLetter[]>
  scrollTo: (letter: string) => void
}

/** Build a reactive index. The DOM is only consulted on an explicit jump in the browser. */
export function useAlphabetIndex<T>(
  items: MaybeRefOrGetter<readonly T[]>,
  options: UseAlphabetIndexOptions<T> = {},
): UseAlphabetIndexReturn<T> {
  const index = computed(() => indexSections(toValue(items), options))
  const sections = computed(() => index.value.filter(section => section.items.length))
  const letters = computed(() => index.value.map(({ letter, items }) => ({ letter, enabled: !!items.length })))

  function scrollTo(letter: string): void {
    if (typeof window !== 'undefined') options.sectionElement?.(letter)?.scrollIntoView()
  }

  return { sections, letters, scrollTo }
}
