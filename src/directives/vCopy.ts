import type { DirectiveBinding, ObjectDirective } from 'vue'
import { copyPlainText } from '../clipboard'

interface State {
  binding: DirectiveBinding<string | undefined>
  stop: () => void
}

const hosts = new WeakMap<HTMLElement, State>()

/** Copy the bound string (or the host's current text) on activation. */
export const vCopy: ObjectDirective<HTMLElement, string | undefined> = {
  mounted(el, binding) {
    const native = el.matches('button,input[type=button],input[type=submit],input[type=reset],input[type=image]')
    const added = native ? [] : Object.entries({ role: 'button', tabindex: '0' })
      .filter(([attr]) => !el.hasAttribute(attr))
    for (const [attr, value] of added) el.setAttribute(attr, value)

    // Mount an empty region before announcing. Keep it outside the host so
    // that copying textContent a second time never copies the announcement.
    const doc = el.ownerDocument
    const live = doc.createElement('span')
    live.setAttribute('role', 'status')
    live.setAttribute('aria-live', 'polite')
    live.style.cssText = 'position:fixed;clip-path:inset(50%)'
    doc.body.appendChild(live)

    let timer: number | undefined
    const reset = () => { delete el.dataset.copied }
    const copy = async () => {
      const { modifiers, value } = state.binding
      const mode = modifiers.keep ? 'keep' : modifiers.isolate ? 'isolate' : 'strip'
      live.textContent = ''
      let ok: boolean
      try {
        ok = await copyPlainText(value ?? el.textContent!, mode)
      }
      catch { ok = false }
      if (hosts.get(el) !== state) return // Detached while the clipboard request was pending.

      window.clearTimeout(timer)
      if (ok) {
        el.dataset.copied = 'true'
        timer = window.setTimeout(reset, 2000)
      }
      else reset()
      live.textContent = ok ? el.dataset.copySuccess ?? 'Copied' : el.dataset.copyError ?? 'Copy failed'
      el.dispatchEvent(new CustomEvent(ok ? 'copy-success' : 'copy-error', { bubbles: true }))
    }
    const keydown = (event: KeyboardEvent) => {
      if (event.target !== el || event.defaultPrevented || event.repeat) return
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        el.click()
      }
    }
    el.addEventListener('click', copy)
    if (!native) el.addEventListener('keydown', keydown)
    const state = {
      binding,
      stop() {
        el.removeEventListener('click', copy)
        el.removeEventListener('keydown', keydown)
        for (const [attr, value] of added) {
          if (el.getAttribute(attr) === value) el.removeAttribute(attr)
        }
        window.clearTimeout(timer)
        reset()
        live.remove()
      },
    }
    hosts.set(el, state)
  },
  updated(el, binding) {
    hosts.get(el)!.binding = binding
  },
  unmounted(el) {
    hosts.get(el)!.stop()
    hosts.delete(el)
  },
}

/** Alias for `app.directive('copy', vCopy)`. */
export const copyDirective: ObjectDirective<HTMLElement, string | undefined> = vCopy
