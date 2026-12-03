import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { ZatcaInvoiceInput, ZatcaQrProblem } from '../zatca'
import { inspectZatcaInvoice } from '../zatca'

/** Computed state returned by {@link useZatcaQr}. */
export interface UseZatcaQrReturn {
  /** The Base64 text for the QR code, or `''` while the invoice has a problem. */
  payload: ComputedRef<string>
  /** `true` when there are no problems, so `payload` can be printed. */
  valid: ComputedRef<boolean>
  /** One entry for each field that is empty, unreadable, or too long, in tag order. */
  problems: ComputedRef<ZatcaQrProblem[]>
}

/**
 * Reactive ZATCA (Fatoora) phase 1 QR payload for a Saudi simplified tax
 * invoice. `source` is a reactive object, a ref, or a getter; fields may be
 * missing or `null` while a form is being filled in.
 *
 * `payload` is what `encodeZatcaQr` returns for the invoice and `''` where it
 * would throw, so an incomplete QR code is never printed. Holds only computed
 * refs: no plugin, DOM, or lifecycle hooks required (SSR-safe).
 */
export function useZatcaQr(
  source: MaybeRefOrGetter<ZatcaInvoiceInput | null | undefined>,
): UseZatcaQrReturn {
  const state = computed(() => inspectZatcaInvoice(toValue(source)))
  return {
    payload: computed(() => state.value.payload),
    valid: computed(() => !state.value.problems.length),
    problems: computed(() => state.value.problems),
  }
}
