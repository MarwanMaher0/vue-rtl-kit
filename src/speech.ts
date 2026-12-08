import type { Ref } from 'vue'
import { computed, getCurrentInstance, getCurrentScope, onMounted, onScopeDispose, shallowReactive, shallowReadonly, toRefs } from 'vue'
import { stripBidiControls } from './bidi'
import { numberToArabicWords } from './words'

/** The picker only needs these fields, not native SpeechSynthesisVoice objects. */
export interface ArabicVoiceLike {
  lang: string
  name?: string
  localService?: boolean
}

export interface PickArabicVoiceOptions {
  /** Only an explicitly requested locale takes priority over `prefer`. */
  locale?: string
  prefer?: 'female' | 'male' | 'local' | 'remote'
}

const tag = (lang: string) => lang.trim().replace(/_/g, '-').toLowerCase()
const isArabicVoice = (v: ArabicVoiceLike) => /^ar(?:-|$)/.test(tag(v.lang))

const matchesLocale = (v: ArabicVoiceLike, locale?: string) => !!locale && tag(v.lang) === tag(locale)

/** Rank Arabic voices without reordering the list. Equal scores keep the first voice. */
export function pickArabicVoice<T extends ArabicVoiceLike>(voices: readonly T[] = [], { locale, prefer }: PickArabicVoiceOptions = {}): T | null {
  const arabic = voices.filter(isArabicVoice)
  const exact = arabic.filter(v => matchesLocale(v, locale))
  const group = exact.length ? exact : arabic
  return group.find(voice => {
    if (prefer === 'local') return voice.localService === true
    if (prefer === 'remote') return voice.localService === false
    // Gender isn't a Web Speech API field. A name hint is only a tie-breaker.
    if (prefer === 'female') return /\b(female|hoda|salma|zariyah|laila|zeina)(?:neural)?\b/i.test(voice.name ?? '')
    return prefer === 'male' && /\b(male|maged|majed|tarik|hamed|naayf)(?:neural)?\b/i.test(voice.name ?? '')
  }) ?? group[0] ?? null
}

export interface PrepareForSpeechOptions {
  /** Arabic locale for Gregorian month names. Defaults to ar-SA. */
  locale?: string
  numbers?: 'words' | 'digits'
  keepTashkeel?: boolean
}

const TITLES: Record<string, string> = { 'د.': 'دكتور', 'أ.د.': 'أستاذ دكتور', 'ص.ب.': 'صندوق بريد' }

// Keycaps (including their digit), flags, modifiers, tag sequences and ZWJ families.
const EMOJI = /[#*0-9]\uFE0F?\u20E3|\u200D?[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\uFE0E\uFE0F\u{E0020}-\u{E007F}]+/gu

function digitWords(digits: string): string {
  return Array.from(digits, d => numberToArabicWords(Number(d))).join(' ')
}

function spokenDate(token: string, locale: string): string {
  const parts = token.split(/[-/]/)
  if (token.includes('/')) parts.reverse()
  const [year, month, day] = parts as [string, string, string]
  const date = new Date(`${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T00:00Z`)
  if (date.getUTCDate() !== +day) return token
  return `${numberToArabicWords(+day)} ${date.toLocaleString(locale, { month: 'long', calendar: 'gregory', timeZone: 'UTC' })} ${numberToArabicWords(+year)}`
}

function spellNumber(token: string): string {
  const body = token.replace(/[,٬+−-]/g, '').split(/[.٫]/).map((digits, i) =>
    i || digits.length > 15 || /^0\d/.test(digits) ? digitWords(digits) : numberToArabicWords(+digits)).join(' فاصلة ')
  return (/^[-−]/.test(token) ? 'سالب ' : '') + body
}

/** Maximum length of a prepared utterance, in UTF-16 code units (`chunk.length`). */
export const MAX_SPEECH_CHUNK_LENGTH = 120

function chunks(text: string): string[] {
  const result: string[] = []
  let rest = text.trim().replace(/\s+/g, s => /[\r\n]/.test(s) ? '\n' : ' ')
  while (rest) {
    let cut = rest.length
    if (cut > MAX_SPEECH_CHUNK_LENGTH) {
      cut = MAX_SPEECH_CHUNK_LENGTH
      while (cut && !/^[!?؟،؛;…۔\n]|^[.,]\D/.test(rest.slice(cut - 1, cut + 1))) cut--
      if (!cut) cut = rest.lastIndexOf(' ', MAX_SPEECH_CHUNK_LENGTH)
      if (cut < 1) {
        cut = MAX_SPEECH_CHUNK_LENGTH
        while (cut && /\p{M}/u.test(rest[cut]!)) cut--
        cut ||= MAX_SPEECH_CHUNK_LENGTH
        if (/[\uD800-\uDBFF]/.test(rest[cut - 1]!)) cut--
      }
    }
    result.push(rest.slice(0, cut).trimEnd().replace(/\n/g, ' '))
    rest = rest.slice(cut).trimStart()
  }
  return result
}

/** Prepare nonempty Arabic utterances, each bounded by {@link MAX_SPEECH_CHUNK_LENGTH}. */
export function prepareForSpeech(text: string, options: PrepareForSpeechOptions = {}): string[] {
  const locale = tag(options.locale || 'ar-SA').match(/^ar(?:-[a-z]{2})?\b/)?.[0] || 'ar'
  const stripped = stripBidiControls(text).replace(/ـ/g, '').replace(EMOJI, ' ')
  // Both supported digit blocks are aligned on a 16-code-point boundary.
  const ascii = stripped.replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) & 15))
  let clean = ascii
  if (options.numbers !== 'digits') {
    // Digit transliteration is length-preserving, so identifiers can keep even their original digit script.
    clean = ascii.replace(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\b|[-−+]?\d+(?:[,٬]\d{3}\b)*(?:[.٫]\d+)?/g, (token, i: number) => {
      if (/\p{Script=Latin}/u.test(ascii.charAt(i - 1) + ascii.charAt(i + token.length))) return stripped.slice(i, i + token.length)
      return /\d[-/]/.test(token) ? spokenDate(token, locale) : spellNumber(token)
    }).replace(/[%٪]/g, ' بالمئة')
  }
  clean = clean.replace(/(^|\s)(أ\.د\.|د\.|ص\.ب\.)(?=\s|$)|\b[A-Z]{3}\b/g, (token, space, title) => {
    if (title) return space + TITLES[title]
    return Intl.DisplayNames ? new Intl.DisplayNames(locale, { type: 'currency' }).of(token)! : token
  })
  if (options.keepTashkeel === false) clean = clean.replace(/(?=\p{Script_Extensions=Arabic})\p{M}/gu, '')
  return chunks(clean)
}

export interface UseArabicSpeechOptions {
  locale?: string
  rate?: number
  pitch?: number
  voice?: SpeechSynthesisVoice
}

export interface UseArabicSpeechReturn {
  supported: Readonly<Ref<boolean>>
  voices: Readonly<Ref<readonly SpeechSynthesisVoice[]>>
  /** True only when the device reports a nonempty list without an Arabic voice. */
  missingArabicVoice: Readonly<Ref<boolean>>
  speaking: Readonly<Ref<boolean>>
  paused: Readonly<Ref<boolean>>
  speak(text: string): void
  pause(): void
  resume(): void
  stop(): void
}

/** Detect support after component mount, or immediately in a client-side effect scope. */
export function useArabicSpeech(options: UseArabicSpeechOptions = {}): UseArabicSpeechReturn {
  const state = shallowReactive({ supported: false, speaking: false, paused: false, voices: [] as SpeechSynthesisVoice[] })
  const selected = computed(() => {
    const { voice, locale } = options
    const arabic = state.voices.filter(isArabicVoice)
    return voice && arabic.includes(voice) ? voice : arabic.find(v => matchesLocale(v, locale)) || arabic[0]
  })
  const missingArabicVoice = computed(() => !!state.voices.length && !selected.value)
  let synth: SpeechSynthesis | undefined
  let queue: string[] = []
  let active: SpeechSynthesisUtterance | undefined

  function stop() {
    const cancel = !!active
    // Invalidate callbacks before cancel(): a late end/error belongs to the old request.
    active = undefined
    queue = []
    state.speaking = false
    if (cancel) synth?.cancel()
    if (state.paused) synth?.resume()
    state.paused = false
  }

  function advance() {
    if (!synth || active || state.paused || !queue.length) return
    const { pitch = 1, rate = 1 } = options
    const choice = selected.value
    if (!choice) {
      if (state.voices.length) stop()
      return
    }
    const utterance = new window.SpeechSynthesisUtterance(queue.pop())
    active = utterance
    Object.assign(utterance, { voice: choice, lang: choice.lang.replace(/_/g, '-'), pitch, rate })
    utterance.onend = () => {
      if (active !== utterance) return
      active = undefined
      if (queue.length) advance()
      else stop()
    }
    utterance.onerror = () => { if (active === utterance) stop() }
    state.speaking = true
    synth.speak(utterance)
  }

  function refreshVoices() {
    state.voices = synth?.getVoices() ?? []
    advance()
  }

  function initialize() {
    if (typeof window === 'undefined' || !window.SpeechSynthesisUtterance || !window.speechSynthesis) return
    synth = window.speechSynthesis
    state.supported = true
    synth.addEventListener('voiceschanged', refreshVoices)
    refreshVoices()
    onScopeDispose(() => {
      synth?.removeEventListener('voiceschanged', refreshVoices)
      stop()
      synth = undefined
      state.supported = false
      refreshVoices()
    })
  }

  const scope = getCurrentScope()
  const instance = getCurrentInstance()
  if (scope && instance && 'scope' in instance && instance.scope === scope) onMounted(initialize)
  // A setup store may be created by a component, but its scope is owned by the store.
  else if (scope) initialize()

  return {
    ...toRefs(shallowReadonly(state)), missingArabicVoice, stop,
    speak(text) {
      if (!synth) return
      stop()
      queue = prepareForSpeech(text, options).reverse()
      advance()
    },
    pause() {
      if (!state.speaking || state.paused) return
      state.paused = true
      synth?.pause()
    },
    resume() {
      if (!state.paused) return
      state.paused = false
      synth?.resume()
      advance()
    },
  }
}
