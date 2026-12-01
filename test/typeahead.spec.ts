// Runs in the happy-dom environment (see environmentMatchGlobs in vitest.config.ts).
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createRovingFocus, createTypeahead, useTypeahead } from '../src'
import type { RovingChangeDetail, TypeaheadMatchDetail, TypeaheadOptions } from '../src'

enableAutoUnmount(afterEach)

const containers: HTMLElement[] = []

function createContainer(html: string, attrs: Record<string, string> = {}): HTMLDivElement {
  const el = document.createElement('div')
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
  el.innerHTML = html
  document.body.appendChild(el)
  containers.push(el)
  return el
}

function press(target: Element, key: string, init: KeyboardEventInit & { keyCode?: number } = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  if (init.keyCode !== undefined) {
    Object.defineProperty(event, 'keyCode', { value: init.keyCode })
  }
  target.dispatchEvent(event)
  return event
}

function itemsOf(root: HTMLElement): HTMLButtonElement[] {
  return [...root.querySelectorAll('button')]
}

function flushMutations(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0))
}

afterEach(() => {
  vi.useRealTimers()
  for (const el of containers.splice(0)) el.remove()
})

describe('createTypeahead', () => {
  it('returns a safe no-op controller when root is null or undefined', () => {
    const first = createTypeahead(null)
    const second = createTypeahead(undefined, { timeout: 100 })
    expect(() => {
      first.refresh()
      first.reset()
      first.destroy()
      second.refresh()
      second.reset()
      second.destroy()
    }).not.toThrow()
  })

  it('matches Arabic labels with and without tashkeel and folds alef forms', () => {
    const root = createContainer(`
      <button data-typeahead>خالد</button>
      <button data-typeahead>أَحْمَد</button>
      <button data-typeahead>إِبْرَاهِيم</button>
      <button data-typeahead>آدَم</button>
      <button data-typeahead>ٱلرَّحْمَٰن</button>
    `)
    const ctrl = createTypeahead(root)
    const buttons = itemsOf(root)

    buttons[0]!.focus()
    press(buttons[0]!, 'ا')
    expect(document.activeElement).toBe(buttons[1])
    ctrl.reset()

    buttons[0]!.focus()
    for (const key of 'احمد') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[1])
    ctrl.reset()

    buttons[0]!.focus()
    for (const key of 'ادم') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[3])
    ctrl.reset()

    buttons[0]!.focus()
    for (const key of 'ابراهيم') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[2])
    ctrl.reset()

    buttons[0]!.focus()
    for (const key of 'الرحمن') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[4])

    ctrl.destroy()
  })

  it('folds ta marbuta, alef maqsura, and Arabic-Indic digits', () => {
    const root = createContainer(`
      <button data-typeahead>خالد</button>
      <button data-typeahead>فَاطِمَة</button>
      <button data-typeahead>مُصْطَفَى</button>
      <button data-typeahead>١٢٣ رَقْم</button>
      <button data-typeahead>۴۵۶ إيصال</button>
    `)
    const ctrl = createTypeahead(root)
    const buttons = itemsOf(root)

    buttons[0]!.focus()
    for (const key of 'فاطمه') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[1])
    ctrl.reset()

    buttons[1]!.focus()
    for (const key of 'مصطفي') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[2])
    ctrl.reset()

    buttons[2]!.focus()
    for (const key of '١٢٣') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[3])
    ctrl.reset()

    buttons[3]!.focus()
    for (const key of '123') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[3])
    ctrl.reset()

    buttons[2]!.focus()
    for (const key of '456') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[4])

    ctrl.destroy()
  })

  it('matches Latin labels case-insensitively and uses aria-label before textContent', () => {
    const root = createContainer(`
      <button data-typeahead>Zulu</button>
      <button data-typeahead aria-label="Settings">إعدادات</button>
      <button data-typeahead>Search</button>
    `)
    const ctrl = createTypeahead(root)
    const buttons = itemsOf(root)

    buttons[0]!.focus()
    press(buttons[0]!, 's')
    expect(document.activeElement).toBe(buttons[1])
    ctrl.reset()

    buttons[1]!.focus()
    for (const key of 'SEA') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[2])

    // The Arabic textContent must not match an Arabic query because aria-label wins.
    ctrl.reset()
    buttons[0]!.focus()
    for (const key of 'اعدادات') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[0])

    ctrl.destroy()
  })

  it('resets the buffer after the timeout', async () => {
    vi.useFakeTimers()
    const root = createContainer(`
      <button data-typeahead>Zulu</button>
      <button data-typeahead>Alpha</button>
      <button data-typeahead>Beta</button>
    `)
    const ctrl = createTypeahead(root, { timeout: 20 })
    const buttons = itemsOf(root)

    buttons[0]!.focus()
    press(buttons[0]!, 'a')
    expect(document.activeElement).toBe(buttons[1])

    vi.advanceTimersByTime(25)
    press(buttons[1]!, 'b')
    expect(document.activeElement).toBe(buttons[2])

    ctrl.destroy()
  })

  it('cycles through items starting with a repeated character and wraps', () => {
    const root = createContainer(`
      <button data-typeahead>خالد</button>
      <button data-typeahead>أحمد</button>
      <button data-typeahead>أسماء</button>
      <button data-typeahead>أمل</button>
    `)
    const ctrl = createTypeahead(root)
    const buttons = itemsOf(root)
    const events: TypeaheadMatchDetail[] = []
    root.addEventListener('typeahead-match', event => events.push((event as CustomEvent<TypeaheadMatchDetail>).detail))

    buttons[0]!.focus()
    for (const expected of [buttons[1], buttons[2], buttons[3], buttons[1]]) {
      press(document.activeElement!, 'ا')
      expect(document.activeElement).toBe(expected)
    }

    expect(events.map(event => event.index)).toEqual([1, 2, 3, 1])
    expect(events.at(-1)?.query).toBe('ا')

    ctrl.destroy()
  })

  it('honours wrap: false at the end of the list', () => {
    const wrapped = createContainer(`
      <button data-typeahead>One</button>
      <button data-typeahead>Two</button>
      <button data-typeahead>Three</button>
    `)
    const wrappedCtrl = createTypeahead(wrapped)
    const wrappedButtons = itemsOf(wrapped)
    wrappedButtons[2]!.focus()
    press(wrappedButtons[2]!, 'o')
    expect(document.activeElement).toBe(wrappedButtons[0])
    wrappedCtrl.destroy()

    const bounded = createContainer(`
      <button data-typeahead>One</button>
      <button data-typeahead>Two</button>
      <button data-typeahead>Three</button>
    `)
    const boundedCtrl = createTypeahead(bounded, { wrap: false })
    const boundedButtons = itemsOf(bounded)
    boundedButtons[2]!.focus()
    const event = press(boundedButtons[2]!, 'o')
    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(boundedButtons[2])
    boundedCtrl.destroy()
  })

  it('skips disabled, aria-disabled, hidden, and display:none items', () => {
    const root = createContainer(`
      <button data-typeahead>خالد</button>
      <button data-typeahead disabled>أحمد</button>
      <button data-typeahead aria-disabled="true">أسد</button>
      <button data-typeahead hidden>أسماء</button>
      <button data-typeahead aria-hidden="true">أمل</button>
      <button data-typeahead style="display: none">أستاذ</button>
      <button data-typeahead style="visibility: hidden">أمير</button>
      <button data-typeahead>أخير</button>
    `)
    const ctrl = createTypeahead(root)
    const buttons = itemsOf(root)
    const events: TypeaheadMatchDetail[] = []
    root.addEventListener('typeahead-match', event => events.push((event as CustomEvent<TypeaheadMatchDetail>).detail))

    buttons[0]!.focus()
    press(buttons[0]!, 'ا')
    expect(document.activeElement).toBe(buttons[7])
    expect(events).toEqual([{ index: 7, element: buttons[7], query: 'ا' }])

    // With skipDisabled off, the first aria-disabled match is reachable.
    ctrl.destroy()
    const soft = createContainer(`
      <button data-typeahead>خالد</button>
      <button data-typeahead aria-disabled="true">أحمد</button>
      <button data-typeahead>أمل</button>
    `)
    const softCtrl = createTypeahead(soft, { skipDisabled: false })
    const softButtons = itemsOf(soft)
    softButtons[0]!.focus()
    press(softButtons[0]!, 'ا')
    expect(document.activeElement).toBe(softButtons[1])
    softCtrl.destroy()
  })

  it('refreshes items on mutation and via refresh()', async () => {
    const root = createContainer('<button data-typeahead>Alpha</button>')
    const ctrl = createTypeahead(root)
    const buttons = itemsOf(root)

    const bravo = document.createElement('button')
    bravo.setAttribute('data-typeahead', '')
    bravo.textContent = 'Bravo'
    root.appendChild(bravo)
    await flushMutations()

    buttons[0]!.focus()
    press(buttons[0]!, 'b')
    expect(document.activeElement).toBe(bravo)

    const charlie = document.createElement('button')
    charlie.setAttribute('data-typeahead', '')
    charlie.textContent = 'Charlie'
    root.appendChild(charlie)
    ctrl.refresh()
    ctrl.reset()
    press(bravo, 'c')
    expect(document.activeElement).toBe(charlie)

    ctrl.destroy()
  })

  it('ignores modifier combos, non-printable keys, and IME composition', () => {
    const root = createContainer(`
      <button data-typeahead>Alpha</button>
      <button data-typeahead>Beta</button>
    `)
    const ctrl = createTypeahead(root)
    const buttons = itemsOf(root)

    buttons[0]!.focus()
    for (const init of [
      { ctrlKey: true },
      { altKey: true },
      { metaKey: true },
      { isComposing: true },
      { keyCode: 229 },
    ]) {
      const event = press(buttons[0]!, 'b', init)
      expect(event.defaultPrevented).toBe(false)
      expect(document.activeElement).toBe(buttons[0])
    }

    const process = press(buttons[0]!, 'Process')
    expect(process.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(buttons[0])

    const enter = press(buttons[0]!, 'Enter')
    expect(enter.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(buttons[0])

    ctrl.destroy()
  })

  it('ignores space with an empty buffer but keeps spaces inside a query', () => {
    const root = createContainer(`
      <button data-typeahead>Zulu</button>
      <button data-typeahead>Alpha Beta</button>
    `)
    const ctrl = createTypeahead(root)
    const buttons = itemsOf(root)

    buttons[0]!.focus()
    const emptySpace = press(buttons[0]!, ' ')
    expect(emptySpace.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(buttons[0])

    for (const key of 'alpha b') press(document.activeElement!, key)
    expect(document.activeElement).toBe(buttons[1])

    ctrl.destroy()
  })

  it('never hijacks typing inside inputs, textareas, or contenteditable', () => {
    const root = createContainer(`
      <div data-typeahead><input type="text" value="مرحبا"></div>
      <div data-typeahead><textarea>نص</textarea></div>
      <div data-typeahead><span contenteditable="true">تحرير</span></div>
      <button data-typeahead>Alpha</button>
      <button data-typeahead>Beta</button>
    `)
    const ctrl = createTypeahead(root)

    for (const selector of ['input', 'textarea', '[contenteditable]']) {
      const field = root.querySelector<HTMLElement>(selector)!
      field.focus()
      const event = press(field, 'b')
      expect(event.defaultPrevented).toBe(false)
      expect(document.activeElement).toBe(field)
    }

    ctrl.destroy()
  })

  it('ignores keydown events another listener already cancelled', () => {
    const root = createContainer(`
      <button data-typeahead>Alpha</button>
      <button data-typeahead>Beta</button>
    `)
    const ctrl = createTypeahead(root)
    const buttons = itemsOf(root)

    buttons[0]!.focus()
    const event = new KeyboardEvent('keydown', { key: 'b', bubbles: true, cancelable: true })
    event.preventDefault()
    buttons[0]!.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(buttons[0])
    ctrl.destroy()
  })

  it('never hijacks typing inside a select', () => {
    const root = createContainer(`
      <select><option>Alpha</option></select>
      <button data-typeahead>Beta</button>
    `)
    const ctrl = createTypeahead(root)
    const select = root.querySelector('select')!

    select.focus()
    const event = press(select, 'b')

    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(select)
    ctrl.destroy()
  })

  it('reads the focused item from a shadow root instead of document.activeElement', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    containers.push(host)
    const shadow = host.attachShadow({ mode: 'open' })
    const root = document.createElement('div')
    root.innerHTML = `
      <button data-typeahead>Alpha</button>
      <button data-typeahead>Beta</button>
      <button data-typeahead>Bravo</button>
    `
    shadow.appendChild(root)
    const ctrl = createTypeahead(root)
    const buttons = itemsOf(root)

    buttons[1]!.focus()
    expect(document.activeElement).toBe(host)
    expect(shadow.activeElement).toBe(buttons[1])
    press(buttons[1]!, 'b')
    expect(shadow.activeElement).toBe(buttons[2])

    ctrl.destroy()
  })

  it('works with createRovingFocus on the same container and synchronises tabindex', () => {
    const root = createContainer(`
      <button data-typeahead>خالد</button>
      <button data-typeahead>بدر</button>
      <button data-typeahead>تامر</button>
    `, { dir: 'rtl' })
    const roving = createRovingFocus(root, { selector: '[data-typeahead]' })
    const typeahead = createTypeahead(root, { selector: '[data-typeahead]' })
    const buttons = itemsOf(root)
    const rovingEvents: RovingChangeDetail[] = []
    root.addEventListener('roving-change', event => rovingEvents.push((event as CustomEvent<RovingChangeDetail>).detail))

    expect(buttons.map(button => button.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
    buttons[0]!.focus()
    rovingEvents.length = 0

    press(buttons[0]!, 'ب')
    expect(document.activeElement).toBe(buttons[1])
    expect(buttons.map(button => button.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])
    expect(rovingEvents).toEqual([{ index: 1, element: buttons[1] }])

    // Roving focus still moves from the new tabindex="0" item.
    press(buttons[1]!, 'ArrowLeft')
    expect(document.activeElement).toBe(buttons[2])

    roving.destroy()
    typeahead.destroy()
  })

  it('cleans up listeners, timer, and observer on destroy()', async () => {
    const root = createContainer(`
      <button data-typeahead>Alpha</button>
      <button data-typeahead>Beta</button>
    `)
    const ctrl = createTypeahead(root)
    const buttons = itemsOf(root)

    ctrl.destroy()
    ctrl.destroy()

    buttons[0]!.focus()
    const event = press(buttons[0]!, 'b')
    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(buttons[0])

    const charlie = document.createElement('button')
    charlie.setAttribute('data-typeahead', '')
    charlie.textContent = 'Charlie'
    root.appendChild(charlie)
    await flushMutations()
    ctrl.refresh()
    expect(charlie.getAttribute('tabindex')).toBeNull()
  })

  it('supports a custom selector, label function, onMatch, and timeout option', () => {
    const root = createContainer(`
      <li class="row" data-name="أحمد">المستخدم الأول</li>
      <li class="row" data-name="بدر">المستخدم الثاني</li>
      <li class="row" data-name="تامر">المستخدم الثالث</li>
    `)
    const matches: TypeaheadMatchDetail[] = []
    const options: TypeaheadOptions = {
      selector: '.row',
      label: element => element.dataset.name,
      timeout: 100,
      wrap: false,
      skipDisabled: false,
      onMatch: detail => matches.push(detail),
    }
    const ctrl = createTypeahead(root, options)
    const rows = [...root.querySelectorAll<HTMLElement>('li')]

    rows[0]!.focus()
    press(rows[0]!, 'ب')
    expect(document.activeElement).toBe(rows[1])
    expect(matches).toEqual([{ index: 1, element: rows[1], query: 'ب' }])

    ctrl.reset()
    expect(() => ctrl.refresh()).not.toThrow()
    ctrl.destroy()
  })
})

describe('useTypeahead', () => {
  it('attaches to a template ref, reacts to options, and cleans up on unmount', async () => {
    const timeout = ref(500)
    let api!: ReturnType<typeof useTypeahead>
    const Comp = defineComponent({
      setup() {
        const list = ref<HTMLElement | null>(null)
        api = useTypeahead(list, () => ({ timeout: timeout.value }))
        return () => h('div', { ref: list, dir: 'rtl' }, [
          h('button', { 'data-typeahead': '' }, 'خالد'),
          h('button', { 'data-typeahead': '' }, 'أحمد'),
          h('button', { 'data-typeahead': '' }, 'بدر'),
        ])
      },
    })

    const wrapper = mount(Comp, { attachTo: document.body })
    await nextTick()
    const buttons = wrapper.findAll('button').map(item => item.element as HTMLButtonElement)

    buttons[0]!.focus()
    press(buttons[0]!, 'ا')
    expect(document.activeElement).toBe(buttons[1])

    api.reset()
    timeout.value = 10
    await nextTick()

    buttons[0]!.focus()
    press(buttons[0]!, 'ب')
    expect(document.activeElement).toBe(buttons[2])

    wrapper.unmount()
    const event = press(buttons[0]!, 'ا')
    expect(event.defaultPrevented).toBe(false)
    api.destroy()
  })
})
