// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { justifyLine, kashidaPoints, stretchWord } from '../src/kashida'

const measure = (text: string) => text.length * 2

describe('kashidaPoints', () => {
  it.each([...'اآأإٱدذرزوةؤء'])('never inserts after %s', (letter) => {
    expect(kashidaPoints(`${letter}ب`)).toEqual([])
  })

  it('allows a right-joining letter as the second letter but not a standalone hamza', () => {
    expect(kashidaPoints('بت')).toEqual([1])
    expect(kashidaPoints('با')).toEqual([1])
    expect(kashidaPoints('بسمة')).toEqual([2, 1, 3])
    expect(kashidaPoints('بء')).toEqual([])
  })

  it.each([...'اآأإٱ'])('preserves lam-alef with %s, even after removing tatweels', (alef) => {
    expect(kashidaPoints(`بلـ${alef}`)).toEqual([1])
  })

  it.each(['بَت', 'بِّت', 'بٰت', 'ب\u200cت', 'ب\u200dت', 'ب،ت', 'ب2ت', 'ب٣ت', 'ب۴ت', 'بXت', 'Latin123'])('does not cross marks, controls, digits or non-joining text: %s', (word) => {
    expect(kashidaPoints(word)).toEqual([])
  })

  it('ranks seen/sheen before sad/dad and then other joins, breaking ties in logical order', () => {
    expect(kashidaPoints('بصشضست')).toEqual([3, 5, 2, 4, 1])
  })

  it('ignores non-string input at runtime', () => {
    // @ts-expect-error JavaScript callers can pass a missing word.
    expect(kashidaPoints(null)).toEqual([])
  })

  it('returns UTF-16 slice offsets relative to the stripped word', () => {
    expect(kashidaPoints('🚩بـسـم!')).toEqual([4, 3])
  })
})

describe('stretchWord', () => {
  it('cycles over the points instead of assigning all extra width to one join', () => {
    expect(stretchWord('بسم', 1)).toBe('بسـم')
    expect(stretchWord('بسم', 2)).toBe('بـسـم')
    expect(stretchWord('بسم', 5)).toBe('بــســـم')
  })

  it('starts from clean text, independent of previous tatweels and their positions', () => {
    const word = 'بــسم'
    expect(stretchWord(word, 0)).toBe('بسم')
    expect(stretchWord(word, 1)).toBe('بسـم')
    expect(stretchWord(stretchWord(word, 1), 1)).toBe('بسـم')
  })

  it('preserves the original if there is nowhere to insert or the count is unusable', () => {
    for (const word of ['', '   ', '123', 'دـر']) expect(stretchWord(word, 4)).toBe(word)
    for (const count of [NaN, Infinity, Number.MAX_VALUE]) expect(stretchWord('بـسم', count)).toBe('بـسم')
  })
})

describe('justifyLine', () => {
  const line = 'بسم كتب'

  it('fits an exact target, sharing additions between words in successive rounds', () => {
    expect(justifyLine(line, 20, measure)).toEqual({ text: 'بـسـم كـتب', added: 3 })
  })

  it('measures the full proposed line, stopping before the first overflow', () => {
    const measured = vi.fn(measure)
    expect(justifyLine(line, 17, measured)).toEqual({ text: 'بسـم كتب', added: 1 })
    expect(measured.mock.calls.flat()).toEqual([line, 'بسـم كتب', 'بسـم كـتب'])
    expect(justifyLine(line, 10, measure)).toEqual({ text: line, added: 0 })
  })

  it('caps each whitespace-delimited word at three, preserving whitespace and other scripts', () => {
    expect(justifyLine('  بس\tX42  كتب\u00a0', 1000, measure)).toEqual({
      text: '  بـــس\tX42  كــتـب\u00a0', added: 6,
    })
  })

  it('rejustifies from scratch, including when a previously wide box shrinks', () => {
    const wide = justifyLine(`ـ${line}ـ`, 20, measure)
    expect(justifyLine(wide.text, 20, measure)).toEqual(wide)
    expect(justifyLine(wide.text, 14, measure)).toEqual({ text: line, added: 0 })
  })

  it.each(['', '  \n \t', '123 لا', 'رـد'])('does not measure or rewrite text without valid points: %j', (text) => {
    const measured = vi.fn(measure)
    expect(justifyLine(text, 200, measured)).toEqual({ text, added: 0 })
    expect(measured).not.toHaveBeenCalled()
  })

  it('returns the original (not a partial result) for a failing or non-growing measurer', () => {
    const text = 'بــسم'
    for (const failed of [() => 0, () => -1, () => Infinity, () => NaN, () => { throw Error('no metrics') }]) {
      const measured = vi.fn(failed).mockReturnValueOnce(0).mockReturnValueOnce(1)
      expect(justifyLine(text, 200, measured)).toEqual({ text, added: 0 })
      expect(measured).toHaveBeenCalledTimes(3)
    }
    expect(justifyLine(text, 100, () => NaN)).toEqual({ text, added: 0 })
    expect(justifyLine(text, NaN, measure)).toEqual({ text, added: 0 })
  })
})
