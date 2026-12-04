// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createSSRApp, h, isReadonly, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { useKashidaJustify } from '../src/composables/useKashidaJustify'

it('renders the source verbatim on the server without resolving an element', async () => {
  expect(typeof document).toBe('undefined')
  const el = vi.fn(() => { throw new Error('unexpected DOM lookup') })
  const source = ref('شمـس')
  const app = createSSRApp({
    setup() {
      const line = useKashidaJustify(el, source, { targetUnits: 200 })
      expect(isReadonly(line)).toBe(true)
      return () => h('h2', line.value)
    },
  })
  expect(await renderToString(app)).toBe('<h2>شمـس</h2>')
  expect(el).not.toHaveBeenCalled()
})
