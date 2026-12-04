import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, toValue } from 'vue'
import type {
  NormalizedPlate,
  NormalizePlateOptions,
  PlateErrorCode,
  PlateFormatStyle,
  PlateInputScript,
} from '../plates'
import { foldPlateText, formatPlate, normalizePlate } from '../plates'

/** Options for {@link usePlateInput}. */
export interface UsePlateInputOptions extends NormalizePlateOptions {
  /** Display style used for `displayText` (defaults to `'arabic'`). */
  style?: PlateFormatStyle
  /** Target script for live letter folding during `onInput` (defaults to `'preserve'`). */
  script?: PlateInputScript
}

/** Reactive state and input handler returned by {@link usePlateInput}. */
export interface UsePlateInputReturn {
  /** Normalized plate when valid, or `null` when invalid. */
  normalized: ComputedRef<NormalizedPlate | null>
  /** Stable error code when invalid, or `null` when valid. */
  error: ComputedRef<PlateErrorCode | null>
  /** Bidi-isolated display text formatted with {@link formatPlate}, or `''` when invalid. */
  displayText: ComputedRef<string>
  /** Input event handler that folds digits and letters without moving the caret. */
  onInput: (event: Event) => void
}

/**
 * Reactive vehicle license plate field composable for Vue 3 forms.
 * SSR-safe: accesses no DOM APIs on the server.
 */
export function usePlateInput(
  modelRef: Ref<string>,
  options?: MaybeRefOrGetter<UsePlateInputOptions | undefined>,
): UsePlateInputReturn {
  const result = computed(() => normalizePlate(modelRef.value, toValue(options)))
  const normalized = computed<NormalizedPlate | null>(() => (result.value.ok ? result.value : null))

  return {
    normalized,
    error: computed<PlateErrorCode | null>(() => (result.value.ok ? null : result.value.error)),
    displayText: computed<string>(() => (normalized.value ? formatPlate(normalized.value, toValue(options)?.style) : '')),
    onInput(event: Event): void {
      const el = event.target as HTMLInputElement | null
      if (!el || typeof el.value !== 'string') return
      const raw = el.value
      if ((event as InputEvent).isComposing) {
        modelRef.value = raw
        return
      }
      const opts = toValue(options)
      const folded = foldPlateText(
        raw,
        typeof el.selectionStart === 'number' ? el.selectionStart : null,
        typeof el.selectionEnd === 'number' ? el.selectionEnd : null,
        opts?.country,
        opts?.script,
      )
      modelRef.value = folded.text
      if (folded.text !== raw) {
        el.value = folded.text
        if (folded.start !== null && folded.end !== null && el.setSelectionRange) {
          try {
            el.setSelectionRange(folded.start, folded.end)
          }
          catch {
            // Ignore selection errors on unsupported or detached inputs.
          }
        }
      }
    },
  }
}
