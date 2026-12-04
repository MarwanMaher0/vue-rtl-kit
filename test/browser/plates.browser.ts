import { afterEach, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { formatPlate, normalizePlate, usePlateInput } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

function charRect(textNode: Node, start: number, end = start + 1): DOMRect {
  const range = document.createRange()
  range.setStart(textNode, start)
  range.setEnd(textNode, end)
  return range.getBoundingClientRect()
}

it('keeps a latin-formatted Saudi plate in left-to-right visual order inside a dir="rtl" paragraph', () => {
  // First verify the raw bug: without bidi isolates, "1234 ABJ" swaps sides inside dir="rtl"
  const rawParagraph = attachHost(document.createElement('p'))
  rawParagraph.dir = 'rtl'
  rawParagraph.lang = 'ar'
  rawParagraph.style.whiteSpace = 'nowrap'
  rawParagraph.textContent = 'رقم اللوحة: 1234 ABJ مسجّلة'
  const rawText = rawParagraph.firstChild!
  const rawContent = rawText.textContent!
  const rawDigitsRect = charRect(rawText, rawContent.indexOf('1234'), rawContent.indexOf('1234') + 4)
  const rawLettersRect = charRect(rawText, rawContent.indexOf('ABJ'), rawContent.indexOf('ABJ') + 3)
  expect(rawDigitsRect.left).toBeGreaterThan(rawLettersRect.right)

  // Now verify formatPlate(..., 'latin') keeps "1234" strictly left of "ABJ" inside dir="rtl"
  const paragraph = attachHost(document.createElement('p'))
  paragraph.dir = 'rtl'
  paragraph.lang = 'ar'
  paragraph.style.whiteSpace = 'nowrap'
  const prefix = 'رقم اللوحة: '
  const formatted = formatPlate(normalizePlate('ا ب ح ١٢٣٤'), 'latin')
  paragraph.textContent = `${prefix}${formatted} مسجّلة`

  const text = paragraph.firstChild!
  const content = text.textContent!
  const digitsStart = content.indexOf('1234', prefix.length)
  const lettersStart = content.indexOf('ABJ', prefix.length)
  expect(digitsStart).toBeGreaterThan(prefix.length)
  expect(lettersStart).toBeGreaterThan(digitsStart)

  const digitsRect = charRect(text, digitsStart, digitsStart + 4)
  const lettersRect = charRect(text, lettersStart, lettersStart + 3)
  expect(digitsRect.width).toBeGreaterThan(0)
  expect(lettersRect.width).toBeGreaterThan(0)
  expect(digitsRect.right).toBeLessThan(lettersRect.left)
})

it('keeps an arabic-formatted Saudi plate and its digits in visual order inside a dir="rtl" paragraph', () => {
  const paragraph = attachHost(document.createElement('p'))
  paragraph.dir = 'rtl'
  paragraph.lang = 'ar'
  paragraph.style.whiteSpace = 'nowrap'
  const prefix = 'السيارة 1 - لوحة: '
  const formatted = formatPlate(normalizePlate('1234 ABJ'), 'arabic')
  paragraph.textContent = `${prefix}${formatted} - 2026`

  const text = paragraph.firstChild!
  const content = text.textContent!
  const base = prefix.length

  const alefIdx = content.indexOf('ا', base)
  const behIdx = content.indexOf('ب', alefIdx + 1)
  const hahIdx = content.indexOf('ح', behIdx + 1)
  const digitsIdx = content.indexOf('١٢٣٤', hahIdx + 1)

  const alefRect = charRect(text, alefIdx)
  const behRect = charRect(text, behIdx)
  const hahRect = charRect(text, hahIdx)
  const digitsRect = charRect(text, digitsIdx, digitsIdx + 4)
  const d1Rect = charRect(text, digitsIdx)
  const d4Rect = charRect(text, digitsIdx + 3)

  // In RTL Arabic reading order: ا (rightmost) > ب > ح > ١٢٣٤ (leftmost)
  expect(alefRect.left).toBeGreaterThan(behRect.left)
  expect(behRect.left).toBeGreaterThan(hahRect.left)
  expect(hahRect.left).toBeGreaterThan(digitsRect.left)
  // Inside the Arabic-Indic number, ١ stays to the left of ٤
  expect(d1Rect.left).toBeLessThan(d4Rect.left)
})

it('keeps both halves of a bilingual formatted plate in visual order inside a dir="rtl" paragraph', () => {
  const paragraph = attachHost(document.createElement('p'))
  paragraph.dir = 'rtl'
  paragraph.lang = 'ar'
  paragraph.style.whiteSpace = 'nowrap'
  const prefix = 'اللوحة: '
  const formatted = formatPlate(normalizePlate('أ ب ج ١٢٣', { country: 'EG' }), 'both')
  paragraph.textContent = `${prefix}${formatted} مسجّلة`

  const text = paragraph.firstChild!
  const content = text.textContent!
  const base = prefix.length

  const arLettersIdx = content.indexOf('ا ب ج', base)
  const arDigitsIdx = content.indexOf('١٢٣', arLettersIdx)
  const laDigitsIdx = content.indexOf('123', arDigitsIdx)
  const laLettersIdx = content.indexOf('ABG', laDigitsIdx)

  const arLettersRect = charRect(text, arLettersIdx, arLettersIdx + 5)
  const arDigitsRect = charRect(text, arDigitsIdx, arDigitsIdx + 3)
  const laDigitsRect = charRect(text, laDigitsIdx, laDigitsIdx + 3)
  const laLettersRect = charRect(text, laLettersIdx, laLettersIdx + 3)

  // Arabic half is on the right of Latin half in RTL
  expect(arDigitsRect.left).toBeGreaterThan(laLettersRect.right)
  // Inside Arabic half: letters right of digits
  expect(arLettersRect.left).toBeGreaterThan(arDigitsRect.left)
  // Inside Latin half: digits strictly left of letters
  expect(laDigitsRect.right).toBeLessThan(laLettersRect.left)
})

it('preserves caret position in a real input when usePlateInput folds digits and letters', async () => {
  const host = attachHost(document.createElement('div'))
  const model = ref('AB 34')

  const app = createApp(
    defineComponent({
      setup() {
        const { displayText, onInput } = usePlateInput(model)
        return () => h('div', [
          h('input', { value: model.value, onInput }),
          h('output', displayText.value),
        ])
      },
    }),
  )
  app.mount(host)

  try {
    const input = host.querySelector('input')!
    input.focus()
    input.value = 'abj ١٢34'
    input.setSelectionRange(6, 6)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()

    expect(input.value).toBe('ABJ 1234')
    expect(model.value).toBe('ABJ 1234')
    expect(input.selectionStart).toBe(6)
    expect(input.selectionEnd).toBe(6)
    expect(host.querySelector('output')!.textContent).toBe('\u2067ا ب ح ١٢٣٤\u2069')
  }
  finally {
    app.unmount()
  }
})
