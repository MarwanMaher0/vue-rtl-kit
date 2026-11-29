import type { ObjectDirective } from 'vue'
import { detectDirection } from '../bidi'
import type { Direction } from '../types'

interface FieldState {
  fallback: Direction | undefined
  composing: boolean
  text: string
  pending?: string
  stop: () => void
}

const fields = new WeakMap<HTMLElement, FieldState>()

function isTextControl(tag: string): boolean {
  return tag === 'input' || tag === 'textarea'
}

function isEditable(value: unknown): boolean {
  const attr = typeof value === 'string' ? value.toLowerCase() : value
  return attr === '' || attr === true || attr === 'true' || attr === 'plaintext-only'
}

function supports(el: HTMLElement): boolean {
  return isTextControl(el.localName) || isEditable(el.getAttribute('contenteditable'))
}

function readText(el: HTMLElement): string {
  return isTextControl(el.localName)
    ? (el as HTMLInputElement | HTMLTextAreaElement).value
    : el.textContent ?? ''
}

function explicitDir(value: unknown): Direction | undefined {
  return value === 'rtl' || value === 'ltr' ? value : undefined
}

function ancestorDir(el: HTMLElement): Direction | undefined {
  for (let parent = el.parentElement; parent; parent = parent.parentElement) {
    const attr = parent.getAttribute('dir')?.toLowerCase()
    const dir = attr === 'auto'
      ? explicitDir(parent.ownerDocument.defaultView?.getComputedStyle(parent).direction)
      : explicitDir(attr)
    if (dir) return dir
  }
}

function apply(el: HTMLElement, state: FieldState): void {
  const dir = detectDirection(state.text, state.fallback ?? ancestorDir(el))
  if (el.getAttribute('dir') !== dir) el.setAttribute('dir', dir)
}

function sync(el: HTMLElement, state: FieldState): void {
  const text = readText(el)
  // A Vue patch can replace the value even in lazy mode. In that mode, keep
  // displaying the last committed direction while the user's edit is pending.
  if (!state.composing && text !== state.pending) {
    state.text = text
    state.pending = undefined
  }
  apply(el, state)
}

function listen(el: HTMLElement, fallback: Direction | undefined, lazy: boolean): FieldState {
  const state: FieldState = { fallback, composing: false, text: readText(el), stop }
  const commit = () => {
    if (!supports(el)) return
    state.pending = undefined
    state.text = readText(el)
    apply(el, state)
  }
  const edit = () => {
    if (lazy) state.pending = readText(el)
    else if (!state.composing) commit()
  }
  const input = (event: Event) => {
    if (lazy || !(event as InputEvent).isComposing) edit()
  }
  const start = () => { state.composing = true }
  const end = () => {
    state.composing = false
    edit()
  }
  const change = () => {
    // Some browsers finish a composition on blur with change alone.
    if (lazy || state.composing) {
      state.composing = false
      commit()
    }
  }
  const paste = () => {
    // Paste handlers may edit the value themselves. Native paste is also
    // followed by input; never insert clipboard text or cancel the event here.
    queueMicrotask(() => {
      if (fields.get(el) === state) edit()
    })
  }

  el.addEventListener('input', input)
  el.addEventListener('compositionstart', start)
  el.addEventListener('compositionend', end)
  el.addEventListener('paste', paste)
  el.addEventListener('change', change)

  function stop() {
    el.removeEventListener('input', input)
    el.removeEventListener('compositionstart', start)
    el.removeEventListener('compositionend', end)
    el.removeEventListener('paste', paste)
    el.removeEventListener('change', change)
    fields.delete(el)
  }

  fields.set(el, state)
  return state
}

/** Set an editable field's `dir` from the first strong character in its text. */
export const vAutoDir: ObjectDirective<HTMLElement, Direction | undefined> = {
  getSSRProps({ value, modifiers }, vnode) {
    let text: unknown
    // Vue's compiled SSR templates pass null instead of the target VNode.
    if (vnode) {
      const { type, props, children } = vnode
      const tag = typeof type === 'string' ? type.toLowerCase() : undefined
      if (!tag || (!isTextControl(tag) && !isEditable(props?.contenteditable))) return
      text = props?.value ?? props?.modelValue ?? (tag === 'input' ? undefined : children)
    }
    const dir = detectDirection(typeof text === 'string' ? text : '', explicitDir(value))
    return modifiers.align ? { dir, style: { textAlign: 'start' } } : { dir }
  },
  mounted(el, { value, modifiers }) {
    if (!supports(el)) return
    const state = listen(el, explicitDir(value), Boolean(modifiers.lazy))
    apply(el, state)
    if (modifiers.align) el.style.textAlign = 'start'
    // Native v-model initializes the value in its own mounted hook, which
    // can run after ours depending on the order in the template.
    queueMicrotask(() => {
      if (fields.get(el) === state && supports(el)) sync(el, state)
    })
  },
  updated(el, { value, modifiers }) {
    const current = fields.get(el)
    if (!supports(el)) {
      current?.stop()
      return
    }
    const state = current ?? listen(el, explicitDir(value), Boolean(modifiers.lazy))
    state.fallback = explicitDir(value)
    sync(el, state)
    if (modifiers.align) el.style.textAlign = 'start'
  },
  beforeUnmount(el) {
    fields.get(el)?.stop()
  },
}
