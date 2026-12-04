import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { InitialsOptions, InitialsResult } from '../initials'
import { getInitials, initialsColor } from '../initials'

/** Options for {@link useInitials}. */
export interface UseInitialsOptions<T> extends InitialsOptions {
  /**
   * Colours `color` answers from. With a palette `color` is
   * `initialsColor(name, palette)` — an entry of the palette, or the bucket
   * index when the palette is empty. Without one it is the bucket index.
   */
  palette?: readonly T[]
}

/** What {@link useInitials} returns. */
export interface UseInitialsReturn<T> {
  /** The `getInitials()` result for the current name and options. */
  initials: ComputedRef<InitialsResult>
  /** `initials.value.dir`, for the `dir` attribute of the avatar. */
  dir: ComputedRef<InitialsResult['dir']>
  /** `initialsColor(name, palette)`: a palette entry, or the bucket index. */
  color: ComputedRef<T | number>
}

/**
 * Reactive {@link getInitials} and {@link initialsColor} for a name field.
 *
 * `name` and `options` each accept a plain value, a ref or a getter, and all
 * three results follow them. The initials hold only computed refs: no
 * watchers, no lifecycle hooks and no DOM access, so the same values are
 * computed on the server as in the browser and hydration matches.
 *
 * In Nuxt, import it from `vue-rtl-kit` yourself; it is not auto-imported.
 *
 * @example
 * const name = ref('عبد الرحمن')
 * const { initials, dir, color } = useInitials(name, { palette: ['#336699', '#993366'] })
 * initials.value.text // 'ع\u200Cر'
 * dir.value // 'rtl'
 * color.value // '#993366'
 */
export function useInitials<T = never>(
  name: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<UseInitialsOptions<T> | undefined>,
): UseInitialsReturn<T> {
  const initials = computed(() => getInitials(toValue(name) as string, toValue(options)))

  return {
    initials,
    dir: computed(() => initials.value.dir),
    color: computed(() => {
      const palette = toValue(options)?.palette
      const value = toValue(name) as string
      return palette ? initialsColor(value, palette) : initialsColor(value)
    }),
  }
}