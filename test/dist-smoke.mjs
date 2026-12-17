// Smoke test for the built package on the oldest supported Node (20.11).
//
// Some devDependencies require a newer Node 20.x, so this script only consumes
// dist/: it loads the package through both the ESM and the CJS entry, via the
// file paths and via the package's own `exports` map, and exercises the
// SSR-safe surface. Run with:
//
//   node test/dist-smoke.mjs
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('..', import.meta.url))

function check(label, api) {
  for (const name of [
    'createRtl', 'splitBidiRuns', 'isolateRuns', 'logicalArrow', 'toLogicalStyle', 'toPhysicalStyle',
    'getScrollInline', 'getScrollInlineMax', 'scrollToInline', 'scrollByInline', 'scrollInlineEdges',
    'useInlineScroll', 'formatNumber', 'formatPlural', 'formatDisplayName', 'formatDuration', 'normalizePhone', 'validatePhone', 'formatPhone', 'directionOfLocale', 'foldSearchText', 'matchesSearch',
    'findSearchMatches', 'arabicDistance', 'fuzzyScore', 'fuzzyMatch', 'suggestClosest', 'useFuzzyMatch', 'BidiText', 'RtlProvider', 'vRtl',
    'resolvePlacement', 'toLogicalPlacement', 'useLogicalPlacement',
    'numberToArabicWords', 'amountToArabicWords', 'useArabicWords',
    'formatAddress', 'formatAddressText', 'parseSaudiShortAddress', 'validatePostalCode', 'useAddress',
    'getWeekend', 'getFirstDayOfWeek', 'isWeekend', 'isBusinessDay', 'addBusinessDays', 'businessDaysBetween', 'nextBusinessDay', 'previousBusinessDay', 'useBusinessDays',
    'toHijri', 'fromHijri', 'hijriMonthLength', 'formatHijri', 'useHijriDate',
  ]) {
    assert.equal(typeof api[name], name === 'BidiText' || name === 'RtlProvider' || name === 'vRtl' ? 'object' : 'function', `${label}: missing export ${name}`)
  }
  assert.equal(api.directionOfLocale('ar-EG'), 'rtl', `${label}: directionOfLocale`)
  assert.equal(api.logicalArrow('ArrowRight', 'rtl'), 'previous', `${label}: logicalArrow`)
  assert.equal(api.resolvePlacement('inline-end-start', 'rtl'), 'left-start', `${label}: resolvePlacement`)
  assert.equal(api.toLogicalPlacement('left-start', 'rtl'), 'inline-end-start', `${label}: toLogicalPlacement`)
  assert.equal(api.getScrollInline(null), 0, `${label}: getScrollInline(null)`)
  assert.equal(api.getScrollInlineMax(null), 0, `${label}: getScrollInlineMax(null)`)
  assert.deepEqual(api.scrollInlineEdges(null), { atStart: true, atEnd: true }, `${label}: scrollInlineEdges(null)`)
  assert.doesNotThrow(() => {
    api.scrollToInline(null, 100)
    api.scrollByInline(null, 50)
  }, `${label}: scroll setters on server`)
  assert.equal(api.splitBidiRuns('مرحبا abc', 'rtl').map(run => run.text).join(''), 'مرحبا abc', `${label}: splitBidiRuns`)
  assert.equal(api.foldSearchText('أَحْمَد ١٢٣'), 'احمد 123', `${label}: foldSearchText`)
  assert.equal(api.matchesSearch('مُحَمَّد', 'محمد'), true, `${label}: matchesSearch`)
  assert.deepEqual(api.findSearchMatches('مرحبا مُحَمَّدٌ!', 'محمد'), [{ start: 6, end: 15 }], `${label}: findSearchMatches`)
  assert.equal(api.arabicDistance('احمد', 'أحمد'), 0.2, `${label}: arabicDistance confusable`)
  assert.equal(api.fuzzyScore('محمد', 'مُحَمَّدٌ'), 1, `${label}: fuzzyScore`)
  assert.deepEqual(api.fuzzyMatch('محمود', ['محمد', 'خالد']).map(match => match.item), ['محمد'], `${label}: fuzzyMatch`)
  assert.equal(api.suggestClosest('محمود', ['خالد', 'محمد']), 'محمد', `${label}: suggestClosest`)
  assert.deepEqual(api.toLogicalStyle({ marginLeft: '8px' }), { marginInlineStart: '8px' }, `${label}: toLogicalStyle`)
  assert.deepEqual(api.toPhysicalStyle({ paddingInline: '1px 2px' }, 'rtl'), { paddingRight: '1px', paddingLeft: '2px' }, `${label}: toPhysicalStyle`)
  assert.equal(api.formatPlural(11, { many: '{count} ملفًا', other: '{count} ملف' }, { locale: 'ar', numberingSystem: 'latn' }), '11 ملفًا', `${label}: formatPlural ar many`)
  assert.equal(api.formatPlural(2, { one: '{count} file', other: '{count} files' }), '2 files', `${label}: formatPlural en other`)
  assert.equal(api.formatDisplayName('ar', { type: 'language', locale: 'ar' }), 'العربية', `${label}: formatDisplayName ar language`)
  assert.equal(api.formatDisplayName('EG', { type: 'region', locale: 'en' }), 'Egypt', `${label}: formatDisplayName en region`)
  assert.equal(api.formatDisplayName('zz', { type: 'language', fallback: 'none' }), '', `${label}: formatDisplayName fallback none`)
  assert.equal(api.formatDisplayName('!!', { type: 'region' }), '!!', `${label}: formatDisplayName invalid code`)
  assert.equal(api.formatDuration({ hours: 2 }, { locale: 'ar' }), 'ساعتان', `${label}: formatDuration ar dual`)
  assert.equal(api.formatDuration({ hours: 3, minutes: 1 }, { locale: 'en' }), '3 hours, 1 minute', `${label}: formatDuration en`)
  assert.equal(api.formatDuration(3_723_000, { locale: 'ar-EG', numberingSystem: 'arab', style: 'digital' }), '١:٠٢:٠٣', `${label}: formatDuration digital`)
  assert.equal(api.formatDuration(0, { locale: 'en' }), '0 seconds', `${label}: formatDuration zero`)
  assert.throws(() => api.formatDuration(Number.NaN), TypeError, `${label}: formatDuration invalid input`)
  assert.equal(api.normalizePhone('٠٥٠ ١٢٣ ٤٥٦٧', { defaultRegion: 'SA' }), '+966501234567', `${label}: normalizePhone SA`)
  assert.deepEqual(api.validatePhone('+20 10 1234 5678', { mobileOnly: true }), { valid: true, e164: '+201012345678', region: 'EG', type: 'mobile' }, `${label}: validatePhone EG`)
  assert.equal(api.formatPhone('+966501234567', { locale: 'ar-EG', numberingSystem: 'arab' }), '\u2066+٩٦٦ ٥٠ ١٢٣ ٤٥٦٧\u2069', `${label}: formatPhone ar-EG`)
  assert.equal(api.numberToArabicWords(2025), 'ألفان وخمسة وعشرون', `${label}: numberToArabicWords`)
  assert.equal(api.amountToArabicWords('12.500', { currency: 'KWD' }), 'فقط اثنا عشر دينارًا كويتيًا وخمسمئة فلس لا غير', `${label}: amountToArabicWords`)
  assert.deepEqual(api.parseSaudiShortAddress('rrrd ٢٩٢٩'), { valid: true, normalized: 'RRRD2929', region: 'RRRD', digits: '2929' }, `${label}: parseSaudiShortAddress`)
  assert.deepEqual(api.validatePostalCode('١٢٢١٤', 'SA'), { valid: true, required: true, normalized: '12214', country: 'SA' }, `${label}: validatePostalCode SA`)
  assert.deepEqual(api.validatePostalCode('', 'AE'), { valid: true, required: false, normalized: '', country: 'AE', reason: 'not-required' }, `${label}: validatePostalCode AE`)
  assert.deepEqual(api.formatAddress({ poBox: '500', postalCode: '112', city: 'مسقط' }, { country: 'OM', locale: 'ar-OM', isolate: false }), ['ص.ب. ٥٠٠', 'الرمز البريدي ١١٢', 'مسقط'], `${label}: formatAddress OM`)
  assert.deepEqual(api.getWeekend('SA'), [5, 6], `${label}: getWeekend SA`)
  assert.deepEqual(api.getWeekend('AE'), [6, 0], `${label}: getWeekend AE`)
  assert.equal(api.getFirstDayOfWeek('EG'), 6, `${label}: getFirstDayOfWeek EG`)
  assert.equal(api.addBusinessDays('2026-04-09T09:00:00Z', 1, { country: 'SA', timeZone: 'UTC' }).toISOString(), '2026-04-12T09:00:00.000Z', `${label}: addBusinessDays SA`)
  assert.deepEqual(
    api.toHijri(new Date(2024, 2, 11)),
    { year: 1445, month: 9, day: 1, monthName: 'Ramadan', weekday: 'Monday' },
    `${label}: toHijri`,
  )
  assert.equal(api.fromHijri(1445, 9, 1).getDate(), 11, `${label}: fromHijri`)
  assert.equal(api.hijriMonthLength(1445, 8), 29, `${label}: hijriMonthLength`)
  assert.ok(api.formatHijri(new Date(2024, 2, 11), { locale: 'ar', style: 'long' }).includes('رمضان'), `${label}: formatHijri`)

  const rtl = api.createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
  assert.deepEqual(rtl.htmlAttrs(), { dir: 'rtl', lang: 'ar' }, `${label}: htmlAttrs`)
  rtl.setLocale('en')
  assert.equal(rtl.dir.value, 'ltr', `${label}: setLocale`)
  rtl.dispose()
}

async function checkSsr(label, api) {
  const rtl = api.createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar', numberingSystem: 'latn' })
  const app = createSSRApp(defineComponent({
    setup() {
      const { dir } = api.useDirection()
      const track = ref(null)
      const { offset, atStart, atEnd } = api.useInlineScroll(track)
      const placement = api.useLogicalPlacement('inline-start', track)
      return () => h('div', {
        'dir': dir.value,
        'data-scroll': `${offset.value}:${atStart.value}:${atEnd.value}`,
        'data-placement': placement.value,
      }, [
        h(api.BidiText, { as: 'p', text: 'آخر تحديث 12-05-2024' }),
        h(api.RtlProvider, { dir: 'ltr', tag: 'pre' }, () => 'npm test'),
      ])
    },
  }))
  app.use(rtl)
  const html = await renderToString(app)
  rtl.dispose()
  assert.match(html, /^<div dir="rtl" data-scroll="0:true:true" data-placement="right">/, `${label}: SSR root dir, scroll and placement`)
  assert.ok(html.includes('<bdi dir="ltr">12-05-2024</bdi>'), `${label}: SSR BidiText`)
  assert.ok(html.includes('<pre dir="ltr" lang="ar"'), `${label}: SSR RtlProvider`)
}

const esmByPath = await import(new URL('../dist/vue-rtl-kit.js', import.meta.url))
const esmByName = await import('vue-rtl-kit')
const cjsByPath = require(`${root}dist/vue-rtl-kit.cjs`)
const cjsByName = require('vue-rtl-kit')

check('ESM (dist path)', esmByPath)
check('ESM (exports map)', esmByName)
check('CJS (dist path)', cjsByPath)
check('CJS (exports map)', cjsByName)
await checkSsr('ESM', esmByName)
await checkSsr('CJS', cjsByName)

assert.equal(require.resolve('vue-rtl-kit/styles.css'), `${root}dist/styles.css`, 'styles.css export')
assert.equal(require.resolve('vue-rtl-kit/package.json'), `${root}package.json`, 'package.json export')

console.warn(`dist smoke test passed on Node ${process.versions.node} (ESM + CJS, path + exports map, SSR)`)
