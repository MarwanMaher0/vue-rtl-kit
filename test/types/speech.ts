import type { PickArabicVoiceOptions, PrepareForSpeechOptions, UseArabicSpeechOptions, UseArabicSpeechReturn } from 'vue-rtl-kit'
import { MAX_SPEECH_CHUNK_LENGTH, pickArabicVoice, prepareForSpeech, useArabicSpeech } from 'vue-rtl-kit'

export const chunkLimit: number = MAX_SPEECH_CHUNK_LENGTH

const voices = [{ lang: 'ar-EG', id: 42 }] as const
const preference: PickArabicVoiceOptions = { locale: 'ar-EG', prefer: 'local' }
export const chosen: typeof voices[number] | null = pickArabicVoice(voices, preference)
export const unavailable = pickArabicVoice(undefined)
const prep: PrepareForSpeechOptions = { numbers: 'digits', keepTashkeel: false }
export const chunks: string[] = prepareForSpeech('المبلغ ٤٢ SAR', prep)

export function setup(voice?: SpeechSynthesisVoice): UseArabicSpeechReturn {
  const options: UseArabicSpeechOptions = { voice, rate: 1, pitch: 1 }
  const speech = useArabicSpeech(options)
  const missing: boolean = speech.missingArabicVoice.value
  if (!missing) speech.speak('مرحبا')
  // @ts-expect-error The missing-voice indicator is read-only.
  speech.missingArabicVoice.value = true
  // @ts-expect-error Speech state is read-only.
  speech.paused.value = true
  return speech
}
