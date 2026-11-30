// Runs in the happy-dom environment (see environmentMatchGlobs in vitest.config.ts).
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import {
  createRovingFocus,
  createRtl,
  rovingDirective,
  useRovingFocus,
  vRoving,
} from '../src'
import type { RovingChangeDetail, RovingFocusOptions } from '../src'

enableAutoUnmount(afterEach)

const containers: HTMLElement[] = []

function createContainer(html: string, attrs: Record<string, string> = {}): HTMLDivElement {
  const el = document.createElement('div')
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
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

function flushMutations(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0))
}

afterEach(() => {
  for (const el of containers.splice(0)) el.remove()
})

describe('createRovingFocus', () => {
  it('returns a safe no-op controller when root is null or undefined', () => {
    const c1 = createRovingFocus(null)
    const c2 = createRovingFocus(undefined)
    expect(() => {
      c1.refresh()
      c1.focus(0)
      c1.destroy()
      c2.refresh()
      c2.focus(1)
      c2.destroy()
    }).not.toThrow()
  })

  it('defaults to [data-roving], falls back to ARIA tab/menuitem/radio roles, and supports custom selector', () => {
    const roving = createContainer(`
      <button data-roving>A</button>
      <button role="tab">Ignored when data-roving exists</button>
      <button data-roving>B</button>
    `)
    const c1 = createRovingFocus(roving)
    const rButtons = roving.querySelectorAll('button')
    expect(rButtons[0]!.getAttribute('tabindex')).toBe('0')
    expect(rButtons[1]!.getAttribute('tabindex')).toBeNull()
    expect(rButtons[2]!.getAttribute('tabindex')).toBe('-1')
    c1.destroy()

    const fallback = createContainer(`
      <button role="tab">Tab 1</button>
      <button role="menuitem">Menu 1</button>
      <button role="radio">Radio 1</button>
      <button>Plain</button>
    `)
    const c2 = createRovingFocus(fallback)
    const fButtons = fallback.querySelectorAll('button')
    expect(fButtons[0]!.getAttribute('tabindex')).toBe('0')
    expect(fButtons[1]!.getAttribute('tabindex')).toBe('-1')
    expect(fButtons[2]!.getAttribute('tabindex')).toBe('-1')
    expect(fButtons[3]!.getAttribute('tabindex')).toBeNull()
    c2.destroy()

    const custom = createContainer(`
      <button class="tool">T1</button>
      <button data-roving>Other</button>
      <button class="tool">T2</button>
    `)
    const c3 = createRovingFocus(custom, { selector: '.tool' })
    const cButtons = custom.querySelectorAll('button')
    expect(cButtons[0]!.getAttribute('tabindex')).toBe('0')
    expect(cButtons[1]!.getAttribute('tabindex')).toBeNull()
    expect(cButtons[2]!.getAttribute('tabindex')).toBe('-1')
    c3.destroy()
  })

  it('remembers the last focused item and respects pre-existing tabindex="0"', () => {
    const root = createContainer(`
      <button data-roving tabindex="-1">One</button>
      <button data-roving tabindex="0">Two</button>
      <button data-roving tabindex="-1">Three</button>
    `)
    const outside = createContainer('<button>Outside</button>').querySelector('button')!
    const btns = [...root.querySelectorAll('button')]
    const ctrl = createRovingFocus(root)

    expect(btns.map(b => b.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])

    btns[1]!.focus()
    press(btns[1]!, 'ArrowRight')
    expect(document.activeElement).toBe(btns[2])
    expect(btns.map(b => b.getAttribute('tabindex'))).toEqual(['-1', '-1', '0'])

    // Leave group and verify tabindex="0" stays on the last focused item
    outside.focus()
    expect(document.activeElement).toBe(outside)
    expect(btns.map(b => b.getAttribute('tabindex'))).toEqual(['-1', '-1', '0'])

    // Clicking / focusing item 0 updates tabindex="0" and emits roving-change
    const events: RovingChangeDetail[] = []
    root.addEventListener('roving-change', e => events.push((e as CustomEvent<RovingChangeDetail>).detail))
    btns[0]!.focus()
    expect(btns.map(b => b.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
    expect(events).toEqual([{ index: 0, element: btns[0] }])

    ctrl.destroy()
  })

  it('navigates horizontal arrows in LTR and RTL and re-reads dir on every key press', () => {
    const root = createContainer(`
      <button data-roving>First</button>
      <button data-roving>Second</button>
      <button data-roving>Third</button>
    `, { dir: 'ltr' })
    const btns = [...root.querySelectorAll('button')]
    const ctrl = createRovingFocus(root)

    btns[0]!.focus()
    const rightLtr = press(btns[0]!, 'ArrowRight')
    expect(rightLtr.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(btns[1])

    const leftLtr = press(btns[1]!, 'ArrowLeft')
    expect(leftLtr.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(btns[0])

    // Flip direction to RTL at runtime without recreating the controller
    root.setAttribute('dir', 'rtl')

    // In RTL, ArrowLeft moves forward (0 -> 1 -> 2 -> 0)
    press(btns[0]!, 'ArrowLeft')
    expect(document.activeElement).toBe(btns[1])
    press(btns[1]!, 'ArrowLeft')
    expect(document.activeElement).toBe(btns[2])
    press(btns[2]!, 'ArrowLeft')
    expect(document.activeElement).toBe(btns[0])

    // In RTL, ArrowRight moves backward (0 -> 2 -> 1)
    press(btns[0]!, 'ArrowRight')
    expect(document.activeElement).toBe(btns[2])
    press(btns[2]!, 'ArrowRight')
    expect(document.activeElement).toBe(btns[1])

    // Home and End jump to first and last regardless of direction
    const home = press(btns[1]!, 'Home')
    expect(home.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(btns[0])

    const end = press(btns[0]!, 'End')
    expect(end.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(btns[2])

    // Flip back to LTR via CSS direction
    root.removeAttribute('dir')
    root.style.direction = 'rtl'
    press(btns[2]!, 'ArrowRight')
    expect(document.activeElement).toBe(btns[1])
    root.style.direction = 'ltr'
    press(btns[1]!, 'ArrowRight')
    expect(document.activeElement).toBe(btns[2])

    ctrl.destroy()
  })

  it('respects explicit direction override over container dir', () => {
    const root = createContainer(`
      <button data-roving>A</button>
      <button data-roving>B</button>
    `, { dir: 'ltr' })
    const btns = [...root.querySelectorAll('button')]
    const ctrl = createRovingFocus(root, { direction: 'rtl' })

    btns[0]!.focus()
    press(btns[0]!, 'ArrowLeft')
    expect(document.activeElement).toBe(btns[1])
    ctrl.destroy()
  })

  it('handles horizontal, vertical, and both orientations and only prevents handled keys', () => {
    const hRoot = createContainer('<button data-roving>1</button><button data-roving>2</button>', { dir: 'ltr' })
    const hBtns = [...hRoot.querySelectorAll('button')]
    const hCtrl = createRovingFocus(hRoot, { orientation: 'horizontal' })
    hBtns[0]!.focus()
    expect(press(hBtns[0]!, 'ArrowDown').defaultPrevented).toBe(false)
    expect(press(hBtns[0]!, 'ArrowUp').defaultPrevented).toBe(false)
    expect(press(hBtns[0]!, 'Tab').defaultPrevented).toBe(false)
    expect(press(hBtns[0]!, 'Enter').defaultPrevented).toBe(false)
    expect(press(hBtns[0]!, 'a').defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(hBtns[0])
    hCtrl.destroy()

    const vRoot = createContainer('<button data-roving>1</button><button data-roving>2</button><button data-roving>3</button>', { dir: 'rtl' })
    const vBtns = [...vRoot.querySelectorAll('button')]
    const vCtrl = createRovingFocus(vRoot, { orientation: 'vertical' })
    vBtns[0]!.focus()
    expect(press(vBtns[0]!, 'ArrowLeft').defaultPrevented).toBe(false)
    expect(press(vBtns[0]!, 'ArrowRight').defaultPrevented).toBe(false)
    expect(press(vBtns[0]!, 'ArrowDown').defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(vBtns[1])
    expect(press(vBtns[1]!, 'ArrowUp').defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(vBtns[0])
    expect(press(vBtns[0]!, 'End').defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(vBtns[2])
    expect(press(vBtns[2]!, 'Home').defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(vBtns[0])
    vCtrl.destroy()

    const bRoot = createContainer('<button data-roving>1</button><button data-roving>2</button><button data-roving>3</button>', { dir: 'rtl' })
    const bBtns = [...bRoot.querySelectorAll('button')]
    const bCtrl = createRovingFocus(bRoot, { orientation: 'both' })
    bBtns[0]!.focus()
    press(bBtns[0]!, 'ArrowDown')
    expect(document.activeElement).toBe(bBtns[1])
    press(bBtns[1]!, 'ArrowLeft') // next in RTL
    expect(document.activeElement).toBe(bBtns[2])
    press(bBtns[2]!, 'ArrowUp')
    expect(document.activeElement).toBe(bBtns[1])
    press(bBtns[1]!, 'ArrowRight') // previous in RTL
    expect(document.activeElement).toBe(bBtns[0])
    bCtrl.destroy()
  })

  it('supports loop: false without wrapping or emitting redundant events at boundaries', () => {
    const root = createContainer('<button data-roving>1</button><button data-roving>2</button>', { dir: 'ltr' })
    const btns = [...root.querySelectorAll('button')]
    const changes: RovingChangeDetail[] = []
    root.addEventListener('roving-change', e => changes.push((e as CustomEvent<RovingChangeDetail>).detail))
    const ctrl = createRovingFocus(root, { loop: false })

    btns[0]!.focus()
    changes.length = 0
    const atStart = press(btns[0]!, 'ArrowLeft')
    expect(atStart.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(btns[0])
    expect(changes).toHaveLength(0)

    press(btns[0]!, 'ArrowRight')
    expect(document.activeElement).toBe(btns[1])
    expect(changes).toHaveLength(1)

    const atEnd = press(btns[1]!, 'ArrowRight')
    expect(atEnd.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(btns[1])
    expect(changes).toHaveLength(1)

    ctrl.destroy()
  })

  it('skips disabled, aria-disabled, hidden, aria-hidden, display:none, visibility:hidden, and fieldset-disabled items', () => {
    const root = createContainer(`
      <button data-roving disabled>Disabled</button>
      <button data-roving aria-disabled="true">AriaDisabled</button>
      <button data-roving hidden>HiddenAttr</button>
      <button data-roving aria-hidden="true">AriaHidden</button>
      <button data-roving style="display: none">DisplayNone</button>
      <button data-roving style="visibility: hidden">VisHidden</button>
      <span style="display: none"><button data-roving>AncestorNone</button></span>
      <fieldset disabled><button data-roving>FieldsetDisabled</button></fieldset>
      <button data-roving>Live 1</button>
      <button data-roving disabled>MiddleDisabled</button>
      <button data-roving>Live 2</button>
    `, { dir: 'ltr' })
    const btns = [...root.querySelectorAll('button')]
    const events: RovingChangeDetail[] = []
    root.addEventListener('roving-change', e => events.push((e as CustomEvent<RovingChangeDetail>).detail))
    const ctrl = createRovingFocus(root)

    // Live 1 is index 8, Live 2 is index 10
    expect(btns[8]!.getAttribute('tabindex')).toBe('0')
    expect(btns[0]!.getAttribute('tabindex')).toBe('-1')
    expect(btns[10]!.getAttribute('tabindex')).toBe('-1')

    btns[8]!.focus()
    events.length = 0
    press(btns[8]!, 'ArrowRight')
    expect(document.activeElement).toBe(btns[10])
    expect(events).toEqual([{ index: 10, element: btns[10] }])

    // Calling focus() on a disabled item does nothing
    ctrl.focus(9)
    expect(document.activeElement).toBe(btns[10])

    // Calling focus() on an eligible item works
    ctrl.focus(8)
    expect(document.activeElement).toBe(btns[8])

    ctrl.destroy()
  })

  it('allows visiting disabled items when skipDisabled is false and handles all-disabled lists', () => {
    const root = createContainer(`
      <button data-roving aria-disabled="true">One</button>
      <button data-roving aria-disabled="true">Two</button>
    `, { dir: 'ltr' })
    const btns = [...root.querySelectorAll('button')]

    const cSkip = createRovingFocus(root, { skipDisabled: true })
    expect(btns.map(b => b.getAttribute('tabindex'))).toEqual(['-1', '-1'])
    btns[0]!.focus()
    expect(press(btns[0]!, 'ArrowRight').defaultPrevented).toBe(false)
    cSkip.destroy()

    const cKeep = createRovingFocus(root, { skipDisabled: false })
    expect(btns.map(b => b.getAttribute('tabindex'))).toEqual(['0', '-1'])
    btns[0]!.focus()
    press(btns[0]!, 'ArrowRight')
    expect(document.activeElement).toBe(btns[1])
    cKeep.destroy()
  })

  it('activates focused items on roving navigation when activateOnFocus is true', () => {
    const root = createContainer('<button data-roving>A</button><button data-roving>B</button>', { dir: 'ltr' })
    const btns = [...root.querySelectorAll('button')]
    const clicked: string[] = []
    for (const b of btns) b.addEventListener('click', () => clicked.push(b.textContent!))

    const ctrl = createRovingFocus(root, { activateOnFocus: true })
    btns[0]!.focus()
    expect(clicked).toEqual([]) // initial focus does not click
    press(btns[0]!, 'ArrowRight')
    expect(document.activeElement).toBe(btns[1])
    expect(clicked).toEqual(['B'])

    ctrl.focus(0)
    expect(clicked).toEqual(['B', 'A'])
    ctrl.destroy()
  })

  it('ignores modifier combos, defaultPrevented events, and IME composition keys', () => {
    const root = createContainer('<button data-roving>A</button><button data-roving>B</button>', { dir: 'ltr' })
    const btns = [...root.querySelectorAll('button')]
    const ctrl = createRovingFocus(root)
    btns[0]!.focus()

    for (const init of [
      { ctrlKey: true },
      { altKey: true },
      { metaKey: true },
      { isComposing: true },
      { keyCode: 229 },
    ]) {
      const ev = press(btns[0]!, 'ArrowRight', init)
      expect(ev.defaultPrevented).toBe(false)
      expect(document.activeElement).toBe(btns[0])
    }

    const proc = press(btns[0]!, 'Process')
    expect(proc.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(btns[0])

    // Pre-prevented event is ignored
    const onCapture = (e: Event) => e.preventDefault()
    root.addEventListener('keydown', onCapture, true)
    press(btns[0]!, 'ArrowRight')
    expect(document.activeElement).toBe(btns[0])
    root.removeEventListener('keydown', onCapture, true)

    ctrl.destroy()
  })

  it('never hijacks typing inside inputs, textareas, selects, or contenteditable, while allowing radio inputs as items', () => {
    const root = createContainer(`
      <div data-roving><input type="text" value="مرحبًا"></div>
      <div data-roving><textarea>نص</textarea></div>
      <div data-roving><select><option>1</option><option>2</option></select></div>
      <div data-roving><span contenteditable="true">تحرير</span></div>
      <button data-roving>Button</button>
    `, { dir: 'ltr' })
    const ctrl = createRovingFocus(root)

    for (const selector of ['input', 'textarea', 'select', '[contenteditable]']) {
      const field = root.querySelector<HTMLElement>(selector)!
      field.focus()
      const ev = press(field, 'ArrowRight')
      expect(ev.defaultPrevented).toBe(false)
      expect(document.activeElement).toBe(field)
    }
    ctrl.destroy()

    // Radio inputs acting as roving items ARE navigated
    const radiosRoot = createContainer(`
      <input type="radio" name="g" role="radio">
      <input type="radio" name="g" role="radio">
    `, { dir: 'ltr' })
    const radios = [...radiosRoot.querySelectorAll<HTMLInputElement>('input')]
    const rCtrl = createRovingFocus(radiosRoot)
    radios[0]!.focus()
    const ev = press(radios[0]!, 'ArrowRight')
    expect(ev.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(radios[1])
    rCtrl.destroy()
  })

  it('refreshes via MutationObserver on add, remove, and disable, moving focus to nearest neighbour', async () => {
    const outer = createContainer('<div id="group" dir="ltr"><button data-roving>A</button><button data-roving>B</button><button data-roving>C</button></div>')
    const root = outer.querySelector<HTMLElement>('#group')!
    const bubbled: RovingChangeDetail[] = []
    outer.addEventListener('roving-change', e => bubbled.push((e as CustomEvent<RovingChangeDetail>).detail))
    const ctrl = createRovingFocus(root)

    // Dynamically append a new item -> gets tabindex="-1"
    const d = document.createElement('button')
    d.setAttribute('data-roving', '')
    d.textContent = 'D'
    root.appendChild(d)
    await flushMutations()
    expect(d.getAttribute('tabindex')).toBe('-1')

    // Focus B (index 1), then remove B -> focus moves to C (now index 1)
    const btns1 = [...root.querySelectorAll('button')]
    btns1[1]!.focus()
    bubbled.length = 0
    btns1[1]!.remove()
    await flushMutations()
    expect(document.activeElement).toBe(btns1[2])
    expect(btns1[2]!.getAttribute('tabindex')).toBe('0')
    expect(bubbled).toEqual([{ index: 1, element: btns1[2] }])

    // Move to last item D, then remove D -> focus moves to nearest previous neighbour C
    press(btns1[2]!, 'ArrowRight')
    expect(document.activeElement).toBe(d)
    d.remove()
    await flushMutations()
    expect(document.activeElement).toBe(btns1[2])

    // Disable focused item C -> focus moves to A
    btns1[2]!.disabled = true
    await flushMutations()
    expect(document.activeElement).toBe(btns1[0])
    expect(btns1[0]!.getAttribute('tabindex')).toBe('0')

    // Move focus outside, then remove A -> tabindex updates without stealing focus
    const external = createContainer('<button>External</button>').querySelector('button')!
    external.focus()
    btns1[2]!.disabled = false
    await flushMutations()
    btns1[0]!.remove()
    await flushMutations()
    expect(document.activeElement).toBe(external)
    expect(btns1[2]!.getAttribute('tabindex')).toBe('0')

    ctrl.destroy()
  })

  it('cleans up listeners and observer on destroy() and ignores subsequent calls', async () => {
    const root = createContainer('<button data-roving>A</button><button data-roving>B</button>', { dir: 'ltr' })
    const btns = [...root.querySelectorAll('button')]
    const ctrl = createRovingFocus(root)

    ctrl.destroy()
    ctrl.destroy() // idempotent

    btns[0]!.focus()
    const ev = press(btns[0]!, 'ArrowRight')
    expect(ev.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(btns[0])

    ctrl.focus(1)
    expect(document.activeElement).toBe(btns[0])

    const added = document.createElement('button')
    added.setAttribute('data-roving', '')
    root.appendChild(added)
    await flushMutations()
    ctrl.refresh()
    expect(added.getAttribute('tabindex')).toBeNull()
  })
})

describe('useRovingFocus', () => {
  it('manages focus on a template ref, reacts to option changes, and cleans up on unmount', async () => {
    const orientation = ref<RovingFocusOptions['orientation']>('horizontal')
    let api!: ReturnType<typeof useRovingFocus>
    const Comp = defineComponent({
      setup() {
        const list = ref<HTMLElement | null>(null)
        api = useRovingFocus(list, () => ({ orientation: orientation.value }))
        return () => h('div', { ref: list, dir: 'rtl' }, [
          h('button', { 'data-roving': '' }, 'أول'),
          h('button', { 'data-roving': '' }, 'ثانٍ'),
          h('button', { 'data-roving': '' }, 'ثالث'),
        ])
      },
    })

    const wrapper = mount(Comp, { attachTo: document.body })
    await nextTick()
    const btns = wrapper.findAll('button').map(w => w.element)
    expect(btns.map(b => b.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])

    api.focus(1)
    expect(document.activeElement).toBe(btns[1])

    // ArrowLeft moves forward in RTL
    press(btns[1]!, 'ArrowLeft')
    expect(document.activeElement).toBe(btns[2])

    // Switch orientation reactively to vertical
    orientation.value = 'vertical'
    await nextTick()
    expect(press(btns[2]!, 'ArrowLeft').defaultPrevented).toBe(false)
    press(btns[2]!, 'ArrowDown')
    expect(document.activeElement).toBe(btns[0])

    api.refresh()
    wrapper.unmount()

    // Listeners are torn down after unmount
    expect(press(btns[0]!, 'ArrowDown').defaultPrevented).toBe(false)
    api.destroy()
  })
})

describe('v-roving directive', () => {
  it('registers by default on createRtl(), respects registerGlobals, and preserves an existing directive', () => {
    expect(rovingDirective).toBe(vRoving)

    const noGlobals = createApp({}).use(createRtl({ registerGlobals: false, syncDocument: false }))
    expect(noGlobals.directive('roving')).toBeUndefined()

    const custom = {}
    const preserved = createApp({}).directive('roving', custom).use(createRtl({ syncDocument: false }))
    expect(preserved.directive('roving')).toBe(custom)

    const fresh = createApp({}).use(createRtl({ syncDocument: false }))
    expect(fresh.directive('roving')).toBe(vRoving)
  })

  it('works bare and with reactive options, updates on re-render, and cleans up on unmount', async () => {
    const opts = ref<RovingFocusOptions>({ orientation: 'horizontal' })
    const items = ref(['الأول', 'الثاني'])
    const wrapper = mount({
      setup: () => ({ opts, items }),
      template: `
        <div v-roving="opts" dir="rtl">
          <button v-for="label in items" :key="label" data-roving>{{ label }}</button>
        </div>
      `,
    }, {
      attachTo: document.body,
      global: { directives: { roving: vRoving } },
    })

    let btns = wrapper.findAll('button').map(w => w.element)
    expect(btns.map(b => b.getAttribute('tabindex'))).toEqual(['0', '-1'])

    btns[0]!.focus()
    press(btns[0]!, 'ArrowLeft')
    expect(document.activeElement).toBe(btns[1])

    // Adding an item refreshes tabindex
    items.value.push('الثالث')
    await nextTick()
    btns = wrapper.findAll('button').map(w => w.element)
    expect(btns.map(b => b.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])

    // Updating options object re-attaches with the new orientation
    opts.value = { orientation: 'vertical' }
    await nextTick()
    expect(press(btns[1]!, 'ArrowLeft').defaultPrevented).toBe(false)
    press(btns[1]!, 'ArrowDown')
    expect(document.activeElement).toBe(btns[2])

    const lastEl = btns[2]!
    wrapper.unmount()
    expect(press(lastEl, 'ArrowDown').defaultPrevented).toBe(false)
  })
})
