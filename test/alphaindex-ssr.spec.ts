// @vitest-environment node
import { expect, it, vi } from 'vitest'

it('imports and computes the alphabet index on the server without resolving an element', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { getInitial, useAlphabetIndex } = await import('../src')
  const sectionElement = vi.fn(() => { throw new Error('unexpected DOM lookup') })
  const { sections, letters, scrollTo } = useAlphabetIndex(['أحمد'], { sectionElement })

  expect(getInitial('أحمد')).toBe('ا')
  expect(sections.value).toEqual([{ letter: 'ا', items: ['أحمد'] }])
  expect(letters.value[0]).toEqual({ letter: 'ا', enabled: true })
  expect(() => scrollTo('ا')).not.toThrow()
  expect(sectionElement).not.toHaveBeenCalled()
})
