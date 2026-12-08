import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, isReadonly, isRef } from 'vue'
import { MAX_SPEECH_CHUNK_LENGTH, prepareForSpeech, useArabicSpeech } from '../src/speech'

function voice(lang: string): SpeechSynthesisVoice {
  return Object.freeze({ name: lang, lang, voiceURI: lang, default: false, localService: true })
}
const egypt = voice('ar-EG')
const saudi = voice('ar-SA')
const english = voice('en-US')
const longText = ['شمس', 'بحر', 'نهر', 'ورد'].map(word => `${word} `.repeat(45).trim()).join(' ')

class Utterance {
  constructor(public text = '') {}
  voice: SpeechSynthesisVoice | null = null
  lang = ''
  rate = 1
  pitch = 1
  onend: (() => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
}

function install(voices: SpeechSynthesisVoice[] = [saudi]) {
  const engine = Object.assign(new EventTarget(), {
    getVoices: vi.fn(() => voices),
    speak: vi.fn<(_utterance: Utterance) => void>(),
    pause: vi.fn(), resume: vi.fn(), cancel: vi.fn(),
  })
  vi.stubGlobal('speechSynthesis', engine)
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  return engine
}

function setup(options?: Parameters<typeof useArabicSpeech>[0]) {
  let speech!: ReturnType<typeof useArabicSpeech>
  const wrapper = mount({
    setup() {
      speech = useArabicSpeech(options)
      expect(speech.supported.value).toBe(false) // not until onMounted
      return () => null
    },
  })
  return { speech, wrapper }
}

enableAutoUnmount(afterEach)
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('useArabicSpeech', () => {
  it.each(['speechSynthesis', 'SpeechSynthesisUtterance'])('is inert when %s is unavailable', (missing) => {
    const engine = install()
    vi.stubGlobal(missing, undefined)
    const { speech } = setup()
    speech.speak('مرحبا')
    speech.pause()
    speech.resume()
    speech.stop()
    expect(speech.supported.value).toBe(false)
    expect(speech.missingArabicVoice.value).toBe(false)
    expect(speech.speaking.value).toBe(false)
    expect(speech.paused.value).toBe(false)
    expect(engine.speak).not.toHaveBeenCalled()
  })

  it('waits for voiceschanged, refreshes the whole list, and starts only the most recent request', () => {
    const engine = install([])
    const { speech } = setup({ locale: 'ar-EG' })
    expect(speech.supported.value).toBe(true)
    expect(speech.voices.value).toEqual([])
    speech.speak('قديم')
    speech.speak('جديد')
    engine.dispatchEvent(new Event('voiceschanged')) // still empty
    expect(engine.speak).not.toHaveBeenCalled()

    engine.getVoices.mockReturnValue([english, saudi, egypt])
    engine.dispatchEvent(new Event('voiceschanged'))
    expect(speech.voices.value).toEqual([english, saudi, egypt])
    expect(engine.speak).toHaveBeenCalledTimes(1)
    expect(engine.speak.mock.calls[0]![0]).toMatchObject({ text: 'جديد', voice: egypt, lang: 'ar-EG' })
    engine.getVoices.mockReturnValue([egypt])
    engine.dispatchEvent(new Event('voiceschanged'))
    expect(speech.voices.value).toEqual([egypt])
    expect(engine.speak).toHaveBeenCalledTimes(1)
  })

  it('waits for the voice list even when the caller supplied a previously selected voice', () => {
    const engine = install([])
    const { speech } = setup({ voice: egypt })
    speech.speak('مرحبا')
    expect(engine.speak).not.toHaveBeenCalled()
    engine.getVoices.mockReturnValue([saudi, egypt])
    engine.dispatchEvent(new Event('voiceschanged'))
    expect(engine.speak).toHaveBeenCalledTimes(1)
    expect(engine.speak.mock.calls[0]![0].voice).toBe(egypt)
  })

  it.each([undefined, english])('does not speak using a non-Arabic or default voice (explicit: %s)', (explicit) => {
    const engine = install([english])
    const { speech } = setup({ voice: explicit })
    speech.speak('مرحبا')
    expect(engine.speak).not.toHaveBeenCalled()
    expect(speech.speaking.value).toBe(false)
    expect(speech.missingArabicVoice.value).toBe(true)
  })

  it('updates missingArabicVoice when the voice list changes, without needing a speech request', () => {
    const engine = install([])
    const { speech, wrapper } = setup()
    expect(isRef(speech.missingArabicVoice)).toBe(true)
    expect(isReadonly(speech.missingArabicVoice)).toBe(true)
    expect(speech.missingArabicVoice.value).toBe(false)
    for (const [list, missing] of [
      [[english], true], [[english, egypt], false], [[english], true], [[], false], [[english], true],
    ] as const) {
      engine.getVoices.mockReturnValue([...list])
      engine.dispatchEvent(new Event('voiceschanged'))
      expect(speech.missingArabicVoice.value).toBe(missing)
    }
    wrapper.unmount()
    expect(speech.missingArabicVoice.value).toBe(false)
  })

  it('sends one bounded chunk per end event, in order, with the selected voice and settings on every chunk', () => {
    const engine = install([english, saudi, egypt])
    const { speech } = setup({ voice: egypt, locale: 'ar-SA', rate: 1.25, pitch: 0.75 })
    const input = `المبلغ \u206812 SAR\u2069. ${longText}`
    const expected = prepareForSpeech(input, { locale: 'ar-SA' })
    expect(expected.length).toBeGreaterThan(2)
    speech.speak(input)
    for (const [index, text] of expected.entries()) {
      expect(engine.speak).toHaveBeenCalledTimes(index + 1)
      const utterance = engine.speak.mock.calls[index]![0]
      expect(speech.speaking.value).toBe(true)
      expect(utterance).toMatchObject({ text, lang: 'ar-EG', rate: 1.25, pitch: 0.75 })
      expect(utterance.voice).toBe(egypt)
      expect(utterance.text.length).toBeLessThanOrEqual(MAX_SPEECH_CHUNK_LENGTH)
      utterance.onend!()
    }
    expect(engine.speak).toHaveBeenCalledTimes(expected.length)
    expect(speech.speaking.value).toBe(false)
    expect(speech.paused.value).toBe(false)
  })

  it('keeps speaking while paused; stop cancels and prevents a delayed end from advancing', () => {
    const engine = install()
    const { speech } = setup()
    speech.speak(longText)
    const staleEnd = engine.speak.mock.calls[0]![0].onend!
    speech.pause()
    expect(engine.pause).toHaveBeenCalledTimes(1)
    expect(speech.paused.value).toBe(true)
    expect(speech.speaking.value).toBe(true)
    speech.resume()
    expect(engine.resume).toHaveBeenCalledTimes(1)
    expect(speech.paused.value).toBe(false)
    expect(speech.speaking.value).toBe(true)
    engine.cancel.mockClear()
    speech.stop()
    expect(engine.cancel).toHaveBeenCalledTimes(1)
    staleEnd()
    expect(engine.speak).toHaveBeenCalledTimes(1)
    expect(speech.speaking.value).toBe(false)
    expect(speech.paused.value).toBe(false)
  })

  it('does not start another chunk if an end arrives during a pause', () => {
    const engine = install()
    const { speech } = setup()
    speech.speak(longText)
    speech.pause()
    engine.speak.mock.calls[0]![0].onend!()
    expect(speech.speaking.value).toBe(true)
    expect(speech.paused.value).toBe(true)
    expect(engine.speak).toHaveBeenCalledTimes(1)
    speech.resume()
    expect(engine.speak).toHaveBeenCalledTimes(2)
    expect(speech.paused.value).toBe(false)
  })

  it('cancels the replaced sequence and ignores its end and error even while a new sequence is active', () => {
    const engine = install()
    const { speech } = setup()
    speech.speak(longText)
    const { onend, onerror } = engine.speak.mock.calls[0]![0]
    engine.cancel.mockClear()
    speech.speak('جديد')
    expect(engine.cancel).toHaveBeenCalledTimes(1)
    onend!()
    onerror!({ error: 'canceled' })
    expect(engine.speak).toHaveBeenCalledTimes(2)
    const replacement = engine.speak.mock.calls[1]![0]
    expect(replacement.text).toBe('جديد')
    expect(speech.speaking.value).toBe(true)
    replacement.onend!()
    expect(speech.speaking.value).toBe(false)
  })

  it('clears the sequence after a synthesis error without submitting its remaining chunks', () => {
    const engine = install()
    const { speech } = setup()
    speech.speak(longText)
    const { onend, onerror } = engine.speak.mock.calls[0]![0]
    speech.pause()
    onerror!({ error: 'synthesis-failed' })
    expect(speech.speaking.value).toBe(false)
    expect(speech.paused.value).toBe(false)
    onend!()
    expect(engine.speak).toHaveBeenCalledTimes(1)
    speech.speak('جديد')
    expect(engine.speak.mock.calls[1]![0].text).toBe('جديد')
  })

  it('stop clears a request that was waiting for voices', () => {
    const engine = install([])
    const { speech } = setup()
    speech.speak(longText)
    speech.stop()
    engine.getVoices.mockReturnValue([saudi])
    engine.dispatchEvent(new Event('voiceschanged'))
    expect(engine.speak).not.toHaveBeenCalled()
    expect(speech.speaking.value).toBe(false)
  })

  it('initializes in a standalone client scope and disposes its active speech, state and listener', () => {
    const engine = install([english, egypt, saudi])
    const scope = effectScope()
    const speech = scope.run(() => useArabicSpeech({ locale: 'ar-EG' }))!
    expect(speech.supported.value).toBe(true)
    expect(speech.voices.value).toEqual([english, egypt, saudi])
    speech.speak(longText)
    const utterance = engine.speak.mock.calls[0]![0]
    expect(utterance.voice).toBe(egypt)
    const staleEnd = utterance.onend!
    speech.pause()
    expect(speech.paused.value).toBe(true)

    engine.cancel.mockClear()
    scope.stop()
    expect(engine.cancel).toHaveBeenCalledTimes(1)
    expect(speech.supported.value).toBe(false)
    expect(speech.speaking.value).toBe(false)
    expect(speech.paused.value).toBe(false)
    expect(speech.voices.value).toEqual([])
    expect(speech.missingArabicVoice.value).toBe(false)
    engine.getVoices.mockClear()
    engine.dispatchEvent(new Event('voiceschanged'))
    expect(engine.getVoices).not.toHaveBeenCalled()
    staleEnd()
    speech.speak('جديد')
    expect(engine.speak).toHaveBeenCalledTimes(1)
  })

  it('ties a setup store to its own scope rather than the component that first uses it', () => {
    const engine = install()
    // Model a setup store without a Pinia dependency: its scope outlives the consumer.
    const storeScope = effectScope(true)
    let speech!: ReturnType<typeof useArabicSpeech>
    try {
      const consumer = mount({
        setup() {
          speech = storeScope.run(() => useArabicSpeech())!
          expect(speech.supported.value).toBe(true)
          return () => null
        },
      })
      consumer.unmount()
      speech.speak('مرحبا')
      expect(engine.speak).toHaveBeenCalledTimes(1)
    }
    finally {
      storeScope.stop()
    }
    expect(speech.supported.value).toBe(false)
    expect(engine.cancel).toHaveBeenCalledTimes(1)
  })

  it('disposes a scope waiting for voices without cancelling other speech or starting the pending request', () => {
    const engine = install([])
    const add = vi.spyOn(engine, 'addEventListener')
    const remove = vi.spyOn(engine, 'removeEventListener')
    const scope = effectScope()
    const speech = scope.run(() => useArabicSpeech())!
    expect(speech.supported.value).toBe(true)
    const listener = add.mock.calls.find(([type]) => type === 'voiceschanged')?.[1]
    expect(listener).toBeDefined()
    speech.speak('مرحبا')
    scope.stop()
    expect(remove.mock.calls.some(([type, fn]) => type === 'voiceschanged' && fn === listener)).toBe(true)
    expect(engine.cancel).not.toHaveBeenCalled()
    engine.getVoices.mockReturnValue([egypt])
    engine.dispatchEvent(new Event('voiceschanged'))
    expect(engine.speak).not.toHaveBeenCalled()
    expect(speech.supported.value).toBe(false)
    expect(speech.voices.value).toEqual([])
    expect(speech.speaking.value).toBe(false)
  })

  it('unmount removes the listener and cancels only when the component owns speech', () => {
    const engine = install()
    const add = vi.spyOn(engine, 'addEventListener')
    const remove = vi.spyOn(engine, 'removeEventListener')
    const owner = setup()
    const idle = setup()
    owner.speech.speak(longText)
    const staleEnd = engine.speak.mock.calls[0]![0].onend!
    engine.cancel.mockClear()
    idle.wrapper.unmount()
    expect(engine.cancel).not.toHaveBeenCalled()
    owner.wrapper.unmount()
    expect(engine.cancel).toHaveBeenCalledTimes(1)
    const listeners = add.mock.calls.filter(([type]) => type === 'voiceschanged').map(([, fn]) => fn)
    expect(listeners).toHaveLength(2)
    expect(remove.mock.calls.filter(([type]) => type === 'voiceschanged').map(([, fn]) => fn))
      .toEqual(expect.arrayContaining(listeners))
    engine.getVoices.mockClear()
    engine.dispatchEvent(new Event('voiceschanged'))
    expect(engine.getVoices).not.toHaveBeenCalled()
    staleEnd()
    expect(engine.speak).toHaveBeenCalledTimes(1)
    expect(owner.speech.speaking.value).toBe(false)
  })
})
