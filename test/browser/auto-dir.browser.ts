import type {} from '@vitest/browser/providers/playwright'
import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h, withDirectives } from 'vue'
import type { Direction } from '../../src'
import { vAutoDir } from '../../src'
import { attachHost, removeHosts } from './hosts'

type Field = HTMLInputElement | HTMLTextAreaElement

const width = 320
const height = 42

function expectCaret(field: Field, offset: number): void {
  expect([field.selectionStart, field.selectionEnd]).toEqual([offset, offset])
}

async function expectCaretSide(field: Field, dir: Direction): Promise<void> {
  // Probe both ends of the short text run by clicking in the expected half
  // of the wide field. Chromium's hit-testing, not CSS, tells us where the
  // logical start and end (the caret after typing) land visually.
  const clickFromStart = (x: number) => userEvent.click(field, {
    position: { x: dir === 'rtl' ? width - x : x, y: height / 2 },
    timeout: 5_000,
  })
  await clickFromStart(8) // padding before the first character
  expectCaret(field, 0)
  await clickFromStart(100) // past the last character, still on the same side
  expectCaret(field, field.value.length)
}

describe.each(['ltr', 'rtl'] as const)('v-auto-dir.align on a %s page in real Chromium', (pageDir) => {
  let previousDir: string | null

  beforeEach(() => {
    previousDir = document.documentElement.getAttribute('dir')
    document.documentElement.dir = pageDir
  })

  afterEach(() => {
    removeHosts()
    if (previousDir === null) document.documentElement.removeAttribute('dir')
    else document.documentElement.dir = previousDir
  })

  it.each(['input', 'textarea'] as const)('moves the %s caret from the right half to the left after replacing Arabic with English', async (tag) => {
    const wrapper = mount(defineComponent({
      setup: () => () => withDirectives(h(tag, {
        // An explicit alignment makes this test fail if .align is ignored.
        style: {
          boxSizing: 'border-box',
          width: `${width}px`,
          height: `${height}px`,
          padding: '8px 16px',
          border: '1px solid',
          resize: 'none',
          font: '20px/24px sans-serif',
          textAlign: 'center',
        },
      }), [[vAutoDir, undefined, undefined, { align: true }]]),
    }), { attachTo: attachHost(document.createElement('div')) })

    try {
      const field = wrapper.get(tag).element
      expect(getComputedStyle(field).direction).toBe(pageDir)
      await userEvent.click(field, { timeout: 5_000 })

      const arabic = 'مرحبا'
      await userEvent.keyboard(arabic)
      expect(field.value).toBe(arabic)
      expect(getComputedStyle(field).direction).toBe('rtl')
      expectCaret(field, arabic.length)
      await expectCaretSide(field, 'rtl')

      field.select()
      const english = 'Hello'
      await userEvent.keyboard(english)
      expect(field.value).toBe(english)
      expect(getComputedStyle(field).direction).toBe('ltr')
      expectCaret(field, english.length)
      await expectCaretSide(field, 'ltr')

      expect(getComputedStyle(document.documentElement).direction).toBe(pageDir)
    }
    finally {
      wrapper.unmount()
    }
  })
})
