// @vitest-environment node
/**
 * The plural helpers and `usePluralize` import and render on a server with no
 * `window` or `document`: they hold only computed refs and pure functions, so
 * the same count and digits are written during SSR and on the client.
 */
import { describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { formatCount, pickForm, pluralCategory, usePluralize } from '../src'
import type { PluralForms } from '../src'
import { FSI, PDI } from '../src/bidi'
import { createRtl } from '../src/core'

const FILES: PluralForms = {
  zero: 'لا ملفات',
  one: 'ملف واحد',
  two: 'ملفان',
  few: '{n} ملفات',
  many: '{n} ملفًا',
  other: '{n} ملف',
}

describe('plural helpers during SSR', () => {
  it('imports and runs without a DOM', () => {
    expect(typeof document).toBe('undefined')
    expect(pluralCategory(11, 'ar')).toBe('many')
    expect(pickForm(2, FILES, 'ar')).toBe('ملفان')
    expect(formatCount(11, FILES, { locale: 'ar-EG' })).toBe(`${FSI}١١${PDI} ملفًا`)
  })

  it('renders usePluralize with the root locale and numbering system', async () => {
    const rtl = createRtl({
      locales: ['ar', 'en'],
      defaultLocale: 'ar',
      numberingSystem: 'arab',
    })
    const app = createSSRApp(defineComponent({
      setup() {
        const plural = usePluralize(FILES)
        const count = ref(11)
        return () => h('p', { dir: 'rtl', lang: 'ar' }, plural(count.value))
      },
    }))
    app.use(rtl)
    try {
      expect(await renderToString(app)).toBe(`<p dir="rtl" lang="ar">${FSI}١١${PDI} ملفًا</p>`)
    }
    finally {
      rtl.dispose()
    }
  })

  it('renders a provider-scoped locale on the server', async () => {
    const rtl = createRtl({
      locales: ['ar', 'en'],
      defaultLocale: 'en',
      numberingSystem: { 'ar-EG': 'arab', en: 'latn' },
    })
    const app = createSSRApp(defineComponent({
      setup() {
        return () => h('div', { dir: 'rtl', lang: 'ar-EG' }, [
          h('span', formatCount(3, FILES, { locale: 'ar-EG', numberingSystem: 'arab' })),
          h('span', pickForm(3, FILES, 'ar-EG')),
        ])
      },
    }))
    app.use(rtl)
    try {
      expect(await renderToString(app)).toBe(`<div dir="rtl" lang="ar-EG"><span>${FSI}٣${PDI} ملفات</span><span>{n} ملفات</span></div>`)
    }
    finally {
      rtl.dispose()
    }
  })
})
