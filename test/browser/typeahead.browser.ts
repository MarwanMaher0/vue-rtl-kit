import { userEvent } from '@vitest/browser/context'
import { afterEach, describe, expect, it } from 'vitest'
import { createTypeahead } from '../../src'
import { attachHost, removeHosts } from './hosts'

function typeText(text: string): void {
  for (const key of text) {
    const target = document.activeElement ?? document.body
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  }
}

describe('Arabic-aware typeahead in real Chromium', () => {
  afterEach(removeHosts)

  it('moves through an RTL Arabic listbox with folded matches', async () => {
    const host = attachHost(document.createElement('section'))
    host.dir = 'rtl'
    host.lang = 'ar'
    host.innerHTML = `
      <div id="list" role="listbox" aria-label="مستخدمون">
        <div role="option" tabindex="0">خالد</div>
        <div role="option" tabindex="-1">أَحْمَد</div>
        <div role="option" tabindex="-1">فَاطِمَة</div>
        <div role="option" tabindex="-1">مُصْطَفَى</div>
        <div role="option" tabindex="-1">١٢٣ رَقْم</div>
      </div>
    `
    const list = host.querySelector<HTMLElement>('#list')!
    const options = [...list.querySelectorAll<HTMLElement>('[role="option"]')]
    const ctrl = createTypeahead(list)

    try {
      options[0]!.focus()
      expect(document.activeElement).toBe(options[0])

      typeText('احمد')
      expect(document.activeElement).toBe(options[1])

      ctrl.reset()
      options[0]!.focus()
      typeText('فاطمه')
      expect(document.activeElement).toBe(options[2])

      ctrl.reset()
      options[2]!.focus()
      typeText('123')
      expect(document.activeElement).toBe(options[4])

      expect(options.map(option => option.getAttribute('tabindex'))).toEqual(['-1', '-1', '-1', '-1', '0'])
    }
    finally {
      ctrl.destroy()
    }
  })

  it('moves through an English menu and cycles repeated characters', async () => {
    const host = attachHost(document.createElement('section'))
    host.dir = 'ltr'
    host.lang = 'en'
    host.innerHTML = `
      <div id="menu" role="menu" aria-label="Actions">
        <button role="menuitem" type="button" tabindex="0">Zulu</button>
        <button role="menuitem" type="button" tabindex="-1">Settings</button>
        <button role="menuitem" type="button" tabindex="-1">Search</button>
        <button role="menuitem" type="button" tabindex="-1">Send</button>
      </div>
    `
    const menu = host.querySelector<HTMLElement>('#menu')!
    const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    const ctrl = createTypeahead(menu)

    try {
      items[0]!.focus()
      await userEvent.keyboard('s')
      expect(document.activeElement).toBe(items[1])

      await userEvent.keyboard('s')
      expect(document.activeElement).toBe(items[2])

      await userEvent.keyboard('s')
      expect(document.activeElement).toBe(items[3])

      await userEvent.keyboard('s')
      expect(document.activeElement).toBe(items[1])

      ctrl.reset()
      items[1]!.focus()
      await userEvent.keyboard('SEA')
      expect(document.activeElement).toBe(items[2])
    }
    finally {
      ctrl.destroy()
    }
  })
})
