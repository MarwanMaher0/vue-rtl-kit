import { afterEach, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useKashidaJustify } from '../../src/composables/useKashidaJustify'
import { attachHost, removeHosts } from './hosts'

const title = 'شمس شمس شمس شمس'

function heading(text: string) {
  const el = attachHost(document.createElement('h2'))
  el.dir = 'rtl'
  el.style.cssText = 'box-sizing: content-box; width: 650px; padding: 0 36px; border: 4px solid; font: bold 28px sans-serif; white-space: pre'
  el.textContent = text
  return el
}

// Measure the actual laid-out glyphs, independently of the canvas measurer.
function renderedWidth(el: HTMLElement) {
  const range = document.createRange()
  range.selectNodeContents(el)
  return range.getBoundingClientRect().width
}

afterEach(removeHosts)

it('widens the heading without using its padding or exceeding the requested pixel cap', async () => {
  const el = heading(title)
  const source = ref(title)
  const original = renderedWidth(el)
  // Derive the two budgets from the installed font, not a fixed tatweel width.
  const sample = heading(title.replace('ش', 'شـ'))
  const narrow = Math.ceil(renderedWidth(sample)) + 1
  sample.textContent = title.replace(/ش/g, 'شـ')
  const cap = Math.ceil(renderedWidth(sample)) + 1
  const scope = effectScope()
  scope.run(() => { useKashidaJustify(el, source, { targetUnits: cap }) })
  try {
    // Nothing binds the returned ref: the composable writes the heading itself.
    await nextTick()
    const wide = renderedWidth(el)
    expect(wide).toBeGreaterThan(original)
    expect(wide).toBeLessThanOrEqual(cap)
    expect(el.textContent?.replace(/ـ/g, '')).toBe(title)

    // Still room for some stretch, but less than the explicit cap. Counting
    // border or padding as usable space would leave the longer line in place.
    el.style.width = `${narrow}px`
    await vi.waitFor(() => {
      const width = renderedWidth(el)
      expect(width).toBeGreaterThan(original)
      expect(width).toBeLessThanOrEqual(narrow)
      expect(width).toBeLessThan(wide)
    })

    source.value = 'بيت'
    await nextTick()
    expect(el.textContent).toContain('ـ')
    expect(el.textContent?.replace(/ـ/g, '')).toBe('بيت')
    expect(source.value).toBe('بيت')
  }
  finally { scope.stop() }
})

it('moves observation to the replacement heading and disconnects on disposal', async () => {
  const first = heading(title)
  const second = heading(title)
  second.style.width = '1px'
  const el = ref<HTMLElement | null>(null)
  const scope = effectScope()
  const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect')
  try {
    const line = scope.run(() => useKashidaJustify(el, title))!
    expect(line.value).toBe(title)
    el.value = first
    await nextTick()
    expect(line.value).toContain('ـ')
    el.value = second
    await nextTick()
    expect(disconnect).toHaveBeenCalledTimes(1)
    expect(line.value).toBe(title)
    second.style.width = '650px'
    await vi.waitFor(() => expect(line.value).toContain('ـ'))
    scope.stop()
    expect(disconnect).toHaveBeenCalledTimes(2)
  }
  finally {
    scope.stop()
    disconnect.mockRestore()
  }
})
