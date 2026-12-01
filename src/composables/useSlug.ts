import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, shallowRef, toValue } from 'vue'
import type { SlugOptions } from '../slug'
import { slugify } from '../slug'

/** What {@link useSlug} returns. */
export interface UseSlugReturn {
  /**
   * The slug of the source while following it, or the slug of the value passed
   * to `setManual()` after that. Both go through `slugify` with the same options.
   */
  slug: ComputedRef<string>
  /** Stop following the source and use this value instead. */
  setManual: (value: string) => void
  /** Drop the manual value and follow the source again. */
  reset: () => void
  /** `true` between `setManual()` and `reset()`. */
  isManual: ComputedRef<boolean>
}

/**
 * A slug that follows a title until someone edits it by hand.
 *
 * `slug` is `slugify(source, options)` and updates with either of them. After
 * `setManual(value)` it is `slugify(value, options)` and no longer reads the
 * source, so later title edits leave it alone; `reset()` goes back to
 * following. A manual value that is not a string counts as empty, so `slug`
 * is then the `fallback` option.
 *
 * Holds only refs: no DOM access, no watchers and no lifecycle hooks, so it
 * is safe during SSR and outside `setup()`.
 *
 * @example
 * const title = ref('مرحبا بالعالم')
 * const { slug, setManual, reset, isManual } = useSlug(title)
 * slug.value // 'مرحبا-بالعالم'
 */
export function useSlug(
  source: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<SlugOptions | undefined>,
): UseSlugReturn {
  // `undefined` while following the source.
  const manual = shallowRef<string>()
  const isManual = computed(() => manual.value !== undefined)

  return {
    slug: computed(() => slugify(manual.value ?? toValue(source) as string, toValue(options))),
    setManual(value) {
      manual.value = typeof value === 'string' ? value : ''
    },
    reset() {
      manual.value = undefined
    },
    isManual,
  }
}
