// @vitest-environment node
/**
 * Plate normalization, formatting, comparison, and `usePlateInput` must work
 * cleanly during SSR with no `window` or `document`.
 */
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports src/plates on the server with no DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const mod = await import('../src/plates')
  const plate = mod.normalizePlate('ا ب ح ١٢٣٤')
  expect(plate).toEqual({
    ok: true,
    country: 'SA',
    letters: 'ابح',
    latinLetters: 'ABJ',
    digits: '1234',
    text: 'ا ب ح 1234',
  })
  expect(mod.formatPlate(plate, 'arabic')).toBe('\u2067ا ب ح ١٢٣٤\u2069')
  expect(mod.formatPlate(plate, 'latin')).toBe('\u20661234 ABJ\u2069')
  expect(mod.formatPlate(plate, 'both')).toBe('\u2067ا ب ح ١٢٣٤\u2069 / \u20661234 ABJ\u2069')
  expect(mod.isSamePlate('ا ب ح ١٢٣٤', '1234 ABJ')).toBe(true)
  expect(mod.normalizePlate('أ ب ج ١٢٣', { country: 'EG' })).toEqual({
    ok: true,
    country: 'EG',
    letters: 'ابج',
    latinLetters: 'ABG',
    digits: '123',
    text: 'ا ب ج 123',
  })
})

it('renders a component using usePlateInput during SSR without DOM access', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const { usePlateInput } = await import('../src')

  const app = createSSRApp(
    defineComponent({
      setup() {
        const raw = ref('1234 ABJ')
        const { normalized, error, displayText, onInput } = usePlateInput(raw, {
          country: 'SA',
          style: 'both',
        })
        return () => h('div', { 'data-valid': String(Boolean(normalized.value)), 'data-error': error.value ?? 'none' }, [
          h('input', { value: raw.value, onInput }),
          h('output', displayText.value),
        ])
      },
    }),
  )

  const html = await renderToString(app)
  expect(html).toContain('data-valid="true"')
  expect(html).toContain('data-error="none"')
  expect(html).toContain('<output>\u2067ا ب ح ١٢٣٤\u2069 / \u20661234 ABJ\u2069</output>')
})
