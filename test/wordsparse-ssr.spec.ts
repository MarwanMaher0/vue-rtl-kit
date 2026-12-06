// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { parseArabicAmount, parseArabicNumberWords, useArabicNumberWords } from '../src'

describe('Arabic number words parsing on the server', () => {
  it('imports and parses without window or document', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(parseArabicNumberWords('ألفان وخمسة وعشرون')).toEqual({
      ok: true, value: 2025, matched: 'ألفان وخمسة وعشرون', rest: '',
    })
    expect(parseArabicAmount('خمسة ريالات سعودية وخمسون هللة')).toEqual({
      ok: true, value: 5.5, currency: 'SAR', minor: 50, matched: 'خمسة ريالات سعودية وخمسون هللة', rest: '',
    })
    expect(parseArabicAmount('ريال')).toEqual({ ok: true, value: 1, currency: 'SAR', minor: 0, matched: 'ريال', rest: '' })
    expect(parseArabicNumberWords('مرحبا')).toEqual({ ok: false, reason: 'no-match' })
  })

  it('renders the composable result into server HTML', async () => {
    const app = createSSRApp(defineComponent({
      setup() {
        const text = ref('ثلاثة فاصلة خمسة')
        const { value, amount, error } = useArabicNumberWords(text)
        return () => h('p', { dir: 'rtl', lang: 'ar' }, `${value.value}:${amount.value}:${error.value}`)
      },
    }))
    expect(await renderToString(app)).toBe('<p dir="rtl" lang="ar">3.5:null:null</p>')
  })

  it('renders a parsed amount on the server', async () => {
    const app = createSSRApp(defineComponent({
      setup() {
        const text = ref('خمسة جنيهات مصرية وخمسة قروش')
        const { amount, error } = useArabicNumberWords(text)
        return () => h('p', { dir: 'rtl', lang: 'ar' }, `${amount.value?.currency}:${amount.value?.value}:${amount.value?.minor}:${error.value}`)
      },
    }))
    expect(await renderToString(app)).toBe('<p dir="rtl" lang="ar">EGP:5.05:5:null</p>')
  })
})
