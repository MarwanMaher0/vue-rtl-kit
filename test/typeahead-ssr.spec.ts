// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createTypeahead, useTypeahead } from '../src'
import type { TypeaheadController, TypeaheadOptions } from '../src'

describe('typeahead on the server', () => {
  it('imports without a DOM and returns no-op controllers', () => {
    expect(typeof document).toBe('undefined')
    expect(typeof window).toBe('undefined')

    const options: TypeaheadOptions = { timeout: 100 }
    const controller: TypeaheadController = createTypeahead(null, options)
    expect(() => {
      controller.refresh()
      controller.reset()
      controller.destroy()
    }).not.toThrow()

    const composable = useTypeahead(null)
    expect(() => {
      composable.refresh()
      composable.reset()
      composable.destroy()
    }).not.toThrow()
  })
})
