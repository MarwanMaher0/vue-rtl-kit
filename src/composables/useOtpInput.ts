import type { ComponentPublicInstance, ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, hasInjectionContext, inject, toValue } from 'vue'
import { directionScopeKey } from '../keys'
import { extractCode, normalizeCodeInput, OTP_BOX_DIRECTION } from '../otp'

/** String `v-model` ref accepted by {@link useOtpInput} (including `defineModel<string>()`). */
export type OtpInputModel = Ref<string> | Ref<string | undefined>

/** Options for {@link useOtpInput}. */
export interface UseOtpInputOptions {
  /** Number of split code boxes. Defaults to `6`. */
  length?: number
  /**
   * Automatically submit the enclosing `<form>` (via `requestSubmit()`) once
   * all boxes are filled. Defaults to `false`.
   */
  autoSubmit?: boolean
  /** Fired once with the complete normalized code when all boxes become filled. */
  onComplete?: (code: string) => void
  /** Allow ASCII Latin letters (`A–Z`, `a–z`) in addition to digits. Defaults to `false`. */
  allowLetters?: boolean
  /**
   * BCP-47 locale tag used to translate each box's `aria-label` (`"Digit i of N"`).
   * Defaults to the nearest `<RtlProvider>` / `createRtl()` locale, or `'en'`.
   */
  locale?: string
  /** Custom `aria-label` builder receiving the 1-based box position and total length. */
  ariaLabel?: (position: number, length: number) => string
}

/** Attributes, ref callback, and event listeners for one OTP input box (`v-bind="box"`). */
export interface OtpBoxProps {
  ref: (el: Element | ComponentPublicInstance | null) => void
  type: 'text'
  inputmode: 'numeric' | 'text'
  autocomplete?: 'one-time-code'
  dir: 'ltr'
  'aria-label': string
  value: string
  onInput: (event: Event) => void
  onKeydown: (event: KeyboardEvent) => void
  onPaste: (event: ClipboardEvent) => void
  onFocus: (event: FocusEvent) => void
}

/** Attributes for the split-box group container (`v-bind="containerProps"`). */
export interface OtpContainerProps {
  role: 'group'
  dir: 'ltr'
}

/** Reactive state, bindings, and helpers returned by {@link useOtpInput}. */
export interface UseOtpInputReturn {
  /** Normalized single-character value (`''` when empty) for each box. */
  values: ComputedRef<string[]>
  /** Ready-to-bind props for each of the `length` `<input>` elements (`v-bind="box"`). */
  boxes: ComputedRef<OtpBoxProps[]>
  /** Ready-to-bind attributes keeping the split-box container left to right (`v-bind="containerProps"`). */
  containerProps: OtpContainerProps
  /** `true` when every box holds a character. */
  complete: ComputedRef<boolean>
  /** Focus box `index` (clamped to `0..length - 1`). No-op on the server. */
  focus: (index?: number) => void
  /** Clear all boxes and reset the model to `''`, optionally focusing the first box. */
  clear: (focusFirst?: boolean) => void
}

function formatBoxLabel(lang: string, position: number, length: number): string {
  if (lang === 'ar') return `الرقم ${position} من ${length}`
  if (lang === 'fa') return `رقم ${position} از ${length}`
  if (lang === 'he' || lang === 'iw') return `ספרה ${position} מתוך ${length}`
  if (lang === 'ur') return `ہندسہ ${position} از ${length}`
  return `Digit ${position} of ${length}`
}

/**
 * Manage `N` split one-time code or PIN `<input>` boxes with full Arabic,
 * Persian, and international digit support, SMS paste extraction, visual
 * left-to-right navigation, translated `aria-label`s, and SSR safety.
 *
 * Split code boxes always run left to right (`dir="ltr"` on both
 * `containerProps` and each box) even inside `dir="rtl"` pages and forms, and
 * `ArrowLeft` / `ArrowRight` move in visual order regardless of page direction.
 * Touches no DOM APIs on the server.
 */
export function useOtpInput(
  model: OtpInputModel,
  options?: MaybeRefOrGetter<UseOtpInputOptions | undefined>,
): UseOtpInputReturn {
  const scope = hasInjectionContext() && inject(directionScopeKey, null)
  const inputs: Array<HTMLInputElement | null> = []

  const values = computed(() => {
    const o = toValue(options) || {}
    const n = o.length! > 0 ? o.length! | 0 : 6
    const clean = normalizeCodeInput(model.value as string, o)
    return Array.from({ length: n }, (_, i) => clean[i] || '')
  })

  function focus(index = 0): void {
    const n = values.value.length
    const el = inputs[index < 0 ? 0 : index < n ? index : n - 1]
    if (el) el.focus()
  }

  function updateCells(start: number, text: string, focusIndex = -1, notify?: boolean): void {
    const cur = values.value
    const n = cur.length
    const prev = cur.join('')
    const next = start < 0
      ? ''
      : (prev.slice(0, start) + text + prev.slice(start + (text.length || 1))).slice(0, n)
    ;(model as Ref<string>).value = next
    inputs.forEach((el, i) => {
      if (el) el.value = next[i] || ''
    })
    if (focusIndex >= 0) focus(focusIndex)
    if (notify && next.length === n && next !== prev) {
      const o = toValue(options) || {}
      if (o.onComplete) o.onComplete(next)
      const form = o.autoSubmit && inputs[0] && inputs[0].form
      if (form) {
        try {
          form.requestSubmit()
        }
        catch {
          form.dispatchEvent(new Event('submit'))
        }
      }
    }
  }

  function fillFrom(index: number, text: string | null): void {
    if (!text) return
    const start = text.length < values.value.length ? index : 0
    updateCells(start, text, start + text.length, true)
  }

  return {
    values,
    complete: computed(() => values.value.every(v => v)),
    containerProps: { role: 'group', dir: OTP_BOX_DIRECTION },
    focus,
    clear: (focusFirst?: boolean) => updateCells(-1, '', focusFirst ? 0 : -1),
    boxes: computed<OtpBoxProps[]>(() => {
      const o = toValue(options) || {}
      const cur = values.value
      const n = cur.length
      const lang = (o.locale || (scope && scope.locale.value) || '').slice(0, 2).toLowerCase()
      return cur.map((value, i): OtpBoxProps => ({
        ref: (el) => { inputs[i] = el as HTMLInputElement | null },
        type: 'text',
        inputmode: o.allowLetters ? 'text' : 'numeric',
        autocomplete: i ? undefined : 'one-time-code',
        dir: OTP_BOX_DIRECTION,
        'aria-label': o.ariaLabel ? o.ariaLabel(i + 1, n) : formatBoxLabel(lang, i + 1, n),
        value,
        onInput(e) {
          if ((e as InputEvent).isComposing) return
          const el = e.target as HTMLInputElement
          const raw = el.value
          const prev = values.value[i]!
          if (!raw) return updateCells(i, '')
          const clean = normalizeCodeInput(raw, o)
          const typed = prev && raw.length > 1 && clean.length <= 2 ? clean.replace(prev, '') : clean
          if (!typed) el.value = prev
          else fillFrom(i, typed.length === 1 ? typed : (!o.allowLetters && extractCode(raw, o)) || clean)
        },
        onKeydown(e) {
          const target = ({ ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: n - 1 } as Record<string, number>)[e.key]
          if (target !== undefined || e.key === 'Backspace') {
            e.preventDefault()
            if (target !== undefined) focus(target)
            else {
              const j = values.value[i] ? i : i - 1
              if (j >= 0) updateCells(j, '', j)
            }
          }
        },
        onPaste(e) {
          const clip = e.clipboardData && e.clipboardData.getData('text/plain')
          if (clip) {
            e.preventDefault()
            fillFrom(i, o.allowLetters ? normalizeCodeInput(clip, o) : extractCode(clip, o))
          }
        },
        onFocus: e => (e.target as HTMLInputElement).select(),
      }))
    }),
  }
}
