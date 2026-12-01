import { afterEach, expect, it } from 'vitest'
import { formatIban } from '../../src'
import { exampleIbans } from '../fixtures/ibans'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('lays out the IBAN groups from left to right inside an Arabic sentence', () => {
  const paragraph = attachHost(document.createElement('p'))
  paragraph.dir = 'rtl'
  paragraph.lang = 'ar'
  paragraph.style.whiteSpace = 'nowrap'
  const prefix = 'رقم الحساب: '
  paragraph.textContent = `${prefix}${formatIban(exampleIbans.BH)} للتحويل`
  const text = paragraph.firstChild!
  const content = text.textContent!
  const range = document.createRange()
  let previousRight = -Infinity
  for (const group of ['BH02', 'CITI', '0000', '1077', '1816', '11']) {
    const start = content.indexOf(group)
    expect(start).toBeGreaterThan(prefix.length)
    range.setStart(text, start)
    range.setEnd(text, start + group.length)
    const rect = range.getBoundingClientRect()
    expect(rect.width).toBeGreaterThan(0)
    expect(rect.left).toBeGreaterThan(previousRight)
    previousRight = rect.right
  }
})
