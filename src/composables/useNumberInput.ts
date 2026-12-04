import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, hasInjectionContext, inject, ref, toValue, watch } from 'vue'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { FormatWhileTypingOptions } from '../numberinput'
import { formatWhileTyping } from '../numberinput'

/** Numeric `v-model` ref accepted by {@link useNumberInput} (including `defineModel<number | null>()`). */
export type NumberInputModel = Ref<number | null> | Ref<number | null | undefined>

/** Options for {@link useNumberInput}. */
export interface UseNumberInputOptions extends FormatWhileTypingOptions {
  /** Minimum numeric value enforced on blur. */
  min?: number
  /** Maximum numeric value enforced on blur. */
  max?: number
}

/** Attributes and event listeners ready to spread onto an `<input>` with `v-bind="inputProps"`. */
export interface NumberInputProps {
  type: 'text'
  inputmode: 'decimal' | 'numeric'
  dir: 'ltr'
  style: { direction: 'ltr', unicodeBidi: 'isolate' }
  value: string
  onInput: (event: Event) => void
  onPaste: (event: ClipboardEvent) => void
  onBlur: (event?: FocusEvent) => void
}

/** Reactive state and bindings returned by {@link useNumberInput}. */
export interface UseNumberInputReturn {
  /** Template ref for the bound `<input>` element (`ref="inputRef"`). */
  inputRef: Ref<HTMLInputElement | null>
  /** Localized display text currently shown in the input. */
  displayValue: Ref<string>
  /** `true` when the current input parses to a finite number. */
  valid: ComputedRef<boolean>
  /** Ready-to-bind input attributes and handlers (`v-bind="inputProps"`). */
  inputProps: ComputedRef<NumberInputProps>
}

// Formats any finite number (including 1e21, 1e-7, -1e-7) with Arabic separators (٬/٫)
// so formatWhileTyping reads the exact decimal without scientific notation in every locale.
const FA_FMT = /*#__PURE__*/ new Intl.NumberFormat('fa', { maximumFractionDigits: 20 })
const fmtModel = (v: number | null | undefined, o: FormatWhileTypingOptions, fallback?: string | false): string =>
  formatWhileTyping(Number.isFinite(v) ? FA_FMT.format((v as number) || 0) : (fallback as string), 0, o).text

/**
 * Bind a numeric Vue `v-model` ref to a localized `<input>` that accepts
 * Western, Arabic-Indic (`٠–٩`), and Persian (`۰–۹`) digits as well as Arabic
 * decimal (`٫`, `U+066B`) and thousands (`٬`, `U+066C`) separators.
 *
 * Shows localized grouped text while typing without jumping the caret, keeps
 * the numeric `model` ref in sync, strips currency labels and mixed text on
 * paste, clamps `min`/`max` on blur, and isolates the number left-to-right
 * inside RTL inputs (`dir="ltr"` plus `direction: ltr; unicode-bidi: isolate`).
 * Safe during SSR: touches no DOM APIs on the server.
 */
export function useNumberInput(
  model: NumberInputModel,
  options?: MaybeRefOrGetter<UseNumberInputOptions | undefined>,
): UseNumberInputReturn {
  const c = hasInjectionContext()
  const inst = c ? inject(rtlInstanceKey, null) : null
  const scope = (c && inject(directionScopeKey, null)) || inst

  const res = computed<UseNumberInputOptions>(() => {
    const o = toValue(options) || {}
    const loc = o.locale || (scope ? scope.locale.value : 'en')
    const cfg = o.numberingSystem || (inst ? inst.options.numberingSystem : undefined)
    return {
      ...o,
      locale: loc,
      numberingSystem: typeof cfg === 'object' ? cfg[loc] || cfg[loc.split('-')[0]!] : cfg,
    }
  })

  const inputRef = ref<HTMLInputElement | null>(null)
  const displayValue = ref('')
  let syncing = 0

  const apply = (text: string, next?: number | null, el = inputRef.value) => {
    displayValue.value = text
    if (el) el.value = text
    if (next !== undefined) {
      syncing = 1
      ;(model as Ref<number | null>).value = next
      syncing = 0
    }
  }

  const edit = (raw: string, caret: number, el: HTMLInputElement | null, forwardDelete?: boolean) => {
    const r = formatWhileTyping(raw, caret, res.value)
    const pos = r.caret + (forwardDelete && r.text === displayValue.value ? 1 : 0)
    apply(r.text, r.value, el)
    try {
      el!.setSelectionRange(pos, pos)
    }
    catch {
      // Ignore selection errors on unsupported or detached inputs.
    }
  }

  watch(
    [model, res],
    ([m, o], prev) => {
      if (!syncing) apply(fmtModel(m, o, prev && m === prev[0] && displayValue.value))
    },
    { flush: 'sync', immediate: true },
  )

  return {
    inputRef,
    displayValue,
    valid: computed(() => Number.isFinite(model.value)),
    inputProps: computed<NumberInputProps>(() => ({
      type: 'text',
      inputmode: res.value.maxFractionDigits === 0 ? 'numeric' : 'decimal',
      dir: 'ltr',
      style: { direction: 'ltr', unicodeBidi: 'isolate' },
      value: displayValue.value,
      onInput(e) {
        const el = e.target as HTMLInputElement | null
        if (!(e as InputEvent).isComposing && el) {
          edit(el.value, el.selectionStart!, el, (e as InputEvent).inputType === 'deleteContentForward')
        }
      },
      onPaste(e) {
        const el = e.target as HTMLInputElement | null
        const clip = e.clipboardData && e.clipboardData.getData('text/plain')
        if (el && clip != null) {
          e.preventDefault()
          const v = el.value
          const i = el.selectionStart!
          edit(v.slice(0, i) + clip + v.slice(el.selectionEnd!), i + clip.length, el)
        }
      },
      onBlur(e) {
        const o = res.value
        const m = model.value
        const v = Number.isFinite(m) ? ((m! < o.min! ? o.min! : m! > o.max! ? o.max! : m!) || 0) : null
        apply(fmtModel(v, o), v, e && (e.target as HTMLInputElement))
      },
    })),
  }
}
