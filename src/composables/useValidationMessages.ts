import type { MaybeRefOrGetter } from 'vue'
import { toValue } from 'vue'
import { bindValidation, createZodErrorMap, generateVeeMessage } from '../validation'
import type { ValidationAdapterOptions } from '../validation'

export interface UseValidationMessagesOptions {
  locale?: MaybeRefOrGetter<string>
  labels?: MaybeRefOrGetter<Readonly<Record<string, string>>>
}

export interface UseValidationMessagesReturn {
  t: ReturnType<typeof bindValidation>
  errorMap: ReturnType<typeof createZodErrorMap>
  generateMessage: ReturnType<typeof generateVeeMessage>
}

/** Stable callbacks read the current locale and labels even when called outside setup. */
export function useValidationMessages(options: UseValidationMessagesOptions = {}): UseValidationMessagesReturn {
  const current: ValidationAdapterOptions = {
    get locale() { return toValue(options.locale) },
    get labels() { return toValue(options.labels) },
  }
  return { t: bindValidation(current), errorMap: createZodErrorMap(current), generateMessage: generateVeeMessage(current) }
}
