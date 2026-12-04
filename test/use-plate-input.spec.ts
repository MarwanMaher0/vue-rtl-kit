// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { usePlateInput } from '../src/composables/usePlateInput'
import type { PlateCountry, PlateFormatStyle, PlateInputScript } from '../src/plates'

function makeInput(value: string, selectionStart: number, selectionEnd = selectionStart): HTMLInputElement {
  const input = document.createElement('input')
  input.value = value
  input.setSelectionRange(selectionStart, selectionEnd)
  return input
}

describe('usePlateInput', () => {
  it('reactively computes normalized, error, and displayText as modelRef and options change', () => {
    const raw = ref('')
    const country = ref<PlateCountry>('SA')
    const style = ref<PlateFormatStyle>('arabic')

    const { normalized, error, displayText } = usePlateInput(raw, () => ({
      country: country.value,
      style: style.value,
    }))

    expect(normalized.value).toBeNull()
    expect(error.value).toBe('empty')
    expect(displayText.value).toBe('')

    raw.value = '1234 abj'
    expect(normalized.value).toEqual({
      ok: true,
      country: 'SA',
      letters: 'ابح',
      latinLetters: 'ABJ',
      digits: '1234',
      text: 'ا ب ح 1234',
    })
    expect(error.value).toBeNull()
    expect(displayText.value).toBe('\u2067ا ب ح ١٢٣٤\u2069')

    style.value = 'latin'
    expect(displayText.value).toBe('\u20661234 ABJ\u2069')

    style.value = 'both'
    expect(displayText.value).toBe('\u2067ا ب ح ١٢٣٤\u2069 / \u20661234 ABJ\u2069')

    // Switching country to EG rejects SA letter J (ح)
    country.value = 'EG'
    expect(normalized.value).toBeNull()
    expect(error.value).toBe('invalid-letter')
    expect(displayText.value).toBe('')

    raw.value = 'أ ب ج ١٢٣'
    expect(normalized.value).toEqual({
      ok: true,
      country: 'EG',
      letters: 'ابج',
      latinLetters: 'ABG',
      digits: '123',
      text: 'ا ب ج 123',
    })
    expect(error.value).toBeNull()
    expect(displayText.value).toBe('\u2067ا ب ج ١٢٣\u2069 / \u2066123 ABG\u2069')
  })

  it('folds digits and letters onInput without moving the caret', () => {
    const raw = ref('')
    const { onInput, normalized } = usePlateInput(raw)

    // Typing Arabic-Indic digits and lowercase Latin in the middle of an input
    const input = makeInput('ab١٢j 34', 4)
    onInput({ target: input } as unknown as Event)

    expect(raw.value).toBe('AB12J 34')
    expect(input.value).toBe('AB12J 34')
    expect(input.selectionStart).toBe(4)
    expect(input.selectionEnd).toBe(4)

    // Typing Persian digits and Arabic variants at a caret in the middle
    const input2 = makeInput('أ ب ي ۱٢٣٤', 5)
    onInput({ target: input2 } as unknown as Event)

    expect(raw.value).toBe('ا ب ى 1234')
    expect(input2.value).toBe('ا ب ى 1234')
    expect(input2.selectionStart).toBe(5)
    expect(input2.selectionEnd).toBe(5)
    expect(normalized.value).toMatchObject({
      ok: true,
      letters: 'ابى',
      latinLetters: 'ABV',
      digits: '1234',
    })
  })

  it('adjusts caret accurately when stripping bidi marks or tatweel before the caret', () => {
    const raw = ref('')
    const { onInput } = usePlateInput(raw)

    // Caret right after 'هـ' (index 2): stripping tatweel at index 1 shifts caret to 1
    const input = makeInput('هـ و ى 123', 2)
    onInput({ target: input } as unknown as Event)
    expect(input.value).toBe('ه و ى 123')
    expect(input.selectionStart).toBe(1)
    expect(input.selectionEnd).toBe(1)

    // Selection spanning over a bidi control character
    const input2 = makeInput('\u206612\u200F34 ABJ\u2069', 1, 6)
    onInput({ target: input2 } as unknown as Event)
    expect(input2.value).toBe('1234 ABJ')
    expect(input2.selectionStart).toBe(0)
    expect(input2.selectionEnd).toBe(4)
  })

  it('supports live cross-script folding with options.script', () => {
    const raw = ref('')
    const script = ref<PlateInputScript>('arabic')
    const { onInput } = usePlateInput(raw, () => ({ country: 'SA', script: script.value }))

    const inputAr = makeInput('a b j ١٢٣٤', 5)
    onInput({ target: inputAr } as unknown as Event)
    expect(inputAr.value).toBe('ا ب ح 1234')
    expect(inputAr.selectionStart).toBe(5)

    // Unknown Latin letter is uppercased (not deleted) so inline error reporting works
    const inputInvalid = makeInput('c 1234', 1)
    onInput({ target: inputInvalid } as unknown as Event)
    expect(inputInvalid.value).toBe('C 1234')
    expect(inputInvalid.selectionStart).toBe(1)

    script.value = 'latin'
    const inputLa = makeInput('ا ب ح ١٢٣٤', 3)
    onInput({ target: inputLa } as unknown as Event)
    expect(inputLa.value).toBe('A B J 1234')
    expect(inputLa.selectionStart).toBe(3)
  })

  it('does not rewrite the input while IME composition is active', () => {
    const raw = ref('')
    const { onInput } = usePlateInput(raw)
    const input = makeInput('أ ب ١٢', 4)

    onInput({ target: input, isComposing: true } as unknown as Event)
    expect(input.value).toBe('أ ب ١٢')
    expect(raw.value).toBe('أ ب ١٢')
  })
})
