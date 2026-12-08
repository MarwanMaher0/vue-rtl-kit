import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { useArabicSpeech } from '../../src/speech'
import { attachHost, removeHosts } from './hosts'

afterEach(() => {
  vi.restoreAllMocks()
  removeHosts()
})

it('waits for Chromium voices and advances native utterances in order on end events, without audio', () => {
  const engine = window.speechSynthesis
  expect(engine).toBeInstanceOf(SpeechSynthesis)
  expect(typeof window.SpeechSynthesisUtterance).toBe('function')
  const getVoices = vi.spyOn(engine, 'getVoices').mockReturnValue([])
  const speak = vi.spyOn(engine, 'speak').mockImplementation(() => {})
  // SpeechSynthesisVoice is not constructible. Stub only the branded voice
  // setter so the test does not need any Arabic voice packs installed on CI.
  const setVoice = vi.spyOn(SpeechSynthesisUtterance.prototype, 'voice', 'set').mockImplementation(() => {})
  const voice = Object.freeze({ name: 'Arabic fixture', lang: 'ar-EG', voiceURI: 'fixture:ar-EG', default: false, localService: true })
  let speech!: ReturnType<typeof useArabicSpeech>
  const wrapper = mount({
    setup() {
      speech = useArabicSpeech({ locale: 'ar-EG', rate: 1.25, pitch: 0.75 })
      return () => null
    },
  }, { attachTo: attachHost(document.createElement('div')) })
  try {
    expect(speech.supported.value).toBe(true)
    // Each sentence fits, but together they exceed the chunk limit.
    const sentences = [`${'مرحبا '.repeat(16).trimEnd()}.`, `${'أهلا '.repeat(17).trimEnd()}!`]
    speech.speak(sentences.join(' '))
    expect(speak).not.toHaveBeenCalled()
    getVoices.mockReturnValue([voice])
    engine.dispatchEvent(new Event('voiceschanged'))
    for (const [index, text] of sentences.entries()) {
      expect(speak).toHaveBeenCalledTimes(index + 1)
      expect(setVoice).toHaveBeenNthCalledWith(index + 1, voice)
      const utterance = speak.mock.calls[index]![0]
      expect(utterance).toBeInstanceOf(window.SpeechSynthesisUtterance)
      expect(utterance.text).toBe(text)
      expect(utterance.lang).toBe('ar-EG')
      expect(utterance.rate).toBe(1.25)
      expect(utterance.pitch).toBe(0.75)
      expect(speech.speaking.value).toBe(true)
      utterance.dispatchEvent(new SpeechSynthesisEvent('end', { utterance }))
    }
    expect(speak).toHaveBeenCalledTimes(2)
    expect(speech.speaking.value).toBe(false)
  }
  finally {
    wrapper.unmount()
  }
})
