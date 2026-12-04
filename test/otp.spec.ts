import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createRtl, RtlProvider } from '../src'
import * as entry from '../src/index'
import { extractCode, normalizeCodeInput, OTP_BOX_DIRECTION } from '../src/otp'
import { useOtpInput } from '../src/composables/useOtpInput'

const ALM = '\u061C'
const LRM = '\u200E'
const RLM = '\u200F'
const LRI = '\u2066'
const RLI = '\u2067'
const FSI = '\u2068'
const PDI = '\u2069'
const NBSP = '\u00A0'
const THINSP = '\u2009'
const NNBSP = '\u202F'

describe('OTP_BOX_DIRECTION', () => {
  it('documents that split OTP boxes are always laid out left to right', () => {
    expect(OTP_BOX_DIRECTION).toBe('ltr')
  })
})

describe('extractCode', () => {
  describe('Arabic and English SMS samples', () => {
    it('extracts 6-digit codes from real Arabic SMS messages', () => {
      expect(extractCode('رمز التحقق الخاص بك هو ٤٨٢٩١٠. لا تشاركه مع أحد.', { length: 6 })).toBe('482910')
      expect(extractCode('كود التفعيل: ٤٨٢-٩١٠ صالح لمدة 5 دقائق', { length: 6 })).toBe('482910')
      expect(extractCode('رمز الدخول 123 456 صالح لمدة 10 دقائق من بنك الراجحي', { length: 6 })).toBe('123456')
      expect(extractCode('رقم الطلب 98765432، رمز التحقق ٤٨٢٩١٠ لإتمام العملية', { length: 6 })).toBe('482910')
      expect(extractCode('للدعم اتصل على 050 123 4567. رمز التأكيد هو ٧٣٩١٠٤', { length: 6 })).toBe('739104')
      expect(extractCode('حسابك ينتهي بـ 1234. رمز التحقق: ٦٥٤٣٢١', { length: 6 })).toBe('654321')
      expect(extractCode('كود التحقق من أبشر: ٠٩٨٧٦٥\nلا تشارك الرمز مع أي شخص', { length: 6 })).toBe('098765')
    })

    it('extracts a leading full-length code followed after a space by minutes, dates, amounts, or phone numbers', () => {
      // English SMS: code immediately followed by expiry minutes, dates, amounts, and phone numbers
      expect(extractCode('Your code 482910 5 minutes', { length: 6 })).toBe('482910')
      expect(extractCode('Your code 482910 12 minutes', { length: 6 })).toBe('482910')
      expect(extractCode('Your code 482-910 5 minutes', { length: 6 })).toBe('482910')
      expect(extractCode('Your code 482910 2026-04-12', { length: 6 })).toBe('482910')
      expect(extractCode('Your code 482910 12/04/2026', { length: 6 })).toBe('482910')
      expect(extractCode('Your code 482910 150 SAR', { length: 6 })).toBe('482910')
      expect(extractCode('Your code 482910 150.50 SAR', { length: 6 })).toBe('482910')
      expect(extractCode('Your code 482910 050 123 4567', { length: 6 })).toBe('482910')

      // Arabic SMS: code immediately followed by expiry minutes, dates, amounts, and phone numbers
      expect(extractCode('رمز التحقق ٤٨٢٩١٠ ٥ دقائق', { length: 6 })).toBe('482910')
      expect(extractCode('رمز التحقق ٤٨٢٩١٠ ١٢ دقيقة', { length: 6 })).toBe('482910')
      expect(extractCode('كود التفعيل ٤٨٢-٩١٠ ٥ دقائق', { length: 6 })).toBe('482910')
      expect(extractCode('رمز التحقق ٤٨٢٩١٠ ٢٠٢٦-٠٤-١٢', { length: 6 })).toBe('482910')
      expect(extractCode('رمز التحقق ٤٨٢٩١٠ ١٥٠ ريال', { length: 6 })).toBe('482910')
      expect(extractCode('رمز التحقق ٤٨٢٩١٠ ٠٥٠ ١٢٣ ٤٥٦٧', { length: 6 })).toBe('482910')
    })

    it('extracts codes from English SMS messages and defaults length to 6', () => {
      expect(extractCode('Your verification code is 482910. It expires in 10 minutes.')).toBe('482910')
      expect(extractCode('G-482910 is your Google verification code.', { length: 6 })).toBe('482910')
      expect(extractCode('Use 123-456 to sign in. Valid for 5 minutes.', { length: 6 })).toBe('123456')
      expect(extractCode('Order #98765432: enter PIN 4829 to confirm delivery.', { length: 4 })).toBe('4829')
      expect(extractCode('2026-04-12 — your 6-digit code is 901 234.', { length: 6 })).toBe('901234')
    })
  })

  describe('all Unicode decimal digit systems', () => {
    it('converts Western, Arabic-Indic, Persian, Fullwidth, Devanagari, Bengali, Thai, NKo, and Mathematical Bold digits', () => {
      expect(extractCode('Code: 012345', { length: 6 })).toBe('012345')
      expect(extractCode('الرمز: ٠١٢٣٤٥', { length: 6 })).toBe('012345')
      expect(extractCode('کد تایید: ۰۱۲۳۴۵', { length: 6 })).toBe('012345')
      expect(extractCode('認証コード：６７８９０１', { length: 6 })).toBe('678901')
      expect(extractCode('ओटीपी: १२३४५६', { length: 6 })).toBe('123456')
      expect(extractCode('কোড: ০১২৩৪৫', { length: 6 })).toBe('012345')
      expect(extractCode('รหัส: ๔๘๒๙๑๐', { length: 6 })).toBe('482910')
      expect(extractCode('߀߁߂߃', { length: 4 })).toBe('0123')
      // Mathematical Bold Digits (surrogate pairs U+1D7CE–U+1D7D7)
      expect(extractCode('Code: \uD835\uDFCE\uD835\uDFCF\uD835\uDFD0\uD835\uDFD1\uD835\uDFD2\uD835\uDFD3', { length: 6 })).toBe('012345')
      // Mixed digit systems in one code
      expect(extractCode('رمز 1٢۳४৫6', { length: 6 })).toBe('123456')
    })
  })

  describe('separators and bidi marks', () => {
    it('allows spaces, NBSP, thin/narrow spaces, tabs, and dashes between digits', () => {
      expect(extractCode('482 910', { length: 6 })).toBe('482910')
      expect(extractCode('4 8 2 9 1 0', { length: 6 })).toBe('482910')
      expect(extractCode(`٤٨${NBSP}٢٩${NNBSP}١٠`, { length: 6 })).toBe('482910')
      expect(extractCode(`482${THINSP}910`, { length: 6 })).toBe('482910')
      expect(extractCode('482\t910', { length: 6 })).toBe('482910')
      expect(extractCode('482-910', { length: 6 })).toBe('482910')
      expect(extractCode('482 - 910', { length: 6 })).toBe('482910')
      expect(extractCode('٤٨٢\u2013٩١٠', { length: 6 })).toBe('482910')
      expect(extractCode('٤٨٢\u2014٩١٠', { length: 6 })).toBe('482910')
      expect(extractCode('٤٨٢\u2011٩١٠', { length: 6 })).toBe('482910')
      expect(extractCode('٤٨٢\u2212٩١٠', { length: 6 })).toBe('482910')
    })

    it('allows Unicode bidi marks and isolates between or around digits', () => {
      expect(extractCode(`رمز التفعيل ${LRM}٤٨٢${RLM}-${LRM}٩١٠${RLM}`, { length: 6 })).toBe('482910')
      expect(extractCode(`الرمز: ${LRI}482 910${PDI}`, { length: 6 })).toBe('482910')
      expect(extractCode(`${ALM}٤${LRM}٨${RLM}٢${FSI}٩${PDI}${RLI}١${PDI}٠`, { length: 6 })).toBe('482910')
    })

    it('does not join digits across line breaks and returns the first matching run', () => {
      expect(extractCode('123\n456', { length: 6 })).toBeNull()
      expect(extractCode('123456\n789012', { length: 6 })).toBe('123456')
      expect(extractCode('الأول 111222 والثاني 333444', { length: 6 })).toBe('111222')
    })
  })

  describe('wrong-length runs and null / resilience', () => {
    it('returns null when runs have fewer or more than length digits', () => {
      expect(extractCode('12345', { length: 6 })).toBeNull()
      expect(extractCode('1234567', { length: 6 })).toBeNull()
      expect(extractCode('123-456-789', { length: 6 })).toBeNull()
      expect(extractCode('482910-5', { length: 6 })).toBeNull()
      expect(extractCode('050 123 4567', { length: 6 })).toBeNull()
      expect(extractCode('050 123 4567', { length: 4 })).toBeNull()
      expect(extractCode('4111 1111 1111 1111', { length: 4 })).toBeNull()
      expect(extractCode('482910 123456', { length: 6 })).toBeNull()
      expect(extractCode('لا توجد أرقام هنا', { length: 6 })).toBeNull()
      expect(extractCode('', { length: 6 })).toBeNull()
    })

    it('returns null without throwing on invalid input or invalid length', () => {
      expect(extractCode(null as unknown as string, { length: 6 })).toBeNull()
      expect(extractCode(undefined as unknown as string, { length: 6 })).toBeNull()
      expect(extractCode(123456 as unknown as string, { length: 6 })).toBeNull()
      expect(extractCode('123456', { length: 0 })).toBeNull()
      expect(extractCode('123456', { length: -4 })).toBeNull()
      expect(extractCode('123456', { length: Number.NaN })).toBeNull()
      expect(extractCode('123456', { length: 3.5 })).toBeNull()
      expect(extractCode('123456', null as never)).toBe('123456')
    })
  })
})

describe('normalizeCodeInput', () => {
  it('keeps only digits by default, converts every digit system to ASCII, and cuts to length', () => {
    expect(normalizeCodeInput('٤٨٢-٩١٠')).toBe('482910')
    expect(normalizeCodeInput('٤٨٢-٩١٠', { length: 4 })).toBe('4829')
    expect(normalizeCodeInput('۰۱۲۳۴۵۶۷۸۹', { length: 6 })).toBe('012345')
    expect(normalizeCodeInput('１２３４５６', { length: 6 })).toBe('123456')
    expect(normalizeCodeInput('१२३४५६', { length: 6 })).toBe('123456')
    expect(normalizeCodeInput('০১২৩৪৫', { length: 6 })).toBe('012345')
    expect(normalizeCodeInput(`${LRM}٤٨${RLM}٢-٩١٠`, { length: 6 })).toBe('482910')
    expect(normalizeCodeInput('ab-١٢cd٣٤')).toBe('1234')
    expect(normalizeCodeInput('ab-١٢cd٣٤', { allowLetters: false, length: 3 })).toBe('123')
  })

  it('keeps ASCII Latin letters with case preserved when allowLetters is true', () => {
    expect(normalizeCodeInput('ab-١٢CD٣٤', { allowLetters: true })).toBe('ab12CD34')
    expect(normalizeCodeInput('ab-١٢CD٣٤', { allowLetters: true, length: 6 })).toBe('ab12CD')
    expect(normalizeCodeInput('رمز AB-١٢٣٤!', { allowLetters: true, length: 6 })).toBe('AB1234')
  })

  it('never throws on empty, non-string, or edge-case length options', () => {
    expect(normalizeCodeInput('')).toBe('')
    expect(normalizeCodeInput(null as unknown as string)).toBe('')
    expect(normalizeCodeInput(undefined as unknown as string)).toBe('')
    expect(normalizeCodeInput('123456', { length: 0 })).toBe('')
    expect(normalizeCodeInput('123456', { length: -2 })).toBe('')
    expect(normalizeCodeInput('123456', { length: Number.NaN })).toBe('123456')
    expect(normalizeCodeInput('123456', null as never)).toBe('123456')
  })
})

describe('useOtpInput', () => {
  function mountOtp(
    initial = '',
    options: Parameters<typeof useOtpInput>[1] = {},
    opts?: { dir?: 'rtl' | 'ltr', plugin?: ReturnType<typeof createRtl>, form?: boolean, onSubmit?: () => void },
  ) {
    const model = ref(initial)
    let state!: ReturnType<typeof useOtpInput>
    const Comp = defineComponent({
      setup() {
        state = useOtpInput(model, options)
        return () => {
          const group = h('div', state.containerProps, state.boxes.value.map((box, i) => h('input', { key: i, ...box })))
          if (opts?.form) {
            return h('form', {
              dir: opts.dir ?? 'rtl',
              onSubmit(e: Event) {
                e.preventDefault()
                opts.onSubmit?.()
              },
            }, [group])
          }
          return h('div', { dir: opts?.dir ?? 'rtl' }, [group])
        }
      },
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const wrapper = mount(Comp, {
      attachTo: host,
      ...(opts?.plugin ? { global: { plugins: [opts.plugin] } } : {}),
    })
    const inputs = wrapper.findAll('input').map(w => w.element as HTMLInputElement)
    const cleanup = () => {
      wrapper.unmount()
      host.remove()
    }
    return { wrapper, inputs, model, state, cleanup }
  }

  function typeChar(input: HTMLInputElement, value: string) {
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }

  function pressKey(input: HTMLInputElement, key: string) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    input.dispatchEvent(event)
    return event
  }

  function pasteText(input: HTMLInputElement, text: string) {
    const event = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: (type: string) => (type === 'text/plain' ? text : '') },
    })
    input.dispatchEvent(event)
    return event
  }

  it('sets inputmode="numeric", autocomplete="one-time-code" on box 0 only, dir="ltr", and translated aria-labels', () => {
    const en = mountOtp('', { length: 4, locale: 'en' })
    expect(en.wrapper.get('[role="group"]').attributes('dir')).toBe('ltr')
    expect(en.inputs).toHaveLength(4)
    en.inputs.forEach((input, i) => {
      expect(input.getAttribute('type')).toBe('text')
      expect(input.getAttribute('inputmode')).toBe('numeric')
      expect(input.getAttribute('dir')).toBe('ltr')
      expect(input.getAttribute('aria-label')).toBe(`Digit ${i + 1} of 4`)
      expect(input.getAttribute('autocomplete')).toBe(i === 0 ? 'one-time-code' : null)
    })
    en.cleanup()

    const ar = mountOtp('', { length: 6, locale: 'ar-SA' })
    expect(ar.inputs[0]!.getAttribute('aria-label')).toBe('الرقم 1 من 6')
    expect(ar.inputs[5]!.getAttribute('aria-label')).toBe('الرقم 6 من 6')
    ar.cleanup()

    const fa = mountOtp('', { length: 4, locale: 'fa-IR' })
    expect(fa.inputs[1]!.getAttribute('aria-label')).toBe('رقم 2 از 4')
    fa.cleanup()

    const he = mountOtp('', { length: 4, locale: 'he' })
    expect(he.inputs[0]!.getAttribute('aria-label')).toBe('ספרה 1 מתוך 4')
    expect(he.inputs[3]!.getAttribute('aria-label')).toBe('ספרה 4 מתוך 4')
    he.cleanup()

    const iw = mountOtp('', { length: 4, locale: 'iw-IL' })
    expect(iw.inputs[1]!.getAttribute('aria-label')).toBe('ספרה 2 מתוך 4')
    iw.cleanup()

    const ur = mountOtp('', { length: 4, locale: 'ur' })
    expect(ur.inputs[0]!.getAttribute('aria-label')).toBe('ہندسہ 1 از 4')
    expect(ur.inputs[2]!.getAttribute('aria-label')).toBe('ہندسہ 3 از 4')
    ur.cleanup()

    // Unmapped / custom locales fall back to the English template
    const fr = mountOtp('', { length: 4, locale: 'fr-FR' })
    expect(fr.inputs[0]!.getAttribute('aria-label')).toBe('Digit 1 of 4')
    expect(fr.inputs[3]!.getAttribute('aria-label')).toBe('Digit 4 of 4')
    fr.cleanup()

    const custom = mountOtp('', { length: 4, locale: 'de', ariaLabel: (i, n) => `Ziffer ${i} von ${n}` })
    expect(custom.inputs[1]!.getAttribute('aria-label')).toBe('Ziffer 2 von 4')
    custom.cleanup()
  })

  it('inherits locale from createRtl() and RtlProvider for translated aria-labels', async () => {
    const rtl = createRtl({ syncDocument: false, locales: ['ar-EG', 'en'], defaultLocale: 'ar-EG' })
    const { inputs, cleanup } = mountOtp('', { length: 4 }, { plugin: rtl })
    expect(inputs[0]!.getAttribute('aria-label')).toBe('الرقم 1 من 4')

    rtl.setLocale('en')
    await nextTick()
    expect(inputs[0]!.getAttribute('aria-label')).toBe('Digit 1 of 4')
    cleanup()

    const scopedModel = ref('')
    let scopedState!: ReturnType<typeof useOtpInput>
    const Probe = defineComponent({
      setup() {
        scopedState = useOtpInput(scopedModel, { length: 4 })
        return () => h('div', scopedState.containerProps, scopedState.boxes.value.map((box, i) => h('input', { key: i, ...box })))
      },
    })
    const scoped = mount(
      defineComponent({ render: () => h(RtlProvider, { dir: 'rtl', locale: 'ar-SA' }, () => h(Probe)) }),
      { global: { plugins: [rtl] } },
    )
    expect(scoped.findAll('input')[2]!.attributes('aria-label')).toBe('الرقم 3 من 4')
    scoped.unmount()
    rtl.dispose()
  })

  it('forwards focus on typing Western, Arabic-Indic, and Persian digits and calls onComplete once', async () => {
    const onComplete = vi.fn()
    const { inputs, model, state, cleanup } = mountOtp('', { length: 6, onComplete })

    inputs[0]!.focus()
    const typed = ['٤', '8', '۲', '9', '١', '۰']
    for (let i = 0; i < typed.length; i++) {
      typeChar(inputs[i]!, typed[i]!)
      await nextTick()
      if (i < 5) {
        expect(document.activeElement).toBe(inputs[i + 1])
        expect(onComplete).not.toHaveBeenCalled()
      }
    }

    expect(model.value).toBe('482910')
    expect(state.values.value).toEqual(['4', '8', '2', '9', '1', '0'])
    expect(state.complete.value).toBe(true)
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith('482910')

    // Typing an invalid character into the last box keeps value and does not re-fire onComplete
    typeChar(inputs[5]!, '0x')
    await nextTick()
    expect(inputs[5]!.value).toBe('0')
    expect(model.value).toBe('482910')
    expect(onComplete).toHaveBeenCalledTimes(1)

    cleanup()
  })

  it('moves back on Backspace when box is empty and clears filled box without moving', async () => {
    const { inputs, model, cleanup } = mountOtp('', { length: 4 })

    inputs[0]!.focus()
    typeChar(inputs[0]!, '١')
    typeChar(inputs[1]!, '٢')
    await nextTick()
    // Focus is now on empty box 2
    expect(document.activeElement).toBe(inputs[2])
    expect(model.value).toBe('12')

    // Backspace on empty box 2 moves back to box 1 and clears it
    pressKey(inputs[2]!, 'Backspace')
    await nextTick()
    expect(document.activeElement).toBe(inputs[1])
    expect(inputs[1]!.value).toBe('')
    expect(model.value).toBe('1')

    // Backspace on now-empty box 1 moves back to box 0 and clears it
    pressKey(inputs[1]!, 'Backspace')
    await nextTick()
    expect(document.activeElement).toBe(inputs[0])
    expect(inputs[0]!.value).toBe('')
    expect(model.value).toBe('')

    // Backspace on filled box clears it while keeping focus on that box
    typeChar(inputs[0]!, '5')
    typeChar(inputs[1]!, '6')
    await nextTick()
    inputs[1]!.focus()
    pressKey(inputs[1]!, 'Backspace')
    await nextTick()
    expect(document.activeElement).toBe(inputs[1])
    expect(inputs[1]!.value).toBe('')
    expect(model.value).toBe('5')

    cleanup()
  })

  it('moves focus with Arrow keys in visual LTR order inside a dir="rtl" wrapper', async () => {
    const { inputs, cleanup } = mountOtp('1234', { length: 4 }, { dir: 'rtl' })

    inputs[0]!.focus()
    expect(document.activeElement).toBe(inputs[0])

    // ArrowRight moves visually right (0 -> 1 -> 2), never reversed in dir="rtl"
    pressKey(inputs[0]!, 'ArrowRight')
    expect(document.activeElement).toBe(inputs[1])
    pressKey(inputs[1]!, 'ArrowRight')
    expect(document.activeElement).toBe(inputs[2])

    // ArrowLeft moves visually left (2 -> 1 -> 0)
    pressKey(inputs[2]!, 'ArrowLeft')
    expect(document.activeElement).toBe(inputs[1])
    pressKey(inputs[1]!, 'ArrowLeft')
    expect(document.activeElement).toBe(inputs[0])

    // End / Home jump to last and first visual boxes
    pressKey(inputs[0]!, 'End')
    expect(document.activeElement).toBe(inputs[3])
    pressKey(inputs[3]!, 'Home')
    expect(document.activeElement).toBe(inputs[0])

    cleanup()
  })

  it('pastes an Arabic SMS into the middle box, fills all boxes via extractCode, and calls onComplete once', async () => {
    const onComplete = vi.fn()
    const { inputs, model, state, cleanup } = mountOtp('', { length: 6, onComplete }, { dir: 'rtl' })

    inputs[2]!.focus()
    const pasteEvent = pasteText(inputs[2]!, `رمز التحقق الخاص بك هو ${LRM}٤٨٢${RLM}-${LRM}٩١٠${RLM} صالح لمدة 5 دقائق`)
    await nextTick()

    expect(pasteEvent.defaultPrevented).toBe(true)
    expect(model.value).toBe('482910')
    expect(state.values.value).toEqual(['4', '8', '2', '9', '1', '0'])
    expect(inputs.map(i => i.value)).toEqual(['4', '8', '2', '9', '1', '0'])
    expect(document.activeElement).toBe(inputs[5])
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith('482910')

    // Re-pasting the identical code does not fire onComplete a second time
    pasteText(inputs[2]!, '482910')
    await nextTick()
    expect(onComplete).toHaveBeenCalledTimes(1)

    // Pasting text without an exact-length code leaves existing boxes untouched
    pasteText(inputs[1]!, 'اتصل على 050 123 4567 للدعم')
    await nextTick()
    expect(model.value).toBe('482910')
    expect(onComplete).toHaveBeenCalledTimes(1)

    cleanup()
  })

  it('ignores pasting a partial numeric code into a middle box and fills from that box when allowLetters is true', async () => {
    const onComplete = vi.fn()
    const numeric = mountOtp('12', { length: 6, onComplete }, { dir: 'rtl' })

    // Pasting a partial 2-digit code into box 3 of 6 (index 2) is ignored in numeric mode
    numeric.inputs[2]!.focus()
    const event = pasteText(numeric.inputs[2]!, '٤٨')
    await nextTick()
    expect(event.defaultPrevented).toBe(true)
    expect(numeric.model.value).toBe('12')
    expect(numeric.state.values.value).toEqual(['1', '2', '', '', '', ''])
    expect(onComplete).not.toHaveBeenCalled()
    numeric.cleanup()

    // In alphanumeric mode (allowLetters: true), a partial paste fills starting at the focused box
    const alpha = mountOtp('AB', { length: 6, allowLetters: true, onComplete }, { dir: 'rtl' })
    alpha.inputs[2]!.focus()
    pasteText(alpha.inputs[2]!, 'cd')
    await nextTick()
    expect(alpha.model.value).toBe('ABcd')
    expect(alpha.state.values.value).toEqual(['A', 'B', 'c', 'd', '', ''])
    expect(document.activeElement).toBe(alpha.inputs[4])
    expect(onComplete).not.toHaveBeenCalled()
    alpha.cleanup()
  })

  it('submits the enclosing form once when autoSubmit is true', async () => {
    const onComplete = vi.fn()
    const onSubmit = vi.fn()
    const { inputs, model, cleanup } = mountOtp(
      '',
      { length: 4, autoSubmit: true, onComplete },
      { dir: 'rtl', form: true, onSubmit },
    )

    pasteText(inputs[1]!, 'كود التأكيد ٧٣٩١')
    await nextTick()

    expect(model.value).toBe('7391')
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledWith('7391')
    expect(onSubmit).toHaveBeenCalledTimes(1)
    cleanup()
  })

  it('supports allowLetters, clear(), focus(), and programmatic model sync', async () => {
    const onComplete = vi.fn()
    const { inputs, model, state, cleanup } = mountOtp('a1', { length: 4, allowLetters: true, onComplete })

    expect(inputs[0]!.getAttribute('inputmode')).toBe('text')
    expect(inputs.map(i => i.value)).toEqual(['a', '1', '', ''])

    typeChar(inputs[2]!, 'B')
    typeChar(inputs[3]!, '٢')
    await nextTick()
    expect(model.value).toBe('a1B2')
    expect(onComplete).toHaveBeenCalledTimes(1)

    state.clear(true)
    await nextTick()
    expect(model.value).toBe('')
    expect(inputs.map(i => i.value)).toEqual(['', '', '', ''])
    expect(document.activeElement).toBe(inputs[0])

    model.value = 'Z٩x٠'
    await nextTick()
    expect(inputs.map(i => i.value)).toEqual(['Z', '9', 'x', '0'])
    expect(state.complete.value).toBe(true)

    cleanup()
  })

  it('exports all OTP helpers and composable from the package entry', () => {
    expect(entry.extractCode).toBe(extractCode)
    expect(entry.normalizeCodeInput).toBe(normalizeCodeInput)
    expect(entry.OTP_BOX_DIRECTION).toBe(OTP_BOX_DIRECTION)
    expect(entry.useOtpInput).toBe(useOtpInput)
  })
})
