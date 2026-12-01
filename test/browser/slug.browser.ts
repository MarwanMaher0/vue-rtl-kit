/**
 * Real-Chromium proof for slugify and useSlug: the browser's own URL parser,
 * fragment navigation and form fields accept the slugs, and Chromium's ICU
 * normalises and classifies the same way the Node tests expect.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { slugify, useSlug } from '../../src'
import { attachHost, removeHosts } from './hosts'

const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

describe('slugify in real Chromium', () => {
  afterEach(() => {
    removeHosts()
    history.replaceState(null, '', location.pathname + location.search)
  })

  it.each([
    ['مَرْحَبًا بِالْعَالَم', undefined, 'مرحبا-بالعالم'],
    ['إصدار Vue 3.5 الجديد', undefined, 'اصدار-vue-3-5-الجديد'],
    ['مـحـمـد عَبْدُ اللَّهِ', undefined, 'محمد-عبد-الله'],
    ['ﻻ إله إلا ﷲ', undefined, 'لا-اله-الا-الله'],
    ['أخبار ٢٠٢٤ و۱۴۰۳ و2024', undefined, 'اخبار-2024-و1403-و2024'],
    ['أخبار ٢٠٢٤ و۱۴۰۳ و2024', { digits: 'native' as const }, 'اخبار-٢٠٢٤-و۱۴۰۳-و2024'],
    ['\u2067الإصدار \u20661.2.3\u2069 متاح\u2069\u200F', undefined, 'الاصدار-1-2-3-متاح'],
    ['می\u200Cخواهم', undefined, 'می-خواهم'],
    ['مرحبا 👋 بالعالم 🌍', undefined, 'مرحبا-بالعالم'],
    ['القاهرة الجديدة', { mode: 'ascii' as const }, 'alqahra-aljdyda'],
    ['Crème Brûlée', { mode: 'ascii' as const }, 'creme-brulee'],
    ['Straße ÆØÐ Þór Łódź', { mode: 'ascii' as const }, 'strasse-aeod-thor-lodz'],
    ['STRAẞE ÆØÐ', { mode: 'ascii' as const, lowercase: false }, 'STRASSE-AEOD'],
    ['لڑکے ٹھیک ہیں', { mode: 'ascii' as const }, 'lrky-thyk-hyn'],
    ['خانۀ دوست', { mode: 'ascii' as const }, 'khanh-dwst'],
    ['مح\uFC5Eمد عَبْد\uFE7E', undefined, 'محمد-عبد'],
    ['مرحبا بالعالم', { separator: ' ' }, 'مرحبا-بالعالم'],
    ['مرحبا بالعالم', { separator: '😀_\n' }, 'مرحبا_بالعالم'],
    ['Vue RTL', { separator: '\u00E9' }, 'vue\u00E9rtl'],
    ['Vue RTL', { separator: '\u00E9', mode: 'ascii' as const }, 'vue-rtl'],
    ['a\uD800b', undefined, 'a-b'],
  ])('%j gives the same slug as in Node', (title, options, slug) => {
    expect(slugify(title, options)).toBe(slug)
    expect(slugify(slugify(title, options), options)).toBe(slug)
    expect(slugify(title, options)).not.toMatch(LONE_SURROGATE)
  })

  it('survives the URL parser as one path segment and decodes back to itself', () => {
    for (const title of ['مَرْحَبًا بِالْعَالَم', 'إصدار Vue 3.5 الجديد', 'أخبار ٢٠٢٤', 'تعلّم JavaScript في ٣٠ يومًا؟ #1']) {
      const slug = slugify(title)
      const url = new URL(`/posts/${slug}`, 'https://example.com')
      const segments = url.pathname.split('/')
      expect(segments).toHaveLength(3)
      expect(decodeURIComponent(segments[2]!)).toBe(slug)
      expect(url.search).toBe('')
      expect(url.hash).toBe('')
    }
  })

  it('needs no percent-encoding at all in ascii mode', () => {
    const slug = slugify('القاهرة الجديدة ٢٠٢٤', { mode: 'ascii' })
    expect(slug).toBe('alqahra-aljdyda-2024')
    expect(encodeURIComponent(slug)).toBe(slug)
    expect(new URL(`/posts/${slug}`, 'https://example.com').pathname).toBe(`/posts/${slug}`)
  })

  it('stays one path segment whatever the separator option holds', () => {
    for (const separator of [' ', '%', '/', '?', '#', '\\', '\n', '😀', '../', '%2F', '\u00E9', '_', '.', '~', '--', 'x']) {
      for (const mode of ['unicode', 'ascii'] as const) {
        const slug = slugify('إصدار Vue 3.5 الجديد', { mode, separator })
        const url = new URL(`/posts/${slug}`, 'https://example.com')
        const segments = url.pathname.split('/')
        expect({ separator, mode, segments: segments.length }).toEqual({ separator, mode, segments: 3 })
        expect(decodeURIComponent(segments[2]!)).toBe(slug)
        expect(url.search).toBe('')
        expect(url.hash).toBe('')
        expect(slugify(slug, { mode, separator })).toBe(slug)
        if (mode === 'ascii') expect(encodeURIComponent(slug)).toBe(slug)
      }
    }
  })

  it('makes a heading id that fragment navigation and :target find', () => {
    const slug = slugify('الأسئلة الشائعة: كيف أبدأ؟')
    expect(slug).toBe('الاسئلة-الشائعة-كيف-ابدا')
    const heading = attachHost(document.createElement('h2'))
    heading.id = slug
    heading.textContent = 'الأسئلة الشائعة: كيف أبدأ؟'

    location.hash = `#${slug}`
    expect(decodeURIComponent(location.hash.slice(1))).toBe(slug)
    expect(document.querySelector(':target')).toBe(heading)
    expect(document.querySelector(`#${CSS.escape(slug)}`)).toBe(heading)
  })

  it('cuts by UTF-16 length without splitting a surrogate pair', () => {
    const letter = '\u{1DF00}'
    const word = letter.repeat(3)
    expect(slugify(word, { maxLength: 5 })).toBe(letter.repeat(2))
    expect(slugify(word, { maxLength: 3 })).toBe(letter)
    expect(slugify(word, { maxLength: 1, fallback: 'post' })).toBe('post')
  })
})

describe('useSlug in real Chromium', () => {
  afterEach(() => {
    removeHosts()
  })

  it('follows a typed title, keeps a hand-edited slug and follows again after reset', async () => {
    const Editor = defineComponent({
      setup() {
        const title = ref('')
        const { slug, setManual, reset, isManual } = useSlug(title, { fallback: 'untitled' })
        return () => h('form', { dir: 'rtl' }, [
          h('input', {
            class: 'title',
            value: title.value,
            onInput: (event: Event) => { title.value = (event.target as HTMLInputElement).value },
          }),
          h('input', {
            class: 'slug',
            dir: 'auto',
            value: slug.value,
            onChange: (event: Event) => {
              const field = event.target as HTMLInputElement
              setManual(field.value)
              field.value = slug.value
            },
          }),
          h('button', { type: 'button', class: 'reset', disabled: !isManual.value, onClick: reset }, 'اتبع العنوان'),
        ])
      },
    })
    const wrapper = mount(Editor, { attachTo: attachHost(document.createElement('div')) })
    const titleField = wrapper.get('.title').element as HTMLInputElement
    const slugField = wrapper.get('.slug').element as HTMLInputElement
    const button = wrapper.get('.reset').element as HTMLButtonElement

    const type = async (field: HTMLInputElement, value: string, event: string): Promise<void> => {
      field.value = value
      field.dispatchEvent(new Event(event, { bubbles: true }))
      await nextTick()
    }

    expect(slugField.value).toBe('untitled')
    await type(titleField, 'تعلّم Vue في ٣٠ يومًا', 'input')
    expect(slugField.value).toBe('تعلم-vue-في-30-يوما')
    expect(button.disabled).toBe(true)

    await type(slugField, '  دليل Vue للمبتدئين  ', 'change')
    expect(slugField.value).toBe('دليل-vue-للمبتدئين')
    expect(button.disabled).toBe(false)

    // The same slug typed another way changes no ref, so nothing re-renders:
    // the handler itself has to write the cleaned value back into the field.
    await type(slugField, 'دَلِيل Vue للمبتدئين!', 'change')
    expect(slugField.value).toBe('دليل-vue-للمبتدئين')

    await type(titleField, 'عنوان آخر', 'input')
    expect(slugField.value).toBe('دليل-vue-للمبتدئين')

    button.click()
    await nextTick()
    expect(slugField.value).toBe('عنوان-اخر')
    expect(button.disabled).toBe(true)
    wrapper.unmount()
  })
})
