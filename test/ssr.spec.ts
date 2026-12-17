// @vitest-environment node
/**
 * These run with no `window` and no `document`. Anything that reaches for the
 * DOM at import time, at `createRtl()` time, or during render fails here - which
 * is the point: an RTL app that only gets its direction after hydration shows a
 * frame of LTR first, and that frame is very visible.
 */
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, ref, withDirectives } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { BidiText, RtlProvider } from '../src/components'
import { useDirection, useRtl } from '../src/composables/useDirection'
import { useFormat } from '../src/composables/useFormat'
import { useInlineScroll } from '../src/composables/useInlineScroll'
import { addBusinessDays, amountToArabicWords, businessDaysBetween, checkVatConsistency, compareText, copyText, createRovingFocus, decodeZatcaQr, digitsDirective, encodeZatcaQr, formatAddress, formatAddressText, formatIban, formatNationalId, formatOrdinal, formatWhileTyping, getFirstDayOfWeek, getWeekend, isBusinessDay, isWeekend, nextBusinessDay, normalizeIban, normalizeNationalId, normalizeNumericInput, numberToArabicWords, parseNationalId, parseSaudiShortAddress, previousBusinessDay, resolvePlacement, romanizeArabic, rovingDirective, sanitizeOnCopy, slugify, sortByLocale, toLogicalPlacement, useAddress, useArabicWords, useAutoDir, useBusinessDays, useIban, useLogicalPlacement, useNationalId, useNumberInput, useRomanize, useRovingFocus, useSlug, useZatcaQr, validateIban, validateNationalId, validatePostalCode, validateVatNumber, vAutoDir, vCopy, vDigits, vRoving } from '../src'
import { useLogicalStyles } from '../src/composables/useLogicalStyles'
import { createRtl } from '../src/core'
import { vRtl } from '../src/directives/vRtl'
import { isClient, isServer } from '../src/env'
import { LRI, PDI, isolateRuns } from '../src/bidi'
import { logicalArrow } from '../src/logical'
import {
  getScrollInline,
  getScrollInlineMax,
  scrollByInline,
  scrollInlineEdges,
  scrollToInline,
} from '../src/scroll'
import { findSearchMatches, foldSearchText, matchesSearch } from '../src/search'
import { truncateText } from '../src/truncate'
import { formatDuration } from '../src/duration'
import { formatFileSize } from '../src/filesize'
import { formatDateRange, formatNumberRange, formatPlural } from '../src/format'
import { formatPhone, normalizePhone, validatePhone } from '../src/phone'

describe('SSR environment', () => {
  it('reports a server environment', () => {
    expect(typeof document).toBe('undefined')
    expect(isClient).toBe(false)
    expect(isServer).toBe(true)
  })

  it('creates the store without touching the DOM', () => {
    const rtl = createRtl({ locales: ['ar'], defaultLocale: 'ar' })
    expect(rtl.dir.value).toBe('rtl')
    expect(rtl.htmlAttrs()).toEqual({ dir: 'rtl', lang: 'ar' })
    rtl.dispose()
  })

  it('survives a direction change with no document', () => {
    const rtl = createRtl({ dir: 'ltr' })
    expect(() => rtl.toggleDirection()).not.toThrow()
    expect(rtl.dir.value).toBe('rtl')
    rtl.dispose()
  })

  it('renders the direction into the server HTML', async () => {
    const rtl = createRtl({ locales: ['ar'], defaultLocale: 'ar' })
    const app = createSSRApp(
      defineComponent({
        setup() {
          const { dir, startSide } = useDirection()
          return () => h('main', { dir: dir.value }, startSide.value)
        },
      }),
    )
    app.use(rtl)
    expect(await renderToString(app)).toBe('<main dir="rtl">right</main>')
    rtl.dispose()
  })

  it('renders BidiText isolates on the server and strips embedded bidi controls', async () => {
    const app = createSSRApp(
      defineComponent({
        render: () => h(BidiText, { text: 'آخر تحديث \u202E12-05-2024\u202C', dir: 'rtl', as: 'p' }),
      }),
    )
    const html = await renderToString(app)
    expect(html).toContain('<bdi dir="ltr">12-05-2024</bdi>')
    expect(html).not.toMatch(/\p{Bidi_Control}/u)
  })

  it('renders RtlProvider scopes on the server', async () => {
    const app = createSSRApp(
      defineComponent({
        render: () => h(RtlProvider, { dir: 'ltr', tag: 'pre' }, () => 'npm i vue-rtl-kit'),
      }),
    )
    const html = await renderToString(app)
    expect(html).toContain('dir="ltr"')
    expect(html).toContain('unicode-bidi:isolate')
  })

  it('renders the v-rtl directive into the server HTML', async () => {
    const app = createSSRApp(
      defineComponent({
        render: () =>
          withDirectives(h('pre', 'npm i vue-rtl-kit'), [[vRtl, undefined, 'ltr', { isolate: true }]]),
      }),
    )
    const html = await renderToString(app)
    expect(html).toContain('dir="ltr"')
    expect(html).toContain('unicode-bidi:isolate')
  })

  it('imports the clipboard helpers without a DOM, fails a server-side copy, and renders v-copy unchanged', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(typeof sanitizeOnCopy).toBe('function')
    await expect(copyText('طلب INV-42')).resolves.toBe(false)
    await expect(copyText('طلب INV-42', { html: true })).resolves.toBe(false)

    const app = createSSRApp({
      render: () => withDirectives(h('button', 'نسخ'), [[vCopy, 'INV-42']]),
    })
    expect(await renderToString(app)).toBe('<button>نسخ</button>')
  })

  it('imports v-digits without a DOM and leaves the server-rendered value alone', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(vDigits).toBeDefined()
    expect(digitsDirective).toBe(vDigits)

    const app = createSSRApp({
      render: () => withDirectives(h('input', { value: '٠۱۲' }), [[vDigits]]),
    })
    expect(await renderToString(app)).toBe('<input value="٠۱۲">')
  })

  it.each([
    ['Arabic value', () => h('input', { value: '١٢٣ مرحبًا' }), undefined, 'rtl'],
    ['English value', () => h('input', { value: 'hello@example.com' }), 'rtl', 'ltr'],
    ['empty value with a binding', () => h('input', { value: '' }), 'rtl', 'rtl'],
    ['empty value without a binding', () => h('input', { value: '' }), undefined, 'ltr'],
    ['neutral value', () => h('input', { value: '١٢٣…' }), 'rtl', 'rtl'],
    ['Arabic modelValue', () => h('input', { modelValue: 'مرحبًا' }), 'ltr', 'rtl'],
    ['textarea text', () => h('textarea', 'مرحبًا'), undefined, 'rtl'],
    ['contenteditable text', () => h('p', { contenteditable: '' }, 'مرحبًا'), 'ltr', 'rtl'],
  ] as const)('renders the v-auto-dir direction for %s on the server', async (_label, field, fallback, expected) => {
    const app = createSSRApp({ render: () => withDirectives(field(), [[vAutoDir, fallback]]) })
    expect(await renderToString(app)).toContain(` dir="${expected}"`)
  })

  it('renders v-auto-dir.align only on supported elements on the server', async () => {
    const app = createSSRApp({
      render: () => h('section', [
        withDirectives(h('textarea', 'مرحبًا'), [[vAutoDir, 'ltr', undefined, { align: true }]]),
        withDirectives(h('div', { contenteditable: false, dir: 'ltr' }), [[vAutoDir, 'rtl']]),
        withDirectives(h('span', 'مرحبًا'), [[vAutoDir, 'rtl', undefined, { align: true }]]),
      ]),
    })
    expect(await renderToString(app)).toBe('<section><textarea dir="rtl" style="text-align:start;">مرحبًا</textarea><div contenteditable="false" dir="ltr"></div><span>مرحبًا</span></section>')
  })

  it('computes the useAutoDir result from text during SSR', async () => {
    const app = createSSRApp({
      setup() {
        const text = ref('١٢٣ مرحبًا')
        const dir = useAutoDir(text, 'ltr')
        return () => h('p', { dir: dir.value }, text.value)
      },
    })
    expect(await renderToString(app)).toBe('<p dir="rtl">١٢٣ مرحبًا</p>')
  })

  it('renders Arabic ordinal words and the numeric fallback on the server', async () => {
    const locale = 'ar-SA'
    const app = createSSRApp({
      render: () => h('ul', { lang: locale, dir: 'rtl' }, [
        h('li', `الخطوة ${formatOrdinal(21, { locale, gender: 'feminine' })}`),
        h('li', `الطابق ${formatOrdinal(101, { locale, numberingSystem: 'arab' })}`),
      ]),
    })
    expect(await renderToString(app)).toBe('<ul lang="ar-SA" dir="rtl"><li>الخطوة الحادية والعشرون</li><li>الطابق الـ ١٠١</li></ul>')
  })

  it('isolates text identically on server and client', () => {
    expect(isolateRuns('تم في 12-05-2024', 'rtl')).toBe(`تم في ${LRI}12-05-2024${PDI}`)
    expect(logicalArrow('ArrowRight', 'rtl')).toBe('previous')
    expect(logicalArrow('ArrowRight', 'ltr')).toBe('next')
  })

  it('switches ltr -> rtl -> ltr across all composables, providers, and directives with no window or document', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const rtl = createRtl({
      locales: { en: 'ltr', ar: 'rtl' },
      defaultLocale: 'en',
      numberingSystem: 'latn',
      syncDocument: true,
      htmlClass: true,
    })

    const renderSnapshot = async () => {
      const app = createSSRApp(
        defineComponent({
          setup() {
            const { dir, startSide, sign } = useDirection()
            const root = useRtl()
            const { mirror, toPhysical } = useLogicalStyles()
            const fmt = useFormat()
            return () => h('div', { 'data-root': root.dir.value }, [
              h('span', { class: 'main' }, `${dir.value}:${startSide.value}:${sign.value}:${mirror(10)}:${Object.keys(toPhysical({ marginInlineStart: '4px' }))[0]}:${fmt.value.formatNumber(1000)}`),
              h(RtlProvider, { dir: 'ltr', tag: 'aside' }, () => [
                h(
                  defineComponent({
                    setup() {
                      const inner = useDirection()
                      return () => h('span', { class: 'nested' }, `${inner.dir.value}:${inner.startSide.value}`)
                    },
                  }),
                ),
              ]),
              withDirectives(h('code', 'v1.0.0'), [[vRtl, dir]]),
            ])
          },
        }),
      )
      app.use(rtl)
      return renderToString(app)
    }

    const ltrHtml = await renderSnapshot()
    expect(ltrHtml).toContain('data-root="ltr"')
    expect(ltrHtml).toContain('ltr:left:1:10:marginLeft:1,000')
    expect(ltrHtml).toContain('ltr:left')
    expect(ltrHtml).toContain('<code dir="ltr">v1.0.0</code>')

    rtl.setLocale('ar')
    const rtlHtml = await renderSnapshot()
    expect(rtlHtml).toContain('data-root="rtl"')
    expect(rtlHtml).toContain('rtl:right:-1:-10:marginRight:1,000')
    expect(rtlHtml).toContain('ltr:left')
    expect(rtlHtml).toContain('<code dir="rtl">v1.0.0</code>')

    rtl.setLocale('en')
    const backToLtrHtml = await renderSnapshot()
    expect(backToLtrHtml).toBe(ltrHtml)

    rtl.dispose()
  })

  it('isolates detached useDirection() fallback across createSSRApp renders without the plugin', async () => {
    const appOne = createSSRApp(
      defineComponent({
        setup() {
          const { dir, setDirection } = useDirection()
          setDirection('rtl')
          return () => h('main', { dir: dir.value }, dir.value)
        },
      }),
    )

    const appTwo = createSSRApp(
      defineComponent({
        setup() {
          const { dir } = useDirection()
          return () => h('main', { dir: dir.value }, dir.value)
        },
      }),
    )

    expect(await renderToString(appOne)).toBe('<main dir="rtl">rtl</main>')
    expect(await renderToString(appTwo)).toBe('<main dir="ltr">ltr</main>')
  })

  it('imports and resolves placements without window or document', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(resolvePlacement('inline-end-start', 'rtl')).toBe('left-start')
    expect(toLogicalPlacement('top-end', 'rtl')).toBe('top-start')

    const Probe = defineComponent({
      setup() {
        const anchor = ref<HTMLElement | null>(null)
        const withTarget = useLogicalPlacement('inline-start', anchor)
        const withoutTarget = useLogicalPlacement('bottom-start')
        return () => h('button', {
          ref: anchor,
          'data-anchor-placement': withTarget.value,
          'data-scope-placement': withoutTarget.value,
        }, 'مساعدة')
      },
    })
    const app = createSSRApp({ render: () => h(RtlProvider, { dir: 'rtl' }, () => h(Probe)) })
    expect(await renderToString(app)).toContain(
      '<button data-anchor-placement="right" data-scope-placement="bottom-end">مساعدة</button>',
    )
  })

  it('keeps inline scroll helpers and useInlineScroll SSR-safe with no window or document', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const stub = { scrollLeft: -120, scrollWidth: 500, clientWidth: 200 } as unknown as Element
    expect(getScrollInline(null)).toBe(0)
    expect(getScrollInline(stub)).toBe(0)
    expect(getScrollInlineMax(null)).toBe(0)
    expect(getScrollInlineMax(stub)).toBe(0)
    expect(scrollInlineEdges(null)).toEqual({ atStart: true, atEnd: true })
    expect(scrollInlineEdges(stub)).toEqual({ atStart: true, atEnd: true })
    expect(() => {
      scrollToInline(null, 50)
      scrollToInline(stub, 50, { behavior: 'smooth' })
      scrollByInline(null, 20)
      scrollByInline(stub, 20)
    }).not.toThrow()

    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' })
    const app = createSSRApp(
      defineComponent({
        setup() {
          const track = ref<HTMLElement | null>(null)
          const { offset, max, atStart, atEnd, scrollTo, scrollBy, scrollToStart, scrollToEnd } = useInlineScroll(track)
          scrollTo(100)
          scrollBy(50)
          scrollToStart()
          scrollToEnd()
          return () => h('div', { ref: track }, `${offset.value}:${max.value}:${atStart.value}:${atEnd.value}`)
        },
      }),
    )
    app.use(rtl)
    expect(await renderToString(app)).toBe('<div>0:0:true:true</div>')
    rtl.dispose()
  })

  it('folds, matches, and highlights RTL search queries on the server with no window or document', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const text = 'مرحبا مُحَمَّدٌ في القاهرة ١٢٣'
    expect(foldSearchText(text)).toBe('مرحبا محمد في القاهره 123')
    expect(matchesSearch(text, 'محمد في القاهره 123')).toBe(true)
    expect(matchesSearch(null, 'محمد')).toBe(false)
    expect(findSearchMatches(null, 'محمد')).toEqual([])

    const ranges = findSearchMatches(text, 'محمد')
    expect(ranges).toEqual([{ start: 6, end: 15 }])

    const app = createSSRApp(
      defineComponent({
        render() {
          const children: Array<string | ReturnType<typeof h>> = []
          let cursor = 0
          for (const { start, end } of ranges) {
            if (start > cursor) children.push(text.slice(cursor, start))
            children.push(h('mark', text.slice(start, end)))
            cursor = end
          }
          if (cursor < text.length) children.push(text.slice(cursor))
          return h('p', { dir: 'rtl' }, children)
        },
      }),
    )
    expect(await renderToString(app)).toBe('<p dir="rtl">مرحبا <mark>مُحَمَّدٌ</mark> في القاهرة ١٢٣</p>')
  })

  it('renders locale-aware sorted labels on the server without a DOM', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const labels = ['بَيْت ١0', 'أَحْمَد', 'بَيْت ۲', 'Alice'] as const
    expect(compareText('بَيْت ۲', 'بَيْت ١0', { locale: 'ar' })).toBeLessThan(0)
    expect(sortByLocale(labels, { locale: 'ar' })).toEqual(['أَحْمَد', 'بَيْت ۲', 'بَيْت ١0', 'Alice'])

    const rtl = createRtl({ locales: ['ar', 'en'], defaultLocale: 'ar' })
    const root = defineComponent({
      setup() {
        const fmt = useFormat()
        return () => h('ul', { dir: fmt.value.dir, lang: fmt.value.locale },
          fmt.value.sortByLocale(labels).map(label => h('li', { key: label }, label)),
        )
      },
    })

    try {
      expect(await renderToString(createSSRApp(root).use(rtl)))
        .toBe('<ul dir="rtl" lang="ar"><li>أَحْمَد</li><li>بَيْت ۲</li><li>بَيْت ١0</li><li>Alice</li></ul>')
      rtl.setLocale('en')
      expect(await renderToString(createSSRApp(root).use(rtl)))
        .toBe('<ul dir="ltr" lang="en"><li>Alice</li><li>أَحْمَد</li><li>بَيْت ۲</li><li>بَيْت ١0</li></ul>')
    }
    finally {
      rtl.dispose()
    }
  })

  it('selects Arabic plural categories on the server with no window or document', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const files = {
      zero: 'لا ملفات',
      one: 'ملف واحد',
      two: 'ملفان',
      few: '{count} ملفات',
      many: '{count} ملفًا',
      other: '{count} ملف',
    }
    expect(formatPlural(0, files, { locale: 'ar' })).toBe('لا ملفات')
    expect(formatPlural(1, files, { locale: 'ar' })).toBe('ملف واحد')
    expect(formatPlural(2, files, { locale: 'ar' })).toBe('ملفان')
    expect(formatPlural(3, files, { locale: 'ar' })).toBe('3 ملفات')
    expect(formatPlural(11, files, { locale: 'ar' })).toBe('11 ملفًا')
    expect(formatPlural(100, files, { locale: 'ar' })).toBe('100 ملف')
    expect(formatPlural(3, files, { locale: 'ar-EG' })).toBe('٣ ملفات')
    expect(formatPlural(NaN, files, { locale: 'en' })).toBe('NaN ملف')
    expect(formatPlural(1, { other: '' }, { locale: 'ar' })).toBe('')

    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar', numberingSystem: 'latn' })
    const app = createSSRApp(
      defineComponent({
        setup() {
          const { dir } = useDirection()
          const fmt = useFormat()
          return () => h('p', { dir: dir.value }, fmt.value.formatPlural(11, files))
        },
      }),
    )
    app.use(rtl)
    expect(await renderToString(app)).toBe('<p dir="rtl">11 ملفًا</p>')
    rtl.dispose()
  })

  it('renders Arabic date and price ranges on the server with no window or document', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const dateOptions = { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' } as const
    expect(formatDateRange('2024-03-03', '2024-03-05', { ...dateOptions, locale: 'ar' })).toBe('3–5 مارس 2024')
    expect(formatNumberRange(100, 250, { locale: 'ar', numberingSystem: 'latn' })).toBe('100–250')

    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar', numberingSystem: 'latn' })
    const app = createSSRApp(
      defineComponent({
        setup() {
          const { dir } = useDirection()
          const fmt = useFormat()
          return () => h('p', { dir: dir.value }, [
            fmt.value.formatDateRange('2024-03-03', '2024-03-05', dateOptions),
            ' | ',
            fmt.value.formatNumberRange(100, 250, { style: 'currency', currency: 'EGP' }),
          ].join(''))
        },
      }),
    )
    app.use(rtl)
    expect(await renderToString(app)).toBe('<p dir="rtl">3–5 مارس 2024 | \u200F100.00–250.00\u00A0ج.م.\u200F</p>')
    rtl.dispose()
  })

  it('renders bound display names on the server with no window or document', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
    const renderPicker = async () => {
      const app = createSSRApp(
        defineComponent({
          setup() {
            const { dir } = useDirection()
            const fmt = useFormat()
            return () => h(
              'p',
              { dir: dir.value },
              `${fmt.value.formatDisplayName('ar', { type: 'language' })} / ${fmt.value.formatDisplayName('EG', { type: 'region' })} / ${fmt.value.formatDisplayName('en', { type: 'language', locale: 'en' })}`,
            )
          },
        }),
      )
      app.use(rtl)
      return renderToString(app)
    }

    expect(await renderPicker()).toBe('<p dir="rtl">العربية / مصر / English</p>')
    rtl.setLocale('en')
    expect(await renderPicker()).toBe('<p dir="ltr">Arabic / Egypt / English</p>')
    rtl.dispose()
  })
})

describe('truncateText on the server', () => {
  it('truncates by grapheme clusters with no window or document', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(truncateText('مُحَمَّدٌ عَبْدُ اللَّهِ', 5)).toBe('مُحَمَّدٌ\u2026')
    expect(truncateText('مرحبا بالعالم يا أصدقاء', 8, { unit: 'word' })).toBe('مرحبا\u2026')
    expect(truncateText('שָׁלוֹם עֲלֵיכֶם', 5)).toBe('שָׁלוֹם\u2026')
  })

  it('renders an isolated truncated title inside an LTR shell on the server', async () => {
    const title = truncateText('الإصدار v1.2.3 متاح الآن للجميع', 12, { unit: 'word', isolate: true })
    const app = createSSRApp(
      defineComponent({
        setup() {
          return () => h('div', { dir: 'ltr', class: 'card' }, [h('h3', { title }, title)])
        },
      }),
    )
    const html = await renderToString(app)
    expect(html).toContain('\u2068الإصدار\u2026\u2069')
    expect(html).toContain('dir="ltr"')
  })
})

describe('formatDuration on the server', () => {
  it('formats durations with no window or document', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(formatDuration({ hours: 2, minutes: 3 }, { locale: 'ar', numberingSystem: 'latn' })).toBe('ساعتان و3 دقائق')
    expect(formatDuration({ hours: 11, minutes: 2 }, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe('١١ ساعة ودقيقتان')
    expect(formatDuration(3_723_000, { locale: 'ar-SA', numberingSystem: 'arab', style: 'digital' })).toBe('١:٠٢:٠٣')
    expect(formatDuration(0, { locale: 'fa' })).toBe('۰ ثانیه')
    expect(formatDuration({ hours: 2 }, { locale: 'he' })).toBe('שעתיים')
  })

  it('renders the same duration into the server HTML of an RTL card on every request', async () => {
    const render = () => renderToString(createSSRApp(
      defineComponent({
        setup() {
          const length = formatDuration(5_531_000, { locale: 'ar-EG', numberingSystem: 'arab', maxUnits: 2 })
          const time = formatDuration(5_531_000, { locale: 'ar-EG', numberingSystem: 'arab', style: 'digital' })
          return () => h('article', { dir: 'rtl', lang: 'ar', class: 'card' }, [
            h('p', { class: 'length' }, length),
            h('time', { class: 'time' }, time),
          ])
        },
      }),
    ))
    const html = await render()
    expect(html).toBe(
      '<article dir="rtl" lang="ar" class="card"><p class="length">ساعة و٣٢ دقيقة</p><time class="time">١:٣٢:١١</time></article>',
    )
    // The formatter cache is shared between requests and must not change the output.
    expect(await render()).toBe(html)
  })

  it('returns an empty string for invalid input in a production server render', () => {
    vi.stubEnv('NODE_ENV', 'production')
    try {
      expect(formatDuration(Number.NaN, { locale: 'ar' })).toBe('')
    }
    finally {
      vi.unstubAllEnvs()
    }
    expect(() => formatDuration(Number.NaN, { locale: 'ar' })).toThrow(TypeError)
  })
})

describe('IBAN helpers on the server', () => {
  it('imports the public helpers without a DOM and renders an isolated IBAN', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    const raw = 'bh٠٢ citi 0000 1077 1816 11'
    const iban = 'BH02CITI00001077181611'
    const display = `${LRI}BH02 CITI 0000 1077 1816 11${PDI}`
    expect(normalizeIban(raw)).toBe(iban)
    expect(validateIban(raw)).toEqual({ valid: true, iban, country: 'BH' })
    expect(formatIban(raw)).toBe(display)

    const app = createSSRApp({
      setup() {
        const field = useIban(raw)
        return () => h('p', { dir: 'rtl', 'data-country': field.country.value }, `رقم الحساب: ${field.formatted.value}`)
      },
    })
    expect(await renderToString(app)).toBe(`<p dir="rtl" data-country="BH">رقم الحساب: ${display}</p>`)
  })
})

describe('phone helpers on the server', () => {
  it('normalizes, validates, and formats phone numbers with no window or document', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    expect(normalizePhone('٠٥٠ ١٢٣ ٤٥٦٧', { defaultRegion: 'SA' })).toBe('+966501234567')
    expect(normalizePhone('0020 (0)10-1234-5678')).toBe('+201012345678')
    expect(validatePhone('۰۷۹ ۱۲۳ ۴۵۶۷', { regions: ['JO'], mobileOnly: true })).toEqual({
      valid: true,
      e164: '+962791234567',
      region: 'JO',
      type: 'mobile',
    })
    expect(formatPhone('+966501234567', { locale: 'ar-EG' })).toBe(`${LRI}+٩٦٦ ٥٠ ١٢٣ ٤٥٦٧${PDI}`)
    expect(formatPhone('+201012345678', { locale: 'ar', numberingSystem: 'latn', isolate: false })).toBe('+20 10 1234 5678')
  })

  it('renders an isolated formatted phone number into server HTML on every request', async () => {
    const render = () => renderToString(createSSRApp(
      defineComponent({
        setup() {
          const e164 = normalizePhone('٠٠٩٦٦ ٥٠ ١٢٣ ٤٥٦٧')
          const display = formatPhone(e164, { locale: 'ar-EG', numberingSystem: 'arab' })
          return () => h('p', { dir: 'rtl', lang: 'ar' }, `للتواصل: ${display}`)
        },
      }),
    ))
    const html = await render()
    expect(html).toBe(`<p dir="rtl" lang="ar">للتواصل: ${LRI}+٩٦٦ ٥٠ ١٢٣ ٤٥٦٧${PDI}</p>`)
    expect(await render()).toBe(html)
  })
})

describe('formatFileSize on the server', () => {
  it('formats file sizes with no window or document', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(formatFileSize(1_500_000, { locale: 'ar', numberingSystem: 'latn' })).toBe('1.5 ميغابايت')
    expect(formatFileSize(1_500_000, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe('١٫٥ ميغابايت')
    expect(formatFileSize(240_000, { locale: 'ar-SA', numberingSystem: 'arab' })).toBe('٢٤٠ كيلوبايت')
    expect(formatFileSize(0, { locale: 'fa' })).toBe('۰ بایت')
    expect(formatFileSize(512, { locale: 'he' })).toBe('512 בייט')
    expect(formatFileSize(BigInt(2) ** BigInt(60), { locale: 'en' })).toBe('1,152.9 petabytes')
  })

  it('renders the same upload list into the server HTML of an RTL card on every request', async () => {
    const render = () => renderToString(createSSRApp(
      defineComponent({
        setup() {
          const ar: { locale: string, numberingSystem: string } = { locale: 'ar-EG', numberingSystem: 'arab' }
          const rows = [
            { name: 'تقرير-٢٠٢٤.pdf', size: formatFileSize(1_500_000, ar) },
            { name: 'صورة.png', size: formatFileSize(240_000, ar) },
            { name: 'نسخة-احتياطية.zip', size: formatFileSize(1_572_864, { ...ar, standard: 'iec' }) },
          ]
          return () => h('article', { dir: 'rtl', lang: 'ar', class: 'card' }, [
            h('h3', 'الملفات المرفوعة'),
            h('ul', rows.map(row => h('li', [h('span', { class: 'name' }, row.name), h('span', { class: 'size' }, row.size)]))),
          ])
        },
      }),
    ))
    const html = await render()
    expect(html).toContain('<article dir="rtl" lang="ar" class="card">')
    expect(html).toContain('<span class="size">١٫٥ ميغابايت</span>')
    expect(html).toContain('<span class="size">٢٤٠ كيلوبايت</span>')
    // The IEC name keeps its LRI ... PDI isolate in the server markup.
    expect(html).toContain('<span class="size">١٫٥ \u2066MiB\u2069</span>')
    // The formatter cache is shared between requests and must not change the output.
    expect(await render()).toBe(html)
  })

  it('returns an empty string for invalid input in a production server render', () => {
    vi.stubEnv('NODE_ENV', 'production')
    try {
      expect(formatFileSize(Number.NaN, { locale: 'ar' })).toBe('')
      expect(formatFileSize(Number.POSITIVE_INFINITY, { locale: 'ar' })).toBe('')
    }
    finally {
      vi.unstubAllEnvs()
    }
    expect(() => formatFileSize(Number.NaN, { locale: 'ar' })).toThrow(TypeError)
  })
})

describe('roving focus on the server', () => {
  it('imports createRovingFocus, useRovingFocus, and vRoving without a DOM and renders SSR markup unchanged', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(rovingDirective).toBe(vRoving)

    const ctrl = createRovingFocus(null, { orientation: 'horizontal' })
    expect(() => {
      ctrl.refresh()
      ctrl.focus(0)
      ctrl.destroy()
    }).not.toThrow()

    const app = createSSRApp(
      defineComponent({
        setup() {
          const toolbar = ref<HTMLElement | null>(null)
          const roving = useRovingFocus(toolbar, { orientation: 'horizontal' })
          roving.refresh()
          roving.focus(0)
          roving.destroy()
          return () => withDirectives(
            h('div', { ref: toolbar, role: 'toolbar', dir: 'rtl' }, [
              h('button', { 'data-roving': '' }, 'نسخ'),
              h('button', { 'data-roving': '' }, 'لصق'),
            ]),
            [[vRoving]],
          )
        },
      }),
    )
    expect(await renderToString(app)).toBe('<div role="toolbar" dir="rtl"><button data-roving>نسخ</button><button data-roving>لصق</button></div>')
  })
})

describe('slugify and useSlug on the server', () => {
  it('imports slugify and useSlug and builds slugs with no window or document', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(slugify('مَرْحَبًا بِالْعَالَم')).toBe('مرحبا-بالعالم')
    expect(slugify('إصدار Vue 3.5 الجديد')).toBe('اصدار-vue-3-5-الجديد')
    expect(slugify('أخبار ٢٠٢٤ و۱۴۰۳', { digits: 'native' })).toBe('اخبار-٢٠٢٤-و۱۴۰۳')
    expect(slugify('القاهرة الجديدة', { mode: 'ascii' })).toBe('alqahra-aljdyda')
    expect(slugify(undefined as unknown as string, { fallback: 'untitled' })).toBe('untitled')

    const title = ref('مرحبا بالعالم')
    const { slug, setManual, reset, isManual } = useSlug(title)
    expect(slug.value).toBe('مرحبا-بالعالم')
    setManual('يدوي')
    title.value = 'عنوان آخر'
    expect([slug.value, isManual.value]).toEqual(['يدوي', true])
    reset()
    expect([slug.value, isManual.value]).toEqual(['عنوان-اخر', false])
  })

  it('renders a followed slug and a manual slug into server HTML', async () => {
    const app = createSSRApp(
      defineComponent({
        setup() {
          const title = ref('تعلّم Vue في ٣٠ يومًا')
          const followed = useSlug(title)
          const manual = useSlug(title, { mode: 'ascii' })
          manual.setManual('دليل المبتدئين')
          return () => h('article', [
            h('a', { href: `/posts/${followed.slug.value}` }, title.value),
            h('code', { 'data-manual': String(manual.isManual.value) }, manual.slug.value),
          ])
        },
      }),
    )
    expect(await renderToString(app)).toBe(
      '<article><a href="/posts/تعلم-vue-في-30-يوما">تعلّم Vue في ٣٠ يومًا</a><code data-manual="true">dlyl-almbtdyyn</code></article>',
    )
  })
})

describe('romanizeArabic and useRomanize on the server', () => {
  it('imports romanizeArabic and useRomanize with no window or document', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    const module = await import('../src/romanize')
    expect(Object.keys(module)).toEqual(['romanizeArabic'])
    expect(romanizeArabic('عبد العزيز', { scheme: 'icao' })).toBe('EBD ALEZYZ')
    expect(romanizeArabic('عبد العزيز')).toBe('Abd al-Aziz')
    expect(romanizeArabic('\uFDF2 ١٢')).toBe('Allah 12')

    const name = ref('مروان')
    const scheme = ref<'simple' | 'icao'>('simple')
    const latin = useRomanize(name, () => ({ scheme: scheme.value }))
    expect(latin.value).toBe('Marwan')
    scheme.value = 'icao'
    expect(latin.value).toBe('MRWAN')
  })

  it('renders the passport name into server HTML', async () => {
    const app = createSSRApp(
      defineComponent({
        setup() {
          const name = ref('فاطمة الزهراء')
          const passport = useRomanize(name, { scheme: 'icao' })
          const display = useRomanize(name)
          return () => h('dl', [h('dt', display.value), h('dd', passport.value)])
        },
      }),
    )
    expect(await renderToString(app)).toBe('<dl><dt>Fatima al-Zahra&#39;</dt><dd>FAXTTMXAH ALZHRAXE</dd></dl>')
  })
})

describe('Arabic words (tafqit) on the server', () => {
  it('imports numberToArabicWords, amountToArabicWords, and useArabicWords without a DOM and renders server HTML', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(numberToArabicWords(2025)).toBe('ألفان وخمسة وعشرون')
    expect(numberToArabicWords(21, { gender: 'feminine' })).toBe('إحدى وعشرون')
    expect(amountToArabicWords('1250.75', { currency: 'SAR' })).toBe(
      'فقط ألف ومئتان وخمسون ريالًا سعوديًا وخمس وسبعون هللةً لا غير',
    )

    const app = createSSRApp(
      defineComponent({
        setup() {
          const total = ref('12.500')
          const spelled = useArabicWords(total, { currency: 'KWD' })
          return () => h('p', { dir: 'rtl', lang: 'ar' }, spelled.value)
        },
      }),
    )
    expect(await renderToString(app)).toBe(
      '<p dir="rtl" lang="ar">فقط اثنا عشر دينارًا كويتيًا وخمسمئة فلس لا غير</p>',
    )
  })
})

describe('address helpers and useAddress on the server', () => {
  it('imports address helpers without a DOM and renders useAddress into server HTML', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(parseSaudiShortAddress('rrrd ٢٩٢٩')).toEqual({
      valid: true,
      normalized: 'RRRD2929',
      region: 'RRRD',
      digits: '2929',
    })
    expect(validatePostalCode('١١٥١١', 'EG')).toEqual({
      valid: true,
      required: true,
      normalized: '11511',
      country: 'EG',
    })
    expect(validatePostalCode('', 'AE')).toEqual({
      valid: true,
      required: false,
      normalized: '',
      country: 'AE',
      reason: 'not-required',
    })
    expect(formatAddress({ poBox: '500', postalCode: '112', city: 'مسقط' }, { country: 'OM', locale: 'ar-OM', isolate: false })).toEqual([
      'ص.ب. ٥٠٠',
      'الرمز البريدي ١١٢',
      'مسقط',
    ])
    expect(formatAddressText({ city: 'القاهرة', postalCode: '11511' }, { country: 'EG', locale: 'ar-EG', isolate: false })).toBe(
      'القاهرة\nالرمز البريدي ١١٥١١',
    )

    const rtl = createRtl({ defaultLocale: 'ar-EG', locales: { 'ar-EG': 'rtl', 'en': 'ltr' } })
    const app = createSSRApp(
      defineComponent({
        setup() {
          const { lines } = useAddress(
            { buildingNumber: '15', street: 'شارع التحرير', city: 'القاهرة', postalCode: '11511' },
            { country: 'EG', isolate: false },
          )
          return () => h('address', { dir: 'rtl', lang: 'ar-EG' }, lines.value.map(line => h('div', line)))
        },
      }),
    )
    app.use(rtl)
    const html = await renderToString(app)
    rtl.dispose()
    expect(html).toBe(
      '<address dir="rtl" lang="ar-EG"><div>١٥ شارع التحرير</div><div>القاهرة</div><div>الرمز البريدي ١١٥١١</div></address>',
    )
  })
})

describe('national ID helpers on the server', () => {
  it('imports national ID helpers and useNationalId without a DOM and renders isolated server HTML', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const raw = '٧٨٤ ١٩٩٠ ٠٠٠٠٠٠٠ ٢'
    const display = `${LRI}784-1990-0000000-2${PDI}`
    expect(normalizeNationalId(raw, 'AE')).toBe('784199000000002')
    expect(validateNationalId(raw, 'AE')).toEqual({ valid: true, normalized: '784199000000002' })
    expect(parseNationalId(raw, 'AE')).toEqual({ country: 'AE', birthYear: 1990 })
    expect(formatNationalId(raw, 'AE')).toBe(display)

    const app = createSSRApp({
      setup() {
        const field = useNationalId(raw, 'AE')
        return () => h(
          'p',
          { dir: 'rtl', lang: 'ar', 'data-valid': String(field.valid.value), 'data-year': String(field.info.value?.birthYear) },
          `رقم الهوية: ${field.formatted.value}`,
        )
      },
    })
    expect(await renderToString(app)).toBe(
      `<p dir="rtl" lang="ar" data-valid="true" data-year="1990">رقم الهوية: ${display}</p>`,
    )
  })
})

describe('workweek helpers and useBusinessDays on the server', () => {
  it('imports workweek helpers without a DOM and renders useBusinessDays into server HTML', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    expect(getWeekend('SA')).toEqual([5, 6])
    expect(getWeekend('AE')).toEqual([6, 0])
    expect(getFirstDayOfWeek('EG')).toBe(6)
    expect(isWeekend('2026-04-10', { country: 'SA', timeZone: 'Asia/Riyadh' })).toBe(true)
    expect(isBusinessDay('2026-09-23', { country: 'SA', holidays: ['2026-09-23'], timeZone: 'Asia/Riyadh' })).toBe(false)
    expect(businessDaysBetween('2026-04-05', '2026-04-12', { country: 'SA', timeZone: 'Asia/Riyadh' })).toBe(5)
    expect(nextBusinessDay('2026-04-09T09:00:00Z', { country: 'SA', timeZone: 'UTC' }).toISOString()).toBe('2026-04-12T09:00:00.000Z')
    expect(previousBusinessDay('2026-04-12T09:00:00Z', { country: 'SA', timeZone: 'UTC' }).toISOString()).toBe('2026-04-09T09:00:00.000Z')
    expect(addBusinessDays('2026-04-09T09:00:00Z', 2, { country: 'SA', timeZone: 'UTC' }).toISOString()).toBe('2026-04-13T09:00:00.000Z')

    const app = createSSRApp(
      defineComponent({
        setup() {
          const country = ref('SA')
          const { weekend, firstDayOfWeek, addBusinessDays: addDays } = useBusinessDays({
            country,
            holidays: [{ start: '2026-03-20', end: '2026-03-23' }],
            timeZone: 'UTC',
          })
          const eta = addDays('2026-03-19T12:00:00Z', 2).toISOString().slice(0, 10)
          return () =>
            h('div', {
              'dir': 'rtl',
              'lang': 'ar',
              'data-weekend': weekend.value.join(','),
              'data-first-day': String(firstDayOfWeek.value),
            }, `موعد التسليم: ${eta}`)
        },
      }),
    )
    expect(await renderToString(app)).toBe(
      '<div dir="rtl" lang="ar" data-weekend="5,6" data-first-day="0">موعد التسليم: 2026-03-25</div>',
    )
  })
})

describe('ZATCA QR helpers on the server', () => {
  it('imports the ZATCA helpers and useZatcaQr without a DOM and renders the payload into server HTML', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const reference = 'AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA=='
    expect(encodeZatcaQr({
      sellerName: 'Bobs Records',
      vatNumber: '310122393500003',
      timestamp: '2022-04-25T15:30:00Z',
      total: 1000,
      vat: 150,
    })).toBe(reference)
    expect(decodeZatcaQr(reference)).toEqual({
      sellerName: 'Bobs Records',
      vatNumber: '310122393500003',
      timestamp: '2022-04-25T15:30:00Z',
      total: '1000.00',
      vat: '150.00',
      problems: [],
    })
    expect(validateVatNumber('٣١٠١٢٢٣٩٣٥٠٠٠٠٣')).toEqual({ valid: true, normalized: '310122393500003' })
    expect(checkVatConsistency(115, 15)).toEqual({ consistent: true, expectedVat: 15, difference: 0 })

    const receipt = {
      sellerName: 'مؤسسة الرياض للتجارة',
      vatNumber: '٣١٠١٢٢٣٩٣٥٠٠٠٠٣',
      timestamp: '2024-03-10T14:45:30',
      total: '١١٥٫٠٠',
      vat: 15,
    }
    const expected = 'ASbZhdik2LPYs9ipINin2YTYsdmK2KfYtiDZhNmE2KrYrNin2LHYqQIPMzEwMTIyMzkzNTAwMDAzAxQyMDI0LTAzLTEwVDExOjQ1OjMwWgQGMTE1LjAwBQUxNS4wMA=='
    // The same bytes Node's own Buffer writes for these values.
    expect(Buffer.from(expected, 'base64').subarray(0, 2)).toEqual(Buffer.from([1, Buffer.byteLength(receipt.sellerName)]))

    const app = createSSRApp({
      setup() {
        const { payload, valid, problems } = useZatcaQr(receipt)
        return () => h(
          'figure',
          { dir: 'rtl', lang: 'ar', 'data-valid': String(valid.value), 'data-problems': String(problems.value.length) },
          h('code', { dir: 'ltr' }, payload.value),
        )
      },
    })
    expect(await renderToString(app)).toBe(
      `<figure dir="rtl" lang="ar" data-valid="true" data-problems="0"><code dir="ltr">${expected}</code></figure>`,
    )
  })

  it('needs nothing but the UTF-8 codecs every server runtime has', () => {
    // The module does its own Base64, so it must not depend on btoa, atob, or Buffer.
    const globals = globalThis as Record<string, unknown>
    const saved = { btoa: globals.btoa, atob: globals.atob, Buffer: globals.Buffer }
    globals.btoa = globals.atob = globals.Buffer = undefined
    let payload = ''
    let seller = ''
    try {
      payload = encodeZatcaQr({ sellerName: 'متجر النور', vatNumber: '310122393500003', timestamp: 0, total: 1, vat: 0.13 })
      seller = decodeZatcaQr(payload).sellerName
    }
    finally {
      Object.assign(globals, saved)
    }
    expect(seller).toBe('متجر النور')
    expect(payload).toBe(Buffer.from(payload, 'base64').toString('base64'))
    expect(typeof TextEncoder).toBe('function')
    expect(typeof TextDecoder).toBe('function')
  })
})

describe('number input helpers on the server', () => {
  it('imports normalizeNumericInput, formatWhileTyping, and useNumberInput without a DOM and renders SSR markup', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    expect(normalizeNumericInput('١٬٢٣٤٫٥٠ ر.س', { locale: 'ar-SA' })).toEqual({
      value: 1234.5,
      text: '1234.50',
      valid: true,
    })
    expect(formatWhileTyping('1234.5', 6, { locale: 'ar-EG', numberingSystem: 'arab' })).toEqual({
      text: '١٬٢٣٤٫٥',
      caret: 7,
      value: 1234.5,
      valid: true,
    })

    const app = createSSRApp(
      defineComponent({
        setup() {
          const price = ref<number | null>(1250.5)
          const { inputRef, inputProps, valid } = useNumberInput(price, {
            locale: 'ar-EG',
            numberingSystem: 'arab',
            maxFractionDigits: 2,
          })
          return () => h('form', { dir: 'rtl', lang: 'ar', 'data-valid': String(valid.value) }, [
            h('input', { ref: inputRef, ...inputProps.value }),
          ])
        },
      }),
    )
    const html = await renderToString(app)
    expect(html).toBe(
      '<form dir="rtl" lang="ar" data-valid="true"><input type="text" inputmode="decimal" dir="ltr" style="direction:ltr;unicode-bidi:isolate;" value="١٬٢٥٠٫٥"></form>',
    )
  })
})

describe('RtlIcon on the server', () => {
  it('renders the flip into the server HTML from the direction store, with no window or document', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
    const { RtlIcon } = await import('../src/components/RtlIcon')
    const render = (defaultLocale: string) => {
      const app = createSSRApp({
        render: () => h('button', { type: 'button' }, [
          h(RtlIcon, { name: 'arrow-left' }, () => h('svg')),
          h(RtlIcon, { name: 'clock' }, () => h('svg')),
        ]),
      })
      app.use(createRtl({ locales: ['en', 'ar'], defaultLocale }))
      return renderToString(app)
    }
    expect(await render('ar')).toBe(
      '<button type="button"><span aria-hidden="true" style="display:inline-flex;transform:scaleX(-1);"><svg></svg></span>'
      + '<span aria-hidden="true" style="display:inline-flex;"><svg></svg></span></button>',
    )
    expect(await render('en')).toBe(
      '<button type="button"><span aria-hidden="true" style="display:inline-flex;"><svg></svg></span>'
      + '<span aria-hidden="true" style="display:inline-flex;"><svg></svg></span></button>',
    )
  })
})
