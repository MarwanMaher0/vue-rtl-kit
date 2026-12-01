/**
 * Arabic-aware typeahead for listboxes, menus and trees.
 *
 * Users type bare Arabic letters while stored labels carry tashkeel, alef
 * variants, ta marbuta, alef maqsura, or Arabic-Indic digits. Both the typed
 * buffer and every label are folded with {@link foldSearchText} before a
 * prefix comparison, so `احمد` finds `أَحْمَد` and `123` finds `١٢٣`.
 *
 * Pure DOM module with zero Vue imports. Safe to import during SSR.
 */
import { foldSearchText } from './search'

/** Detail payload of the bubbling `typeahead-match` `CustomEvent`. */
export interface TypeaheadMatchDetail {
  /** Zero-based index of the item among all items matched by the selector. */
  index: number
  /** The item that received focus. */
  element: HTMLElement
  /** The typed buffer used for the match (the characters typed so far). */
  query: string
}

/** Options for {@link createTypeahead} and `useTypeahead`. */
export interface TypeaheadOptions {
  /**
   * CSS selector matching typeahead items inside the container.
   * Defaults to `[data-typeahead]`, falling back to
   * `[role="option"], [role="menuitem"], [role="treeitem"], [role="tab"]`
   * when no `[data-typeahead]` elements exist.
   */
  selector?: string
  /**
   * Return the text to match for an item. Defaults to the item's
   * `aria-label` when present, otherwise its `textContent`.
   */
  label?: (element: HTMLElement) => string | null | undefined
  /** Milliseconds between keystrokes before the buffer resets. Default `500`. */
  timeout?: number
  /** Skip `disabled`, `aria-disabled="true"`, and hidden items. Default `true`. */
  skipDisabled?: boolean
  /** Wrap from the last item back to the first when searching. Default `true`. */
  wrap?: boolean
  /** Called with the match detail whenever an item matches. */
  onMatch?: (detail: TypeaheadMatchDetail) => void
}

/** Handle returned by {@link createTypeahead} and `useTypeahead`. */
export interface TypeaheadController {
  /** Remove event listeners, disconnect the `MutationObserver`, and clear the buffer. */
  destroy: () => void
  /** Re-query items after the DOM changed. */
  refresh: () => void
  /** Clear the typed buffer and the reset timer. */
  reset: () => void
}


/**
 * Attach Arabic-aware typeahead navigation to `root`.
 *
 * Typing printable characters moves focus to the next item whose folded label
 * starts with the folded buffer, starting after the currently focused item.
 * Repeating the same character cycles through the items that start with it.
 * A bubbling `typeahead-match` `CustomEvent<TypeaheadMatchDetail>` is emitted,
 * `tabindex` is synchronised the same way roving focus does, and a
 * `MutationObserver` refreshes the item list.
 */
export function createTypeahead(
  root: HTMLElement | null | undefined,
  options: TypeaheadOptions = {},
): TypeaheadController {
  if (!root) {
    return { destroy() {}, refresh() {}, reset() {} }
  }

  let items: HTMLElement[] = []
  let buffer = ''
  let timer: ReturnType<typeof setTimeout> | undefined

  const query = (): HTMLElement[] => (items = [...root!.querySelectorAll<HTMLElement>(
    options.selector || (root!.querySelector('[data-typeahead]') ? '[data-typeahead]' : '[role=option],[role=menuitem],[role=treeitem],[role=tab]'),
  )])
  const readLabel = options.label
    || ((element: HTMLElement): string | null => element.getAttribute('aria-label') || element.textContent)

  const reset = (): void => {
    clearTimeout(timer)
    buffer = ''
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented
      || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.keyCode === 229
      || (event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])'))) return

    const character = event.key
    if (character.length !== 1 || (character === ' ' && !buffer)) return

    query()
    const active = (root!.getRootNode() as Document | ShadowRoot).activeElement
    const start = items.indexOf(active as HTMLElement) + 1

    // Repeating one character cycles through the items that start with it
    // instead of searching for an impossible repeated prefix.
    if (character === buffer.slice(-1)) buffer = character
    else buffer += character
    clearTimeout(timer)
    timer = setTimeout(reset, options.timeout ?? 500)

    const match = items.slice(start).concat(items.slice(0, options.wrap !== false ? start : 0)).find((element) => {
      if (options.skipDisabled !== false) {
        const style = getComputedStyle(element)
        if (element.closest('[disabled],[aria-disabled=true],[hidden],[aria-hidden=true]')
          || style.display === 'none' || style.visibility === 'hidden') return false
      }
      return foldSearchText(readLabel(element)).startsWith(foldSearchText(buffer))
    })

    if (!match || match === active) return

    for (const element of items) element.setAttribute('tabindex', element === match ? '0' : '-1')
    const detail: TypeaheadMatchDetail = {
      index: items.indexOf(match),
      element: match,
      query: buffer,
    }

    event.preventDefault()
    match.focus()

    root!.dispatchEvent(new CustomEvent<TypeaheadMatchDetail>('typeahead-match', {
      bubbles: true,
      detail,
    }))
    options.onMatch?.(detail)
  }

  root.addEventListener('keydown', onKeyDown)
  const observer = new MutationObserver(query)
  observer.observe(root, { childList: true, subtree: true })

  return {
    refresh: query,
    reset,
    destroy() {
      root!.removeEventListener('keydown', onKeyDown)
      observer.disconnect()
      reset()
    },
  }
}
