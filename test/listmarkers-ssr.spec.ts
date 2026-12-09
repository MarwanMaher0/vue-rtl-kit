// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, withDirectives } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { alphabetLetters, createRtl, vArabicList } from '../src'

it('imports the list marker helpers without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { counterStyleCss, fromAbjad, listMarker, toAbjad } = await import('../src')
  expect(toAbjad(1446)).toBe('غتمو')
  expect(fromAbjad('غتمو')).toBe(1446)
  expect(listMarker(30, 'hijai', 'none')).toBe('\u2067اب\u2069')
  expect(counterStyleCss('ssr-list', 'abjad')).toContain('@counter-style ssr-list')
})

it('names the counter style in server HTML and registers the directive with createRtl', async () => {
  const app = createSSRApp({
    setup() {
      return () => h('div', [
        withDirectives(h('ol', { start: 3 }, [h('li', 'بند')]), [[vArabicList]]),
        withDirectives(h('ol', { reversed: '' }, [h('li', 'بند')]), [[vArabicList, { style: 'hijai', suffix: ')' }]]),
      ])
    },
  })
  app.use(createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar', syncDocument: false }))
  // No marker elements and no stylesheet on the server: only the counter style name.
  expect(await renderToString(app)).toBe(
    '<div><ol start="3" style="list-style-type:vue-rtl-kit-abjad;"><li>بند</li></ol>'
    + '<ol reversed style="list-style-type:vue-rtl-kit-hijai-paren;"><li>بند</li></ol></div>',
  )
})

it('matches the hijai letters the alphabet index exports', async () => {
  const { listMarker } = await import('../src')
  const letters = alphabetLetters('hijai')
  // The letters after 28 continue from the same alphabet.
  expect(listMarker(29, 'hijai', 'none')).toBe(`\u2067${letters[0]}${letters[0]}\u2069`)
})
