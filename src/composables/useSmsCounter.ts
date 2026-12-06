import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, hasInjectionContext, inject, toValue } from 'vue'
import { withNumberingSystem } from '../format'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { SmsInfo } from '../sms'
import { smsInfo } from '../sms'

export interface UseSmsCounterOptions {
  /** No limit by default. Values and reactive sources are both accepted. */
  maxSegments?: MaybeRefOrGetter<number | undefined>
  /** Overrides the nearest RTL scope or app locale. Defaults to English without either. */
  locale?: MaybeRefOrGetter<string | undefined>
}

export interface UseSmsCounterReturn {
  info: ComputedRef<SmsInfo>
  overLimit: ComputedRef<boolean>
  label: ComputedRef<string>
}

/** @internal Shared with SmsCounter for its segment-only announcement. */
export function createSmsCounterState(
  text: MaybeRefOrGetter<string>,
  options: UseSmsCounterOptions = {},
) {
  const inContext = hasInjectionContext()
  const scope = inContext ? inject(directionScopeKey, null) : null
  const instance = inContext ? inject(rtlInstanceKey, null) : null
  const locale = computed(() => toValue(options.locale) ?? scope?.locale.value ?? instance?.locale.value ?? 'en')
  const language = computed(() => locale.value.split(/[-_]/)[0]!.toLowerCase() === 'ar' ? 'ar' : 'en')
  const numbers = computed(() => {
    const tag = locale.value
    const configured = instance?.options.numberingSystem
    const numbering = typeof configured === 'string' ? configured : configured?.[tag] ?? configured?.[tag.split(/[-_]/)[0]!]
    try {
      return new Intl.NumberFormat(withNumberingSystem(tag, numbering), { useGrouping: false })
    }
    catch {
      return new Intl.NumberFormat(withNumberingSystem(language.value, numbering), { useGrouping: false })
    }
  })

  const info = computed(() => smsInfo(toValue(text)))
  const overLimit = computed(() => {
    const max = toValue(options.maxSegments)
    return max !== undefined && info.value.segments > max
  })
  const segmentLabel = computed(() => {
    const { segments } = info.value
    const count = numbers.value.format(segments)
    return language.value === 'ar'
      ? `عدد أجزاء الرسالة: ${count}`
      : `${count} SMS ${segments === 1 ? 'segment' : 'segments'}`
  })
  const label = computed(() => {
    const remaining = numbers.value.format(info.value.remaining)
    return language.value === 'ar'
      ? `${segmentLabel.value}، الوحدات المتبقية: ${remaining}`
      : `${segmentLabel.value} · ${remaining} ${info.value.remaining === 1 ? 'unit' : 'units'} left`
  })
  return { info, overLimit, label, segmentLabel, language }
}

/** Track SMS encoding, parts and headroom with a reactive, localized label. */
export function useSmsCounter(
  text: MaybeRefOrGetter<string>,
  options?: UseSmsCounterOptions,
): UseSmsCounterReturn {
  const { info, overLimit, label } = createSmsCounterState(text, options)
  return { info, overLimit, label }
}
