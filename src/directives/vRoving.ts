import type { ObjectDirective } from 'vue'
import type { RovingFocusController, RovingFocusOptions } from '../roving'
import { mountRovingFocus } from '../roving'

/** Options accepted by `v-roving`. A bare directive uses the default roving focus options. */
export type RovingDirectiveValue = RovingFocusOptions | undefined

const KEY = Symbol()

interface RovingState {
  v: RovingFocusOptions
  c?: RovingFocusController
}

interface RovingElement extends HTMLElement {
  [KEY]?: RovingState
}

/**
 * Attach direction-aware roving tabindex navigation to a toolbar, tab list,
 * menu, or radio group container.
 */
export const vRoving: ObjectDirective<RovingElement, RovingDirectiveValue> = {
  mounted(el, b) {
    const s: RovingState = { v: b.value || {} }
    s.c = mountRovingFocus(el, () => s.v)
    el[KEY] = s
  },
  updated(el, b) {
    const s = el[KEY]!
    s.v = b.value || {}
    s.c!.refresh()
  },
  unmounted(el) {
    el[KEY]!.c!.destroy()
    delete el[KEY]
  },
}

/** Alias for `app.directive('roving', vRoving)`. */
export const rovingDirective: ObjectDirective<RovingElement, RovingDirectiveValue> = vRoving
