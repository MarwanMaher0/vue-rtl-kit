import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { LRM, RLM } from '../src/bidi'
import { HighlightText } from '../src/components/HighlightText'
import { buildSnippet } from '../src/snippet'

const DOTS = `${RLM}…${RLM}`
const ARTICLE = 'في يوم من الأيام ذهب مُحَمَّدٌ إلى المدرسة صباحًا مع صديقه أحمد ثم عاد إلى البيت بعد الظهر'

function nodes(element: Element): { type: 'text' | 'mark', text: string }[] {
  return [...element.childNodes].map(node => ({
    type: node.nodeType === 3 ? 'text' : (node as Element).tagName.toLowerCase() as 'mark',
    text: node.textContent ?? '',
  }))
}

describe('HighlightText component', () => {
  it('renders matches as <mark> elements and the rest as text nodes', () => {
    const wrapper = mount(HighlightText, { props: { text: ARTICLE, query: 'محمد', radius: 3 } })
    const root = wrapper.element as HTMLElement
    expect(root.tagName).toBe('SPAN')
    expect(root.getAttribute('dir')).toBe('rtl')
    expect(nodes(root)).toEqual([
      { type: 'text', text: `${DOTS}ذهب ` },
      { type: 'mark', text: 'مُحَمَّدٌ' },
      { type: 'text', text: ` إلى${DOTS}` },
    ])
    // Only <mark> elements, each with one text node and no attributes.
    expect([...root.querySelectorAll('*')].map(element => element.tagName)).toEqual(['MARK'])
    const mark = root.querySelector('mark')!
    expect(mark.attributes).toHaveLength(0)
    expect(mark.childNodes).toHaveLength(1)
    expect(mark.firstChild!.nodeType).toBe(3)
  })

  it('shows the same text as buildSnippet', () => {
    for (const query of ['محمد', 'الى', ['احمد', 'البيت'], 'غير موجود', '']) {
      const wrapper = mount(HighlightText, { props: { text: ARTICLE, query, radius: 6, maxMatches: 2 } })
      const expected = buildSnippet(ARTICLE, query, { radius: 6, maxMatches: 2 })
      expect(wrapper.element.textContent).toBe(expected.segments.map(segment => segment.text).join(''))
      expect(wrapper.findAll('mark').map(mark => mark.element.textContent))
        .toEqual(expected.segments.filter(segment => segment.match).map(segment => segment.text))
    }
  })

  it('never parses text or queries as HTML', () => {
    const text = 'قبل <img src=x onerror="window.__pwned = true"> <b>غامق</b> &amp; بعد'
    const wrapper = mount(HighlightText, { props: { text, query: ['<img', '<b>'] } })
    const root = wrapper.element
    expect(root.querySelector('img')).toBeNull()
    expect(root.querySelector('b')).toBeNull()
    expect(root.textContent).toBe(text)
    expect(wrapper.findAll('mark').map(mark => mark.element.textContent)).toEqual(['<img', '<b>'])
    expect(root.innerHTML).toContain('&lt;img')
    expect(root.innerHTML).toContain('&amp;amp;')
    expect((window as unknown as { __pwned?: boolean }).__pwned).toBeUndefined()
  })

  it('follows prop changes', async () => {
    const wrapper = mount(HighlightText, { props: { text: ARTICLE, query: 'محمد', radius: 0 } })
    expect(wrapper.findAll('mark').map(mark => mark.text())).toEqual(['مُحَمَّدٌ'])

    await wrapper.setProps({ query: ['احمد', 'البيت'] })
    expect(wrapper.findAll('mark').map(mark => mark.text())).toEqual(['أحمد', 'البيت'])
    expect(nodes(wrapper.element)).toEqual([
      { type: 'text', text: DOTS },
      { type: 'mark', text: 'أحمد' },
      { type: 'text', text: ` ${DOTS} ` },
      { type: 'mark', text: 'البيت' },
      { type: 'text', text: DOTS },
    ])

    await wrapper.setProps({ text: 'The quick brown fox jumps over the lazy dog', query: 'FOX' })
    expect(wrapper.attributes('dir')).toBe('ltr')
    expect(nodes(wrapper.element)).toEqual([
      { type: 'text', text: `${LRM}…${LRM}` },
      { type: 'mark', text: 'fox' },
      { type: 'text', text: `${LRM}…${LRM}` },
    ])

    await wrapper.setProps({ query: '' })
    expect(wrapper.find('mark').exists()).toBe(false)
  })

  it('passes every snippet option through', () => {
    const wrapper = mount(HighlightText, {
      props: {
        text: 'جاءت فاطمة ثم فاطمه ثم فاطمة مرة أخرى إلى هنا',
        query: 'فاطمه',
        radius: 2,
        maxMatches: 2,
        ellipsis: '...',
        wordBoundary: false,
        search: { taMarbuta: false },
      },
    })
    // With taMarbuta off only the heh spelling matches, once.
    expect(nodes(wrapper.element)).toEqual([
      { type: 'text', text: `${RLM}...${RLM}م ` },
      { type: 'mark', text: 'فاطمه' },
      { type: 'text', text: ` ث${RLM}...${RLM}` },
    ])
  })

  it('highlights inside the whole text with radius Infinity', () => {
    const wrapper = mount(HighlightText, { props: { text: ARTICLE, query: 'الى', radius: Infinity, maxMatches: Infinity } })
    expect(wrapper.element.textContent).toBe(ARTICLE)
    expect(wrapper.findAll('mark')).toHaveLength(2)
  })

  it('renders another root element, a mark class and fallthrough attributes', () => {
    const wrapper = mount(HighlightText, {
      props: { text: ARTICLE, query: 'محمد', radius: 0, as: 'p', markClass: 'hit hit--strong' },
      attrs: { 'class': 'result', 'data-id': '7', 'lang': 'ar' },
    })
    const root = wrapper.element as HTMLElement
    expect(root.tagName).toBe('P')
    expect(root.className).toBe('result')
    expect(root.dataset.id).toBe('7')
    expect(root.lang).toBe('ar')
    expect(root.getAttribute('dir')).toBe('rtl')
    expect(root.querySelector('mark')!.className).toBe('hit hit--strong')

    // An explicit dir wins over the detected one.
    const forced = mount(HighlightText, { props: { text: ARTICLE, query: 'محمد' }, attrs: { dir: 'auto' } })
    expect(forced.attributes('dir')).toBe('auto')
  })

  it('renders an empty root for empty text and with no props', () => {
    const empty = mount(HighlightText, { props: { text: '', query: 'محمد' } })
    expect(empty.element.childNodes).toHaveLength(0)
    expect(empty.attributes('dir')).toBe('ltr')
    const bare = mount(HighlightText)
    expect(bare.element.outerHTML).toBe('<span dir="ltr"></span>')
  })

  it('renders the same markup on the server and hydrates it without a mismatch', async () => {
    const Results = defineComponent({
      setup() {
        const query = ref('الى')
        return () => h('ul', { dir: 'rtl' }, [
          h('li', [h(HighlightText, { text: ARTICLE, query: query.value, radius: 4 })]),
          h('button', { onClick: () => { query.value = 'محمد' } }, 'تغيير'),
        ])
      },
    })
    const html = await renderToString(createSSRApp(Results))
    expect(html).toBe(
      `<ul dir="rtl"><li><span dir="rtl">${DOTS}مُحَمَّدٌ <mark>إلى</mark> المدرسة ${DOTS} عاد <mark>إلى</mark> البيت${DOTS}</span></li><button>تغيير</button></ul>`,
    )
    expect(html).not.toContain('<!--')

    const host = document.createElement('div')
    host.innerHTML = html
    document.body.appendChild(host)
    const serverMark = host.querySelector('mark')
    const warnings: unknown[] = []
    const app = createSSRApp(Results)
    app.config.warnHandler = message => warnings.push(message)
    app.mount(host)
    try {
      await nextTick()
      expect(warnings).toEqual([])
      // Hydration reused the server nodes.
      expect(host.querySelector('mark')).toBe(serverMark)
      expect(host.querySelectorAll('mark')).toHaveLength(2)

      host.querySelector('button')!.click()
      await nextTick()
      expect([...host.querySelectorAll('mark')].map(mark => mark.textContent)).toEqual(['مُحَمَّدٌ'])
      expect(host.querySelector('span')!.textContent).toBe(`${DOTS}ذهب مُحَمَّدٌ إلى${DOTS}`)
    }
    finally {
      app.unmount()
      host.remove()
    }
  })
})
