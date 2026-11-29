// @vitest-environment ./test/environments/happy-dom.ts
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, createSSRApp, h, nextTick, ref, withDirectives } from 'vue'
import { renderToString } from 'vue/server-renderer'
import type { Direction } from '../src'
import { createRtl, useAutoDir, vAutoDir } from '../src'

const global = { directives: { 'auto-dir': vAutoDir } }
const rtlText = 'مرحبًا بالعالم'
const ltrText = 'hello@example.com'

enableAutoUnmount(afterEach)
afterEach(() => vi.restoreAllMocks())

function fire(el: Element, type: string) {
  el.dispatchEvent(new Event(type, { bubbles: true }))
}

function input(el: Element, isComposing = false) {
  el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing }))
}

describe('v-auto-dir', () => {
  it('registers globally by default, respects opt-out and preserves local registrations', () => {
    const app = createApp({}).use(createRtl({ syncDocument: false }))
    const optedOut = createApp({}).use(createRtl({ syncDocument: false, registerGlobals: false }))
    const custom = () => {}
    const customized = createApp({}).directive('auto-dir', custom).use(createRtl({ syncDocument: false }))
    expect(app.directive('auto-dir')).toBe(vAutoDir)
    expect(optedOut.directive('auto-dir')).toBeUndefined()
    expect(customized.directive('auto-dir')).toBe(custom)
  })

  it.each(['input', 'textarea'] as const)('follows the first strong character in %s without rewriting value or selection', (tag) => {
    const wrapper = mount({ template: `<${tag} v-auto-dir></${tag}>` }, { global })
    const el = wrapper.get(tag).element
    expect(el.dir).toBe('ltr')

    el.value = `١٢! ${rtlText} ${ltrText}`
    el.setSelectionRange(4, 6, 'backward')
    input(el)
    expect(el.dir).toBe('rtl')
    expect(el.value).toBe(`١٢! ${rtlText} ${ltrText}`)
    expect([el.selectionStart, el.selectionEnd, el.selectionDirection]).toEqual([4, 6, 'backward'])

    el.value = `… 12 ${ltrText} ${rtlText}`
    input(el)
    expect(el.dir).toBe('ltr')
  })

  it.each([
    [rtlText, 'ltr', 'rtl'],
    [ltrText, 'rtl', 'ltr'],
    ['', 'rtl', 'rtl'],
  ] as const)('keeps the server direction on hydration for value %j with fallback %s', async (value, fallback, dir) => {
    const root = {
      render: () => h('div', { dir: 'ltr' }, [
        withDirectives(h('input', { value }), [[vAutoDir, fallback]]),
      ]),
    }
    const host = document.createElement('div')
    host.innerHTML = await renderToString(createSSRApp(root))
    const el = host.querySelector('input')!
    expect(el.dir).toBe(dir)
    const app = createSSRApp(root)
    app.mount(host)
    try {
      await nextTick()
      expect(host.querySelector('input')).toBe(el)
      expect(el.dir).toBe(dir)
      expect(el.value).toBe(value)
    }
    finally {
      app.unmount()
    }
  })

  it('uses the nearest ancestor for empty or neutral text, unless an explicit fallback was supplied', async () => {
    const wrapper = mount({
      props: ['fallback'],
      template: `
        <main dir="rtl">
          <section dir="LTR">
            <div><input v-auto-dir="fallback"></div>
            <aside dir="invalid"><textarea v-auto-dir></textarea></aside>
          </section>
          <input id="outer" v-auto-dir>
        </main>`,
    }, { global })
    const el = wrapper.get<HTMLInputElement>('div input').element
    expect(el.dir).toBe('ltr')
    expect(wrapper.get('textarea').element.dir).toBe('ltr')
    expect(wrapper.get<HTMLInputElement>('input#outer').element.dir).toBe('rtl')
    el.value = '  ١٢, 34… 😊'
    input(el)
    expect(el.dir).toBe('ltr')
    await wrapper.setProps({ fallback: 'rtl' })
    expect(el.dir).toBe('rtl')
    el.value = ltrText
    input(el)
    expect(el.dir).toBe('ltr')
    el.value = ''
    input(el)
    expect(el.dir).toBe('rtl')
    await wrapper.setProps({ fallback: undefined })
    expect(el.dir).toBe('ltr')
  })

  it('resolves an ancestor with dir=auto using its computed direction', () => {
    const wrapper = mount({ template: '<div dir="auto" style="direction: rtl"><input v-auto-dir></div>' }, { global })
    expect(wrapper.get('input').element.dir).toBe('rtl')
  })

  it('reads contenteditable text and leaves unsupported elements unchanged', async () => {
    const text = ref(rtlText)
    const wrapper = mount({
      setup: () => ({ text }),
      template: `
        <section v-auto-dir.align dir="rtl" style="text-align: center">
          <p id="editor" v-auto-dir contenteditable><strong>{{ text }}</strong></p>
          <div id="plain" v-auto-dir contenteditable="plaintext-only">مرحبا</div>
          <p id="disabled" v-auto-dir contenteditable="false">مرحبا</p>
          <span v-auto-dir>مرحبا</span>
        </section>`,
    }, { global })
    const editor = wrapper.get<HTMLElement>('#editor').element
    const plain = wrapper.get<HTMLElement>('#plain').element
    const section = wrapper.get('section').element
    expect(section.dir).toBe('rtl')
    expect(section.style.textAlign).toBe('center')
    expect(wrapper.get('#disabled').attributes('dir')).toBeUndefined()
    expect(wrapper.get('span').attributes('dir')).toBeUndefined()
    expect(editor.dir).toBe('rtl')
    expect(plain.dir).toBe('rtl')
    plain.textContent = ltrText
    input(plain)
    expect(plain.dir).toBe('ltr')
    text.value = ltrText
    await nextTick()
    expect(editor.dir).toBe('ltr')
  })

  it('only writes inline text alignment with .align, including after a style patch', async () => {
    const wrapper = mount({
      props: ['styleValue'],
      template: '<input v-auto-dir :style="styleValue"><textarea v-auto-dir.align :style="styleValue"></textarea>',
    }, { global, props: { styleValue: { textAlign: 'center' } } })
    expect(wrapper.get('input').element.style.textAlign).toBe('center')
    expect(wrapper.get('textarea').element.style.textAlign).toBe('start')
    await wrapper.setProps({ styleValue: { textAlign: 'end' } })
    expect(wrapper.get('input').element.style.textAlign).toBe('end')
    expect(wrapper.get('textarea').element.style.textAlign).toBe('start')
  })

  it('reads the value after paste handlers finish without canceling paste', async () => {
    const wrapper = mount({ template: '<input v-auto-dir>' }, { global })
    const el = wrapper.get('input').element
    await nextTick()
    el.addEventListener('paste', () => { el.value = rtlText }, { once: true })
    const paste = new Event('paste', { bubbles: true, cancelable: true })
    expect(el.dispatchEvent(paste)).toBe(true)
    await nextTick()
    expect(el.value).toBe(rtlText)
    expect(el.dir).toBe('rtl')
  })

  it('keeps direction stable through IME input, Vue patches and paste until compositionend', async () => {
    const wrapper = mount({
      props: ['other'],
      template: '<div><input v-auto-dir>{{ other }}</div>',
    }, { global })
    const el = wrapper.get('input').element
    await nextTick()
    el.value = rtlText
    input(el, true)
    expect(el.dir).toBe('ltr')
    fire(el, 'compositionstart')
    input(el)
    fire(el, 'paste')
    await wrapper.setProps({ other: 'updated' })
    expect(el.dir).toBe('ltr')
    fire(el, 'compositionend')
    expect(el.dir).toBe('rtl')

    fire(el, 'compositionstart')
    el.value = ltrText
    input(el)
    expect(el.dir).toBe('rtl')
    fire(el, 'change') // Safari may finish composition on blur this way.
    expect(el.dir).toBe('ltr')
  })

  it.each([
    '<input v-model="model" v-auto-dir="fallback">',
    '<input v-auto-dir="fallback" v-model="model">',
    '<input v-model.lazy="model" v-auto-dir.lazy="fallback">',
    '<input v-auto-dir.lazy="fallback" v-model.lazy="model">',
  ])('reads initial and programmatically updated v-model values: %s', async (template) => {
    const model = ref(ltrText)
    const wrapper = mount({ setup: () => ({ model, fallback: 'rtl' }), template }, { global })
    const el = wrapper.get('input').element
    await nextTick()
    expect(el.value).toBe(ltrText)
    expect(el.dir).toBe('ltr')
    model.value = rtlText
    await nextTick()
    expect(el.value).toBe(rtlText)
    expect(el.dir).toBe('rtl')
    model.value = ltrText
    await nextTick()
    expect(el.dir).toBe('ltr')
    model.value = ''
    await nextTick()
    expect(el.dir).toBe('rtl')
  })

  it('defers lazy user edits until change, even if Vue rerenders before the commit', async () => {
    const model = ref('')
    const unrelated = ref(0)
    const wrapper = mount({
      setup: () => ({ model, unrelated }),
      template: '<input v-model.lazy="model" v-auto-dir.lazy :data-count="unrelated">',
    }, { attachTo: document.body, global })
    const el = wrapper.get('input').element
    el.focus()
    await nextTick()
    el.value = rtlText
    fire(el, 'compositionstart')
    input(el, true)
    fire(el, 'compositionend')
    fire(el, 'paste')
    await nextTick()
    unrelated.value++
    await nextTick()
    expect(el.value).toBe(rtlText)
    expect(el.dir).toBe('ltr')
    expect(model.value).toBe('')
    fire(el, 'change')
    expect(el.dir).toBe('rtl')
    expect(model.value).toBe(rtlText)
  })

  it('removes every listener and drops a pending paste on unmount', async () => {
    const add = vi.spyOn(HTMLInputElement.prototype, 'addEventListener')
    const app = createApp({ template: '<input v-auto-dir>' }).directive('auto-dir', vAutoDir)
    const host = document.createElement('div')
    app.mount(host)
    const el = host.querySelector('input')!
    await nextTick()
    const added = add.mock.calls.filter((_call, i) => add.mock.contexts[i] === el)
    const remove = vi.spyOn(el, 'removeEventListener')
    el.value = rtlText
    fire(el, 'paste')
    app.unmount()
    expect(added.map(([type]) => type).sort()).toEqual([
      'change', 'compositionend', 'compositionstart', 'input', 'paste',
    ])
    for (const args of added) expect(remove).toHaveBeenCalledWith(...args)
    input(el)
    fire(el, 'compositionend')
    fire(el, 'change')
    fire(el, 'paste')
    await nextTick()
    expect(el.dir).toBe('ltr')
  })
})

describe('useAutoDir', () => {
  it('computes direction from reactive text and a reactive fallback', () => {
    const text = ref<string | null>(null)
    const fallback = ref<Direction>('rtl')
    const dir = useAutoDir(text, () => fallback.value)
    expect(dir.value).toBe('rtl')
    expect(useAutoDir(text).value).toBe('ltr')
    text.value = `123 ${ltrText}`
    expect(dir.value).toBe('ltr')
    text.value = rtlText
    expect(dir.value).toBe('rtl')
    text.value = '...'
    fallback.value = 'ltr'
    expect(dir.value).toBe('ltr')
  })
})
