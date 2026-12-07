import type { MaybeRefOrGetter } from 'vue'
import { computed, onMounted, toValue, watchEffect } from 'vue'
import type { Shortcut } from '../shortcuts'
import { matchShortcut, parseShortcut } from '../shortcuts'

export interface UseShortcutOptions {
  /** Defaults to `window`; a null target waits for an element. */
  target?: MaybeRefOrGetter<EventTarget | null | undefined>
  enabled?: MaybeRefOrGetter<boolean>
  preventDefault?: boolean
  /** Ignore form controls and editable content. Defaults to true. */
  ignoreInputs?: boolean
}

function isFromInput(event: KeyboardEvent): boolean {
  // The path includes the real target inside an open shadow root and the
  // editing host when a nested element receives focus.
  for (const node of event.composedPath()) {
    if ((node as Node).nodeType !== 1) continue
    const element = node as Element
    if (element.matches('input, textarea, select')) return true
    const editable = element.getAttribute('contenteditable')?.toLowerCase()
    if (editable === 'false') return false // A non-editable island inside an editor.
    if (editable === '' || editable === 'true' || editable === 'plaintext-only') return true
  }
  return false
}

/** Listen for a shortcut during the lifetime of the calling component. */
export function useShortcut(
  shortcut: MaybeRefOrGetter<Shortcut>,
  handler: (event: KeyboardEvent) => void,
  options: UseShortcutOptions = {},
): void {
  const parsed = computed(() => {
    const value = toValue(shortcut)
    return typeof value === 'string' ? parseShortcut(value) : value
  })

  const onKeydown: EventListener = (rawEvent) => {
    const event = rawEvent as KeyboardEvent
    if (options.enabled !== undefined && !toValue(options.enabled)) return
    if (options.ignoreInputs !== false && isFromInput(event)) return
    if (!matchShortcut(event, parsed.value)) return
    if (options.preventDefault) event.preventDefault()
    handler(event)
  }

  onMounted(() => {
    watchEffect((onCleanup) => {
      const target = options.target === undefined ? window : toValue(options.target)
      if (!target) return
      target.addEventListener('keydown', onKeydown)
      onCleanup(() => target.removeEventListener('keydown', onKeydown))
    })
  })
}
