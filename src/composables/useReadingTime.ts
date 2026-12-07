import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, hasInjectionContext, inject, toValue } from 'vue'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { ReadingTimeOptions, ReadingTimeResult } from '../readtime'
import { readingTime } from '../readtime'

/** Reactive result returned by {@link useReadingTime}. */
export interface UseReadingTimeReturn {
  /** Full `{ words, minutes, seconds, text }` estimate. */
  result: ComputedRef<ReadingTimeResult>
  /** Counted words in the current source. */
  words: ComputedRef<number>
  /** Estimated reading time in whole minutes (`0` when empty). */
  minutes: ComputedRef<number>
  /** Estimated reading time in whole seconds (`0` when empty). */
  seconds: ComputedRef<number>
  /** Localized reading-time label (e.g. `'5 min read'`, `'٥ دقائق للقراءة'`). */
  text: ComputedRef<string>
}

/**
 * Reactive reading-time estimate for plain text or HTML.
 *
 * Accepts a plain string, ref, or getter for both `source` and `options`. When
 * `options.locale` is omitted inside a Vue app with `createRtl()` or
 * `<RtlProvider>`, the composable follows the nearest scope locale and
 * configured numbering system; outside any scope, `readingTime()` picks Arabic
 * or English from the text's dominant script.
 *
 * Holds only computed refs (no watchers, no lifecycle hooks, no DOM access), so
 * it is safe during SSR and produces identical server and client output.
 *
 * @example
 * const article = ref('<p>مرحبا بالعالم</p>')
 * const { words, minutes, text } = useReadingTime(article, { html: true })
 */
export function useReadingTime(
  source: MaybeRefOrGetter<string>,
  options?: MaybeRefOrGetter<ReadingTimeOptions | undefined>,
): UseReadingTimeReturn {
  const inContext = hasInjectionContext()
  const scope = inContext ? inject(directionScopeKey, null) : null
  const instance = inContext ? inject(rtlInstanceKey, null) : null

  const result = computed<ReadingTimeResult>(() => {
    const opts = toValue(options) || {}
    let locale = opts.locale
    if (!locale) {
      const inherited = (scope && scope.locale.value) || (instance && instance.locale.value)
      if (inherited) {
        const configured = instance && instance.options.numberingSystem
        const numbering = typeof configured === 'string'
          ? configured
          : configured && (configured[inherited] || configured[inherited.split(/[-_]/)[0]!])
        if (numbering && !/-u-.*nu-/i.test(inherited)) {
          const clean = inherited.replace(/_/g, '-')
          locale = `${clean}${/-u-/i.test(clean) ? '-nu-' : '-u-nu-'}${numbering}`
        }
        else {
          locale = inherited
        }
      }
    }
    return readingTime(toValue(source), locale ? { ...opts, locale } : opts)
  })

  return {
    result,
    words: computed(() => result.value.words),
    minutes: computed(() => result.value.minutes),
    seconds: computed(() => result.value.seconds),
    text: computed(() => result.value.text),
  }
}
