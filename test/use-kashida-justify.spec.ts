import { expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useKashidaJustify } from '../src/composables/useKashidaJustify'

it('uses the computed font and renders the source when canvas measurement is unavailable', async () => {
  const el = document.createElement('h2')
  el.style.cssText = 'font: bold 20px serif; direction: rtl; padding: 4px'
  Object.defineProperty(el, 'clientWidth', { value: 50 })
  const ctx = { font: '', direction: '', measureText: (text: string) => ({ width: text.length * 10 }) }
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValueOnce(null)
    .mockImplementationOnce(() => { throw Error('canvas disabled') })
    .mockReturnValue(ctx as CanvasRenderingContext2D)
  const scope = effectScope()
  const source = ref('بـسم')
  try {
    const line = scope.run(() => useKashidaJustify(el, source))!
    await nextTick()
    expect(el.textContent).toBe('بـسم')
    source.value = 'كـتب'
    await nextTick()
    expect(el.textContent).toBe('كـتب')
    source.value = 'بسم'
    await nextTick()
    expect(ctx.font).toMatch(/20px.*serif/)
    expect(ctx.direction).toBe('rtl')
    // 50px clientWidth - 8px padding leaves room for one 10px tatweel.
    expect(line.value).toBe('بسـم')
    expect(el.textContent).toBe('بسـم')
  }
  finally {
    scope.stop()
    getContext.mockRestore()
  }
})
