import type {} from '@vitest/browser/providers/playwright'
import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useOtpInput } from '../../src'
import { attachHost, removeHosts } from './hosts'

const LRM = '\u200E'
const RLM = '\u200F'

describe('useOtpInput inside a dir="rtl" form in real Chromium', () => {
  afterEach(removeHosts)

  it('lays split boxes out left to right, handles typing, Backspace, Arrow keys, and pasting an Arabic SMS', async () => {
    const code = ref('')
    const onComplete = vi.fn()
    const onSubmit = vi.fn()
    let state!: ReturnType<typeof useOtpInput>

    const wrapper = mount(defineComponent({
      setup() {
        state = useOtpInput(code, {
          length: 6,
          locale: 'ar-SA',
          autoSubmit: true,
          onComplete,
        })
        return () => h('form', {
          dir: 'rtl',
          lang: 'ar',
          onSubmit(e: Event) {
            e.preventDefault()
            onSubmit(code.value)
          },
        }, [
          h('div', {
            ...state.containerProps,
            style: { display: 'flex', gap: '8px' },
          }, state.boxes.value.map((box, i) => h('input', {
            key: i,
            ...box,
            style: { width: '36px', textAlign: 'center' },
          }))),
        ])
      },
    }), { attachTo: attachHost(document.createElement('div')) })

    try {
      const inputs = wrapper.findAll('input').map(w => w.element as HTMLInputElement)
      expect(inputs).toHaveLength(6)

      // Visual order of split boxes is strictly left to right even inside a dir="rtl" form
      const lefts = inputs.map(el => el.getBoundingClientRect().left)
      for (let i = 1; i < lefts.length; i++) {
        expect(lefts[i]).toBeGreaterThan(lefts[i - 1]!)
      }
      expect(inputs[0]!.getAttribute('autocomplete')).toBe('one-time-code')
      expect(inputs[0]!.getAttribute('aria-label')).toBe('الرقم 1 من 6')
      expect(inputs[5]!.getAttribute('aria-label')).toBe('الرقم 6 من 6')

      // Click box 0 and type mixed Arabic-Indic, Persian, and ASCII digits with a Backspace correction
      await userEvent.click(inputs[0]!, { timeout: 5_000 })
      await userEvent.keyboard('١٢{Backspace}٣۴5٦7')
      await nextTick()

      // '١', '٢', Backspace deletes '٢' and moves to box 1, '٣' -> box 1, '۴' -> box 2, '5' -> box 3, '٦' -> box 4, '7' -> box 5
      expect(code.value).toBe('134567')
      expect(inputs.map(el => el.value)).toEqual(['1', '3', '4', '5', '6', '7'])
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete).toHaveBeenCalledWith('134567')
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(onSubmit).toHaveBeenCalledWith('134567')

      // Arrow keys move in visual LTR order inside the dir="rtl" form
      await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
      expect(document.activeElement).toBe(inputs[3])
      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(inputs[4])

      // Clear, focus middle box (box 2), and paste a full Arabic SMS with dashes & bidi marks
      state.clear()
      await nextTick()
      await userEvent.click(inputs[2]!, { timeout: 5_000 })

      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
      Object.defineProperty(pasteEvent, 'clipboardData', {
        value: {
          getData: (type: string) =>
            type === 'text/plain'
              ? `رمز التحقق من البنك هو ${LRM}٤٨٢${RLM}-${LRM}٩١٠${RLM} صالح لمدة 5 دقائق`
              : '',
        },
      })
      inputs[2]!.dispatchEvent(pasteEvent)
      await nextTick()

      expect(code.value).toBe('482910')
      expect(inputs.map(el => el.value)).toEqual(['4', '8', '2', '9', '1', '0'])
      expect(document.activeElement).toBe(inputs[5])
      expect(onComplete).toHaveBeenCalledTimes(2)
      expect(onComplete).toHaveBeenLastCalledWith('482910')
      expect(onSubmit).toHaveBeenCalledTimes(2)
      expect(onSubmit).toHaveBeenLastCalledWith('482910')
    }
    finally {
      wrapper.unmount()
    }
  })
})
