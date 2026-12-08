// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, effectScope, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders useArabicSpeech without any browser speech APIs', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof SpeechSynthesisUtterance).toBe('undefined')
  const { useArabicSpeech } = await import('../src/speech')
  const html = await renderToString(createSSRApp({
    setup() {
      const { supported, voices, missingArabicVoice, speaking, paused, speak, pause, resume, stop } = useArabicSpeech()
      speak('مرحبا')
      pause()
      resume()
      stop()
      return () => h('p', `${supported.value}:${voices.value.length}:${missingArabicVoice.value}:${speaking.value}:${paused.value}`)
    },
  }))
  expect(html).toBe('<p>false:0:false:false:false</p>')
})

it('keeps standalone effect scopes inert during SSR, including on disposal', async () => {
  expect(typeof window).toBe('undefined')
  const { useArabicSpeech } = await import('../src/speech')
  const scope = effectScope()
  const speech = scope.run(() => useArabicSpeech())!
  try {
    speech.speak('مرحبا')
    speech.pause()
    speech.resume()
    speech.stop()
    expect(speech.supported.value).toBe(false)
    expect(speech.voices.value).toEqual([])
    expect(speech.missingArabicVoice.value).toBe(false)
    expect(speech.speaking.value).toBe(false)
    expect(speech.paused.value).toBe(false)
  }
  finally {
    scope.stop()
  }
})
