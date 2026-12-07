import { page } from '@vitest/browser/context'
import { afterEach, expect, it, vi } from 'vitest'
import { createApp, h } from 'vue'
import { ShortcutHint, createRtl, useShortcut } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('handles physical KeyK and isolates localized shortcut hints in real RTL text', async () => {
  const host = attachHost(document.createElement('section'))
  host.dir = 'rtl'
  host.lang = 'ar'
  const handler = vi.fn()
  const app = createApp({
    setup() {
      useShortcut('ctrl+k', handler, { preventDefault: true })
      return () => h('p', [
        'بحث ', h(ShortcutHint, { shortcut: 'ctrl+k', platform: 'windows' }),
        ' أو التمرير ', h(ShortcutHint, { shortcut: 'left', platform: 'windows' }),
      ])
    },
  }).use(createRtl({ defaultLocale: 'ar', syncDocument: false }))
  app.mount(host)

  try {
    const event = new KeyboardEvent('keydown', { key: 'ن', code: 'KeyK', ctrlKey: true, bubbles: true, cancelable: true })
    host.querySelector('p')!.dispatchEvent(event)
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith(event)
    expect(event.defaultPrevented).toBe(true)

    const hint = host.querySelector('bdi')!
    const [ctrl, key] = [...hint.querySelectorAll('kbd')]
    expect(hint.getAttribute('dir')).toBe('ltr')
    expect(getComputedStyle(hint).unicodeBidi).toBe('isolate')
    expect(getComputedStyle(hint).direction).toBe('ltr')
    expect(ctrl?.textContent).toBe('تحكم')
    expect(key?.textContent).toBe('K')
    expect(ctrl?.getBoundingClientRect().left).toBeLessThan(key!.getBoundingClientRect().left)
    await expect.element(page.getByRole('group', { name: 'تحكم مع K' })).toBeVisible()
    await expect.element(page.getByRole('group', { name: 'سهم لليمين' })).toHaveTextContent('→')
  }
  finally {
    app.unmount()
  }
})
