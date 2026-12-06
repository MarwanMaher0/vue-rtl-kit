import { describe, expect, it } from 'vitest'
import { smsInfo, suggestGsm7 } from '../src'

// Default alphabet in code position order, omitting reserved ESC (0x1B).
const basic = [
  '@£$¥èéùìòÇ\nØø\rÅå',
  'Δ_ΦΓΛΩΠΨΣΘΞÆæßÉ',
  ' !"#¤%&\'()*+,-./',
  '0123456789:;<=>?',
  '¡ABCDEFGHIJKLMNO',
  'PQRSTUVWXYZÄÖÑÜ§',
  '¿abcdefghijklmno',
  'pqrstuvwxyzäöñüà',
].join('')
const extension = '\f^{}\\[~]|€'

describe('smsInfo', () => {
  it('treats every GSM-7 basic character as one septet', () => {
    expect(basic).toHaveLength(127)
    expect(smsInfo(basic)).toEqual({
      encoding: 'gsm7', units: 127, segments: 1, perSegment: 160, remaining: 33, forcing: [],
    })
  })

  it('treats every GSM-7 extension character as two septets', () => {
    expect(smsInfo(extension)).toEqual({
      encoding: 'gsm7', units: 20, segments: 1, perSegment: 160, remaining: 140, forcing: [],
    })
  })

  it('does not count an empty draft as a segment', () => {
    expect(smsInfo('')).toEqual({
      encoding: 'gsm7', units: 0, segments: 0, perSegment: 160, remaining: 160, forcing: [],
    })
  })

  it.each(['مرحبا', 'پژوهش', 'Hello “world”'])('switches the whole message to UCS-2 for %s', (text) => {
    expect(smsInfo(text)).toMatchObject({
      encoding: 'ucs2', units: text.length, segments: 1, perSegment: 70, remaining: 70 - text.length,
    })
  })

  it('reports every forcing character at its original UTF-16 offset', () => {
    expect(smsInfo('^aم😀𐐷م€')).toEqual({
      encoding: 'ucs2', units: 9, segments: 1, perSegment: 70, remaining: 61,
      forcing: [
        { char: 'م', offset: 2 },
        { char: '😀', offset: 3 },
        { char: '𐐷', offset: 5 },
        { char: 'م', offset: 7 },
      ],
    })
    expect(smsInfo('a’b').forcing).toEqual([{ char: '’', offset: 1 }])
  })

  it('handles malformed UTF-16, non-string values and non-GSM control characters without throwing', () => {
    expect(smsInfo('\ud800A\udc00\u001b\t').forcing).toEqual([
      { char: '\ud800', offset: 0 },
      { char: '\udc00', offset: 2 },
      { char: '\u001b', offset: 3 },
      { char: '\t', offset: 4 },
    ])
    expect(smsInfo(null as unknown as string)).toEqual(smsInfo(''))
  })

  it.each([
    ['A', 153, 1, 160, 7],
    ['A', 160, 1, 160, 0],
    ['A', 161, 2, 153, 145],
    ['A', 306, 2, 153, 0],
    ['A', 307, 3, 153, 152],
    ['م', 67, 1, 70, 3],
    ['م', 70, 1, 70, 0],
    ['م', 71, 2, 67, 63],
    ['م', 134, 2, 67, 0],
    ['م', 135, 3, 67, 66],
  ])('packs %s repeated %i times', (char, count, segments, perSegment, remaining) => {
    expect(smsInfo(char.repeat(count))).toMatchObject({ units: count, segments, perSegment, remaining })
  })

  it('does not split GSM-7 extension escapes or UTF-16 pairs across parts', () => {
    expect(smsInfo('^'.repeat(80))).toMatchObject({ units: 160, segments: 1, remaining: 0 })
    expect(smsInfo('^'.repeat(153))).toMatchObject({ units: 306, segments: 3, remaining: 151 })
    expect(smsInfo('😀'.repeat(35))).toMatchObject({ units: 70, segments: 1, remaining: 0 })
    expect(smsInfo('😀'.repeat(67))).toMatchObject({ units: 134, segments: 3, remaining: 65 })
    expect(smsInfo(`${'م'.repeat(66)}😀${'م'.repeat(65)}`)).toMatchObject({ units: 133, segments: 2, remaining: 0 })
  })
})

describe('suggestGsm7', () => {
  it.each([
    ['‘Hi’ “there”', "'Hi' \"there\""],
    ['a‐‑‒–—―−b', 'a-------b'],
    ['Wait…\u00a0one\u202fmore\u2007word', 'Wait... one more word'],
  ])('replaces only supported lookalikes in %s', (text, expected) => {
    const suggested = suggestGsm7(text)
    expect(suggested).toBe(expected)
    expect(smsInfo(suggested).encoding).toBe('gsm7')
  })

  it('preserves Arabic letters, marks, punctuation and other unsupported characters', () => {
    const text = 'السَّلَامُ، چطور؟ 😀'
    expect(suggestGsm7(`“${text}”`)).toBe(`"${text}"`)
    expect(smsInfo(suggestGsm7(`“${text}”`)).encoding).toBe('ucs2')
    expect(suggestGsm7(basic + extension)).toBe(basic + extension)
    expect(suggestGsm7('')).toBe('')
  })
})
