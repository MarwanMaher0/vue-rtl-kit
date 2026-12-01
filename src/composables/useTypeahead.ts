import type { MaybeRefOrGetter } from 'vue'
import { toValue, watchEffect } from 'vue'
import type { TypeaheadController, TypeaheadOptions } from '../typeahead'
import { createTypeahead } from '../typeahead'

/**
 * Manage Arabic-aware typeahead inside a Vue container ref.
 *
 * Attaches {@link createTypeahead} whenever `containerRef` resolves to an
 * element, re-attaches when reactive options change, and cleans up
 * automatically when the element unmounts or the enclosing scope is disposed.
 * Safe during SSR: on the server it attaches nothing and returns no-op
 * `refresh`, `reset`, and `destroy` methods.
 */
export function useTypeahead(
  containerRef: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options?: MaybeRefOrGetter<TypeaheadOptions | undefined>,
): TypeaheadController {
  let controller = createTypeahead(null)

  const stopWatch = watchEffect((onCleanup) => {
    const element = toValue(containerRef)
    if (!element) return
    onCleanup((controller = createTypeahead(element, { ...toValue(options) })).destroy)
  })

  return {
    refresh: () => controller.refresh(),
    reset: () => controller.reset(),
    destroy: stopWatch,
  }
}
