import { afterEach, expect, it } from 'vitest'
import { formatNationalId } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('lays out formatted Emirates ID groups left to right inside an Arabic RTL sentence', () => {
  const paragraph = attachHost(document.createElement('p'))
  paragraph.dir = 'rtl'
  paragraph.lang = 'ar'
  paragraph.style.whiteSpace = 'nowrap'
  const prefix = 'رقم الهوية الإماراتية: '
  paragraph.textContent = `${prefix}${formatNationalId('784199000000002', 'AE')} مسجّل`
  const text = paragraph.firstChild!
  const content = text.textContent!
  const range = document.createRange()
  let previousRight = -Infinity
  for (const group of ['784', '1990', '0000000', '2']) {
    const start = content.indexOf(group, prefix.length)
    expect(start).toBeGreaterThan(prefix.length)
    range.setStart(text, start)
    range.setEnd(text, start + group.length)
    const rect = range.getBoundingClientRect()
    expect(rect.width).toBeGreaterThan(0)
    expect(rect.left).toBeGreaterThan(previousRight)
    previousRight = rect.right
  }
})

it('lays out formatted Egyptian national ID groups left to right inside an Arabic RTL sentence', () => {
  const paragraph = attachHost(document.createElement('p'))
  paragraph.dir = 'rtl'
  paragraph.lang = 'ar'
  paragraph.style.whiteSpace = 'nowrap'
  const prefix = 'الرقم القومي: '
  paragraph.textContent = `${prefix}${formatNationalId('29001150100010', 'EG')} موثّق`
  const text = paragraph.firstChild!
  const content = text.textContent!
  const range = document.createRange()
  let previousRight = -Infinity
  let searchFrom = prefix.length
  for (const group of ['2', '900115', '01', '00010']) {
    const start = content.indexOf(group, searchFrom)
    expect(start).toBeGreaterThanOrEqual(searchFrom)
    range.setStart(text, start)
    range.setEnd(text, start + group.length)
    const rect = range.getBoundingClientRect()
    expect(rect.width).toBeGreaterThan(0)
    expect(rect.left).toBeGreaterThan(previousRight)
    previousRight = rect.right
    searchFrom = start + group.length
  }
})
