import type { MaybeRefOrGetter, WatchStopHandle } from 'vue'
import { toValue, watch } from 'vue'
import { isClient } from '../env'
import type { RovingFocusController, RovingFocusOptions } from '../roving'
import { createRovingFocus } from '../roving'

/**
 * Manage direction-aware roving tabindex focus inside a Vue container ref.
 *
 * Attaches {@link createRovingFocus} whenever `containerRef` resolves to an
 * element, re-attaches when reactive options change, and cleans up
 * automatically when the element unmounts or the enclosing scope is disposed.
 * Safe during SSR: on the server it attaches nothing and returns no-op
 * `refresh`, `focus`, and `destroy` methods.
 */
export function useRovingFocus(
  containerRef: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options?: MaybeRefOrGetter<RovingFocusOptions | undefined>,
): RovingFocusController {
  let controller: RovingFocusController | undefined
  let stopWatch: WatchStopHandle | undefined

  if (isClient) {
    stopWatch = watch(
      () => {
        const el = toValue(containerRef)
        const opts = toValue(options)
        return [
          el,
          opts?.selector,
          opts?.orientation,
          opts?.loop,
          opts?.direction,
          opts?.skipDisabled,
          opts?.activateOnFocus,
        ] as const
      },
      ([el, selector, orientation, loop, direction, skipDisabled, activateOnFocus], _prev, onCleanup) => {
        if (!el) return
        const instance = createRovingFocus(el, {
          selector,
          orientation,
          loop,
          direction,
          skipDisabled,
          activateOnFocus,
        })
        controller = instance
        onCleanup(() => {
          instance.destroy()
          if (controller === instance) controller = undefined
        })
      },
      { immediate: true, flush: 'post' },
    )
  }

  return {
    refresh() {
      controller?.refresh()
    },
    focus(index: number) {
      controller?.focus(index)
    },
    destroy() {
      stopWatch?.()
      stopWatch = undefined
      controller?.destroy()
      controller = undefined
    },
  }
}
