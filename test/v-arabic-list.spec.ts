import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Ref } from 'vue'
import { createApp, defineComponent, h, nextTick, ref, withDirectives } from 'vue'
import { mount } from '@vue/test-utils'
import type { ArabicListDirectiveValue } from '../src'
import { arabicListDirective, createRtl, listMarker, vArabicList } from '../src'

const global = { directives: { 'arabic-list': vArabicList } }
const MARKER = '[data-arabic-list-marker]'
const RLI = '\u2067'
const PDI = '\u2069'
const SHEET = 'style[data-vue-rtl-kit-list-markers]'

function markers(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll('ol > li').map(item => item.find(MARKER).text())
}

function reactiveList(options: { items: Ref<string[]>; value: Ref<ArabicListDirectiveValue>; start: string[]; reversed: boolean[] }) {
  return defineComponent({
    setup: () => () => withDirectives(
      h('ol', { dir: 'rtl', ...(options.reversed.length ? { reversed: '' } : {}), start: options.start[0] }, [
        ...options.items.value.map(item => h('li', { key: item }, [h('b', item)])),
      ]),
      [[vArabicList, options.value.value]],
    ),
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('v-arabic-list without @counter-style', () => {
  // jsdom has no CSSCounterStyleRule, as in browsers without @counter-style.
  it('writes explicit abjad markers before the text and hides the native ones', () => {
    const wrapper = mount({ template: '<ol v-arabic-list dir="rtl"><li>أول</li><li>ثانٍ</li><li>ثالث</li></ol>' }, { global })
    const list = wrapper.get('ol').element
    expect(list.style.listStyleType).toBe('none')
    expect(markers(wrapper)).toEqual([listMarker(1, 'abjad'), listMarker(2, 'abjad'), listMarker(3, 'abjad')])
    expect(markers(wrapper)[0]).toBe(`${RLI}ا-${PDI}`)
    // The marker is the first child, so in RTL it reads before the item.
    const item = wrapper.get('li').element
    expect(item.firstChild).toBe(wrapper.get('li').find(MARKER).element)
    expect(item.style.paddingInlineStart).toBe('2.5em')
    expect(item.style.textIndent).toBe('-2.5em')
    expect(wrapper.get('li').text()).toBe(`${RLI}ا-${PDI}أول`)
    expect(document.querySelector(SHEET)).toBeNull()
    wrapper.unmount()
  })

  it('honours start and reversed', () => {
    const wrapper = mount({ template: '<ol v-arabic-list="{ style: \'hijai\', suffix: \')\' }" start="7"><li v-for="n in 3" :key="n">{{ n }}</li></ol>' }, { global })
    expect(markers(wrapper)).toEqual([listMarker(7, 'hijai', ')'), listMarker(8, 'hijai', ')'), listMarker(9, 'hijai', ')')])
    wrapper.unmount()

    const down = mount({ template: '<ol v-arabic-list reversed><li>a</li><li>b</li><li>c</li><li>d</li></ol>' }, { global })
    expect(markers(down)).toEqual([listMarker(4, 'abjad'), listMarker(3, 'abjad'), listMarker(2, 'abjad'), listMarker(1, 'abjad')])
    down.unmount()

    const fromTen = mount({ template: '<ol v-arabic-list="\'latin\'" reversed start="10"><li>a</li><li>b</li></ol>' }, { global })
    expect(markers(fromTen)).toEqual([listMarker(10, 'latin'), listMarker(9, 'latin')])
    fromTen.unmount()

    // The DOM reflects `start="abc"` as the long 0.
    const invalid = mount({ template: '<ol v-arabic-list start="abc" reversed><li>a</li><li>b</li></ol>' }, { global })
    expect(markers(invalid)).toEqual([listMarker(0, 'abjad'), listMarker(-1, 'abjad')])
    invalid.unmount()
  })

  it('numbers only direct items and follows reactive items, options, start and reversed', async () => {
    const items = ref(['أ', 'ب', 'ج'])
    const value = ref<ArabicListDirectiveValue>({ style: 'abjad' })
    const start = ['5']
    const reversed: boolean[] = []
    const wrapper = mount(reactiveList({ items, value, start, reversed }), { global })
    expect(markers(wrapper)).toEqual(['ه', 'و', 'ز'].map(letter => `${RLI}${letter}-${PDI}`))
    expect(wrapper.get('ol').findAll('li').length).toBe(3)
    expect(wrapper.get('b').element.previousElementSibling).toBe(wrapper.get('li').find(MARKER).element)

    // Items are keyed and reordered; each keeps one marker carrying its own value.
    items.value = ['ج', 'أ', 'ب', 'د']
    value.value = 'latin'
    await nextTick()
    expect(markers(wrapper)).toEqual([listMarker(5, 'latin'), listMarker(6, 'latin'), listMarker(7, 'latin'), listMarker(8, 'latin')])
    expect(wrapper.get('ol').element.style.listStyleType).toBe('none')
    expect(wrapper.findAll('b').map(bold => bold.text())).toEqual(['ج', 'أ', 'ب', 'د'])

    start[0] = '6'
    reversed.push(true)
    value.value = { style: 'hijai', suffix: '.' }
    await nextTick()
    expect(markers(wrapper)).toEqual([listMarker(6, 'hijai', '.'), listMarker(5, 'hijai', '.'), listMarker(4, 'hijai', '.'), listMarker(3, 'hijai', '.')])
    expect(wrapper.get('ol').element.hasAttribute('reversed')).toBe(true)
    wrapper.unmount()
  })

  it('ignores elements that are not lists', () => {
    const wrapper = mount({ template: '<ul v-arabic-list><li>a</li></ul><div v-arabic-list><ol><li>b</li></ol></div>' }, { global })
    expect(wrapper.find(MARKER).exists()).toBe(false)
    expect(wrapper.get('ul').element.getAttribute('style')).toBeNull()
    wrapper.unmount()
  })
})

describe('v-arabic-list with @counter-style', () => {
  // A browser with @counter-style has CSSCounterStyleRule; stub it to pick that path.
  it('names an injected counter style instead of writing markers', () => {
    vi.stubGlobal('CSSCounterStyleRule', class {})
    const wrapper = mount({ template: '<div dir="rtl"><ol v-arabic-list><li>أول</li></ol><ol v-arabic-list="{ style: \'hijai\', suffix: \')\' }" style="padding-inline-start: 3em"><li>أول</li></ol><ol v-arabic-list="\'latin\'"><li>أول</li></ol></div>' }, { global })
    const [first, second, third] = wrapper.findAll('ol').map(list => list.element)
    expect(first!.style.listStyleType).toBe('vue-rtl-kit-abjad')
    expect(second!.style.listStyleType).toBe('vue-rtl-kit-hijai-paren')
    // jsdom computes no padding; the browser test covers the space reserved for markers.
    expect(second!.style.paddingInlineStart).toBe('3em')
    expect(third!.style.listStyleType).toBe('vue-rtl-kit-latin')
    expect(wrapper.find(MARKER).exists()).toBe(false)

    const sheet = document.querySelector(SHEET)!
    const rules = sheet.textContent!.split('\n@counter-style ').map(rule => rule.slice(rule.indexOf('{')).replace(/\s+/g, ' '))
    expect(sheet.textContent!.match(/^@counter-style/gm)).toHaveLength(3)
    expect(rules[0]).toContain('{ system: additive; additive-symbols: 1000 "غ"')
    expect(rules[0]).toContain('suffix: "- ";')
    expect(rules[1]).toContain('{ system: alphabetic;')
    expect(rules[1]).toContain('suffix: ") ";')
    expect(rules[2]).toContain('{ system: extends decimal;')
    wrapper.unmount()
  })

  it('shares one stylesheet between lists and writes each rule once', async () => {
    vi.stubGlobal('CSSCounterStyleRule', class {})
    const value = ref<ArabicListDirectiveValue>(undefined)
    const items = ref(['a'])
    const wrapper = mount(reactiveList({ items, value, start: [], reversed: [] }), { global })
    const sheet = document.querySelector(SHEET)!
    expect(document.querySelectorAll(SHEET)).toHaveLength(1)
    value.value = { style: 'arabic-indic', suffix: 'none' }
    await nextTick()
    // One more rule for the new style, and the first rule is not written again.
    expect(sheet.textContent!.match(/^@counter-style/gm)).toHaveLength(4)
    expect(sheet.textContent!.match(/^@counter-style vue-rtl-kit-abjad\b/gm)).toHaveLength(1)
    expect(document.querySelectorAll(SHEET)).toHaveLength(1)
    expect(wrapper.get('ol').element.style.listStyleType).toBe('vue-rtl-kit-arabic-indic-none')
    wrapper.unmount()
  })
})

describe('v-arabic-list registration', () => {
  it('registers by default, respects registerGlobals, and preserves an existing directive', () => {
    for (const registerGlobals of [undefined, false]) {
      const app = createApp({})
      const rtl = createRtl({ registerGlobals, syncDocument: false })
      if (registerGlobals === false) app.directive('arabic-list', arabicListDirective)
      app.use(rtl)
      expect(app.directive('arabic-list')).toBe(registerGlobals === false ? arabicListDirective : vArabicList)
      rtl.dispose()
    }
  })
})
