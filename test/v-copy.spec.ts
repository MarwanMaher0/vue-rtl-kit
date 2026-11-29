// Runs in the happy-dom environment (see environmentMatchGlobs in vitest.config.ts).
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, withDirectives } from 'vue'
import { createRtl, vCopy } from '../src'
import { copyPlainText } from '../src/clipboard'

vi.mock('../src/clipboard')
const copy = vi.mocked(copyPlainText)
const global = { directives: { copy: vCopy } }
const status = () => document.querySelector('[aria-live="polite"]')

enableAutoUnmount(afterEach)
beforeEach(() => { copy.mockReset().mockResolvedValue(true) })
afterEach(() => { vi.useRealTimers() })

describe('v-copy', () => {
  it('registers by default, respects registerGlobals, and preserves an existing directive', () => {
    const app = createApp({})
    app.use(createRtl({ registerGlobals: false, syncDocument: false }))
    expect(app.directive('copy')).toBeUndefined()
    const existing = {}
    const custom = createApp({}).directive('copy', existing)
    custom.use(createRtl({ syncDocument: false }))
    expect(custom.directive('copy')).toBe(existing)
    const fresh = createApp({}).use(createRtl({ syncDocument: false }))
    expect(fresh.directive('copy')).toBe(vCopy)
  })

  it('reads current textContent at activation without including earlier feedback', async () => {
    const wrapper = mount({ template: '<button v-copy>Copy <b>هذا</b></button>' }, { global })
    expect(status()?.textContent).toBe('')
    await wrapper.trigger('click')
    expect(copy).toHaveBeenLastCalledWith('Copy هذا', 'strip')
    expect(status()?.textContent).toBe('Copied')
    wrapper.get('b').element.textContent = 'new text'
    await wrapper.trigger('click')
    expect(copy).toHaveBeenLastCalledWith('Copy new text', 'strip')
  })

  it('uses the latest binding and modifiers, honoring an explicitly empty value', async () => {
    const value = ref('original')
    const mode = ref('strip')
    const wrapper = mount({
      setup: () => () => withDirectives(h('button', 'fallback'), [[vCopy, value.value, undefined, { [mode.value]: true }]]),
    })
    for (const [text, modifier] of [['original', 'strip'], ['', 'keep'], ['آخر', 'isolate']] as const) {
      value.value = text
      mode.value = modifier
      await nextTick()
      await wrapper.trigger('click')
      expect(copy).toHaveBeenLastCalledWith(text, modifier)
    }
    expect(copy).toHaveBeenCalledTimes(3)
  })

  it('bubbles a success event, announces custom feedback, and restarts the two-second indicator', async () => {
    vi.useFakeTimers()
    const wrapper = mount({ template: '<div><button v-copy data-copy-success="تم النسخ">Copy</button></div>' }, { global })
    const success = vi.fn()
    wrapper.element.addEventListener('copy-success', success)
    const button = wrapper.get('button')
    await button.trigger('click')
    expect(success).toHaveBeenCalledTimes(1)
    expect(success.mock.calls[0]![0]).toBeInstanceOf(CustomEvent)
    expect(status()?.textContent).toBe('تم النسخ')
    expect(button.attributes('data-copied')).toBe('true')
    vi.advanceTimersByTime(1000)
    await button.trigger('click')
    vi.advanceTimersByTime(1999)
    expect(button.attributes('data-copied')).toBe('true')
    vi.advanceTimersByTime(1)
    expect(button.attributes('data-copied')).toBeUndefined()
  })

  it('reports failed writes without leaving a success indicator', async () => {
    const wrapper = mount({ template: '<div><button v-copy>Copy</button></div>' }, { global })
    const button = wrapper.get('button')
    const onError = vi.fn()
    wrapper.element.addEventListener('copy-error', onError)
    await button.trigger('click')
    copy.mockResolvedValueOnce(false)
    await button.trigger('click')
    expect(button.attributes('data-copied')).toBeUndefined()
    expect(status()?.textContent).toBe('Copy failed')
    const denied = new Error('Denied')
    copy.mockRejectedValueOnce(denied)
    button.element.dataset.copyError = 'تعذّر النسخ'
    await button.trigger('click')
    expect(status()?.textContent).toBe('تعذّر النسخ')
    expect(onError).toHaveBeenCalledTimes(2)
    expect(onError.mock.calls[1]![0]).toBeInstanceOf(CustomEvent)
  })

  it('makes a custom host focusable and activates it once on Enter or Space', async () => {
    const wrapper = mount({ template: '<span v-copy>Copy</span>' }, { global })
    expect(wrapper.attributes('role')).toBe('button')
    expect(wrapper.attributes('tabindex')).toBe('0')
    for (const key of ['Enter', ' ']) {
      const event = new KeyboardEvent('keydown', { key, cancelable: true })
      wrapper.element.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    }
    await wrapper.trigger('keydown', { key: 'x' })
    await wrapper.trigger('keydown', { key: 'Enter', repeat: true })
    expect(copy).toHaveBeenCalledTimes(2)
  })

  it('preserves native button activation and author-supplied semantics', async () => {
    const wrapper = mount({ template: '<div><button v-copy>Copy</button><span v-copy role="link" tabindex="-1">x</span></div>' }, { global })
    const button = wrapper.get('button')
    expect(button.attributes('role')).toBeUndefined()
    expect(button.attributes('tabindex')).toBeUndefined()
    await button.trigger('keydown', { key: 'Enter' })
    expect(copy).not.toHaveBeenCalled() // The native button will produce its own click.
    const span = wrapper.get('span').element
    expect(span.getAttribute('role')).toBe('link')
    expect(span.tabIndex).toBe(-1)
    wrapper.unmount()
    expect(span.getAttribute('role')).toBe('link')
    expect(span.tabIndex).toBe(-1)
  })

  it('tears down listeners, timers and live feedback, ignoring writes settled after unmount', async () => {
    vi.useFakeTimers()
    const wrapper = mount({ template: '<span v-copy>Copy</span>' }, { global })
    const el = wrapper.element as HTMLElement
    await wrapper.trigger('click')
    expect(el.dataset.copied).toBe('true')
    let finish!: (ok: boolean) => void
    copy.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    el.click()
    const success = vi.fn()
    el.addEventListener('copy-success', success)
    wrapper.unmount()
    finish(true)
    await Promise.resolve()
    el.click()
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(copy).toHaveBeenCalledTimes(2)
    expect(success).not.toHaveBeenCalled()
    expect([el.dataset.copied, el.getAttribute('role'), el.getAttribute('tabindex')]).toEqual([undefined, null, null])
    expect(status()).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })
})
