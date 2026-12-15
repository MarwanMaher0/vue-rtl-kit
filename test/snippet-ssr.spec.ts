// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

const RLM = '\u200F'
const DOTS = `${RLM}…${RLM}`
const ARTICLE = 'في يوم من الأيام ذهب مُحَمَّدٌ إلى المدرسة صباحًا مع صديقه أحمد ثم عاد إلى البيت بعد الظهر'

it('imports and builds snippets without a DOM or Intl.Segmenter', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const Segmenter = Intl.Segmenter
  // The clusters come from a regular expression, so a runtime without
  // Intl.Segmenter cuts at the same offsets as the browser.
  Reflect.deleteProperty(Intl, 'Segmenter')
  try {
    const { buildSnippet, segmentsToHtml } = await import('../src/snippet')
    const result = buildSnippet(ARTICLE, 'محمد', { radius: 3 })
    expect(result).toEqual({
      segments: [
        { text: DOTS, match: false },
        { text: 'ذهب ', match: false },
        { text: 'مُحَمَّدٌ', match: true },
        { text: ' إلى', match: false },
        { text: DOTS, match: false },
      ],
      truncatedStart: true,
      truncatedEnd: true,
      matchCount: 1,
      dir: 'rtl',
    })
    expect(segmentsToHtml(result.segments, { className: 'hit' })).toBe(`${DOTS}ذهب <mark class="hit">مُحَمَّدٌ</mark> إلى${DOTS}`)
    expect(buildSnippet('فرح 👨‍👩‍👧 فاز', 'فرح', { radius: 2, wordBoundary: false }).segments[1]).toEqual({ text: ' 👨‍👩‍👧', match: false })
  }
  finally {
    Reflect.set(Intl, 'Segmenter', Segmenter)
  }
})

it('renders useSnippet and HighlightText on the server', async () => {
  const { HighlightText, useSnippet } = await import('../src')
  const query = ref('الى')
  const html = await renderToString(createSSRApp({
    setup() {
      const snippet = useSnippet(ARTICLE, query, { radius: 0 })
      return () => h('ul', { dir: 'rtl' }, [
        h('li', { 'dir': snippet.value.dir, 'data-count': snippet.value.matchCount }, snippet.value.segments.map(
          segment => (segment.match ? h('mark', segment.text) : segment.text),
        )),
        h('li', [h(HighlightText, { text: ARTICLE, query: query.value, radius: 0, markClass: 'hit' })]),
        h('li', [h(HighlightText, { text: '<b>نص</b> قصير', query: 'نص' })]),
      ])
    },
  }))
  const excerpt = (open: string): string => `${DOTS}${open}إلى</mark> ${DOTS} ${open}إلى</mark>${DOTS}`
  expect(html).toBe(
    `<ul dir="rtl"><li dir="rtl" data-count="2">${excerpt('<mark>')}</li>`
    + `<li><span dir="rtl">${excerpt('<mark class="hit">')}</span></li>`
    + '<li><span dir="ltr">&lt;b&gt;<mark>نص</mark>&lt;/b&gt; قصير</span></li></ul>',
  )
})

it('is exported from the package entry during SSR', async () => {
  const entry = await import('../src')
  expect(typeof entry.buildSnippet).toBe('function')
  expect(typeof entry.segmentsToHtml).toBe('function')
  expect(typeof entry.useSnippet).toBe('function')
  expect(entry.HighlightText.name).toBe('HighlightText')
})
