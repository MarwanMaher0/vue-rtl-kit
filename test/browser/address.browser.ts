import { afterEach, expect, it } from 'vitest'
import { formatAddress } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('lays out a mixed Arabic and Latin street name and Saudi short address cleanly in RTL', () => {
  const lines = formatAddress({
    shortAddress: 'rrrd ٢٩٢٩',
    street: 'شارع Sheikh Zayed',
    city: 'الرياض',
    postalCode: '12214',
  }, { country: 'SA', locale: 'ar-SA' })

  const block = attachHost(document.createElement('address'))
  block.dir = 'rtl'
  block.lang = 'ar'
  block.style.fontStyle = 'normal'
  for (const line of lines) {
    const p = document.createElement('p')
    p.style.whiteSpace = 'nowrap'
    p.textContent = line
    block.appendChild(p)
  }

  // Short address line: "RRRD" lies to the left of "2929" inside the RTL paragraph.
  const shortNode = block.children[0]!.firstChild!
  const shortText = shortNode.textContent!
  const range = document.createRange()
  range.setStart(shortNode, shortText.indexOf('RRRD'))
  range.setEnd(shortNode, shortText.indexOf('RRRD') + 4)
  const regionRect = range.getBoundingClientRect()
  range.setStart(shortNode, shortText.indexOf('2929'))
  range.setEnd(shortNode, shortText.indexOf('2929') + 4)
  const digitsRect = range.getBoundingClientRect()
  expect(regionRect.left).toBeLessThan(digitsRect.left)

  // Mixed Arabic + Latin street line: "شارع" sits to the right of "Sheikh Zayed",
  // and "Sheikh" sits to the left of "Zayed".
  const streetNode = block.children[1]!.firstChild!
  const streetText = streetNode.textContent!
  range.setStart(streetNode, streetText.indexOf('شارع'))
  range.setEnd(streetNode, streetText.indexOf('شارع') + 'شارع'.length)
  const arabicRect = range.getBoundingClientRect()
  range.setStart(streetNode, streetText.indexOf('Sheikh'))
  range.setEnd(streetNode, streetText.indexOf('Sheikh') + 'Sheikh'.length)
  const sheikhRect = range.getBoundingClientRect()
  range.setStart(streetNode, streetText.indexOf('Zayed'))
  range.setEnd(streetNode, streetText.indexOf('Zayed') + 'Zayed'.length)
  const zayedRect = range.getBoundingClientRect()

  expect(sheikhRect.left).toBeLessThan(zayedRect.left)
  expect(zayedRect.right).toBeLessThanOrEqual(arabicRect.left + 1)
})
