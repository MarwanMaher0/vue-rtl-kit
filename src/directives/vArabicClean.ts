import type { ObjectDirective } from 'vue'
import type { TextFixOptions, TextIssue } from '../textfix'
import { applyTextIssues, findTextIssues } from '../textfix'

type Field = HTMLInputElement | HTMLTextAreaElement

interface State {
  options: TextFixOptions | undefined
  onInput: boolean
  stop: () => void
}

const fields = new WeakMap<HTMLElement, State>()

// Issues use ordered, non-overlapping UTF-16 ranges in the original value,
// just like the DOM selection. Inside a replacement, keep the relative
// offset up to its new length (a removed range collapses to its start).
function mapOffset(offset: number, issues: readonly TextIssue[]): number {
  let delta = 0
  for (const { start, end, suggested } of issues) {
    if (offset < start) break
    if (offset < end) return start + delta + Math.min(offset - start, suggested.length)
    delta += suggested.length - (end - start)
  }
  return offset + delta
}

function clean(el: Field, options: TextFixOptions | undefined): boolean {
  // File inputs expose a path in .value, but browsers forbid writing to it.
  if (el.type === 'file') return false
  const raw = el.value
  const issues = findTextIssues(raw, options)
  if (!issues.length) return false
  const next = applyTextIssues(raw, issues)
  if (next === raw) return false

  const { selectionStart, selectionEnd, selectionDirection } = el
  el.value = next
  if (selectionStart !== null && selectionEnd !== null) {
    el.setSelectionRange(mapOffset(selectionStart, issues), mapOffset(selectionEnd, issues), selectionDirection ?? undefined)
  }
  return true
}

function listen(el: Field, options: TextFixOptions | undefined, onInput: boolean): State {
  let composing = false
  const start = () => { composing = true }
  const end = () => { composing = false }
  const input = (event: Event) => {
    // Capture so v-model reads the clean value from the original event.
    if (state.onInput && !composing && !(event as InputEvent).isComposing) clean(el, state.options)
  }
  const blur = () => {
    if (!state.onInput && !composing && clean(el, state.options)) {
      el.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    }
  }

  el.addEventListener('input', input, true)
  el.addEventListener('blur', blur)
  el.addEventListener('compositionstart', start, true)
  // Clear before Vue's compositionend (or change fallback) dispatches input.
  el.addEventListener('compositionend', end, true)
  el.addEventListener('change', end, true)
  const state: State = {
    options,
    onInput,
    stop() {
      el.removeEventListener('input', input, true)
      el.removeEventListener('blur', blur)
      el.removeEventListener('compositionstart', start, true)
      el.removeEventListener('compositionend', end, true)
      el.removeEventListener('change', end, true)
    },
  }
  return state
}

/** Clean input or textarea text on blur, or during non-composing input with `.input`. */
export const vArabicClean: ObjectDirective<HTMLElement, TextFixOptions | undefined> = {
  mounted(el, { value, modifiers }) {
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      fields.set(el, listen(el, value, Boolean(modifiers.input)))
    }
  },
  updated(el, { value, modifiers }) {
    const state = fields.get(el)
    if (state) {
      state.options = value
      state.onInput = Boolean(modifiers.input)
    }
  },
  beforeUnmount(el) {
    fields.get(el)?.stop()
    fields.delete(el)
  },
}

/** Alias for `app.directive('arabic-clean', vArabicClean)`. */
export const arabicCleanDirective: ObjectDirective<HTMLElement, TextFixOptions | undefined> = vArabicClean
