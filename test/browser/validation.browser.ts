import { afterEach, expect, it } from 'vitest'
import { isolate, validationMessage } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('keeps a Latin label, including its trailing punctuation, LTR between Arabic runs in a form', () => {
  const form = attachHost(document.createElement('form'))
  form.dir = 'rtl'
  form.lang = 'ar'
  form.style.cssText = 'width: 600px; font: 20px sans-serif; white-space: nowrap;'
  const field = 'Order ID #12-AB!'
  const error = validationMessage('minLength', { min: 11 }, { locale: 'ar', field })
  expect(error).toContain(isolate(field))
  const node = document.createTextNode(error)
  form.appendChild(node)

  function rect(text: string) {
    const i = error.indexOf(text)
    expect(i).toBeGreaterThanOrEqual(0)
    const range = document.createRange()
    range.setStart(node, i)
    range.setEnd(node, i + text.length)
    const box = range.getBoundingClientRect()
    expect(box.width).toBeGreaterThan(0)
    return box
  }

  expect(getComputedStyle(form).direction).toBe('rtl')
  expect(rect('الحد').right).toBeLessThan(rect('Order').left)
  expect(rect('Order').right).toBeLessThan(rect('ID').left)
  expect(rect('ID').right).toBeLessThan(rect('12').left)
  expect(rect('12').right).toBeLessThan(rect('AB').left)
  expect(rect('AB').left).toBeLessThan(rect('!').left)
  expect(rect('!').right).toBeLessThan(rect('حقل').left)
})
