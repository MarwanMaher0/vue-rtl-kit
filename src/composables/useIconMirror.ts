import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { IconMirrorClass, IconMirrorRules, IconMirrorStyle } from '../icons'
import { shouldMirrorIcon } from '../icons'
import type { Direction } from '../types'
import { useDirection } from './useDirection'

export interface UseIconMirrorOptions {
  /** Direction to use instead of the current direction scope, such as a `dir` prop. */
  dir?: MaybeRefOrGetter<Direction | null | undefined>
  /** Explicit decision that replaces the name lookup: `true` directional, `false` neutral. */
  mirror?: MaybeRefOrGetter<boolean | null | undefined>
  /** Rules checked before registered and built-in rules. */
  rules?: MaybeRefOrGetter<IconMirrorRules | undefined>
  /** Throw `UnknownIconError` for a name that no rule covers. */
  strict?: MaybeRefOrGetter<boolean | undefined>
}

export interface UseIconMirrorReturn {
  /** `true` when the icon is flipped in the current direction. */
  mirrored: ComputedRef<boolean>
  /** `{ transform: 'scaleX(-1)' }` or `{}`, for `:style`. */
  style: ComputedRef<IconMirrorStyle>
  /** `'rtl-flip'` or `''`, for `:class` with `vue-rtl-kit/styles.css`. Use instead of `style`, not with it. */
  class: ComputedRef<IconMirrorClass>
}

/**
 * Follow an icon name and the direction around it.
 *
 * The direction is `options.dir` when it has a value, otherwise the nearest
 * `<RtlProvider>`, then the store from `createRtl()`. Nothing touches the
 * DOM, so the server and the client compute the same result.
 *
 * @example
 * const { style } = useIconMirror(() => props.icon)
 */
export function useIconMirror(
  name: MaybeRefOrGetter<string | null | undefined>,
  options: UseIconMirrorOptions = {},
): UseIconMirrorReturn {
  const scope = useDirection()
  const mirrored = computed(() => shouldMirrorIcon(toValue(name), {
    dir: toValue(options.dir) ?? scope.dir.value,
    mirror: toValue(options.mirror) ?? undefined,
    rules: toValue(options.rules),
    strict: toValue(options.strict),
  }))
  return {
    mirrored,
    style: computed<IconMirrorStyle>(() => (mirrored.value ? { transform: 'scaleX(-1)' } : {})),
    class: computed<IconMirrorClass>(() => (mirrored.value ? 'rtl-flip' : '')),
  }
}
