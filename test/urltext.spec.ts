import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import {
  LRI,
  PDI,
  displayUrl,
  findUrls,
  isMixedScriptHost,
  linkifyArabic,
  useLinkify,
} from '../src'

describe('findUrls', () => {
  it('stops before trailing Arabic punctuation (comma, semicolon, question mark, full stop)', () => {
    const cases: Array<[string, string]> = [
      ['راجع https://example.com، ثم تابع.', 'https://example.com'],
      ['هل زرت https://example.com/help؟', 'https://example.com/help'],
      ['انظر https://example.com/docs؛ للمزيد.', 'https://example.com/docs'],
      ['الموقع هو https://example.com۔', 'https://example.com'],
      ['الموقع هو https://example.com.', 'https://example.com'],
      ['الرابط https://example.com/a?b=1#top، وبعده كلام', 'https://example.com/a?b=1#top'],
    ]

    for (const [input, expected] of cases) {
      const matches = findUrls(input)
      expect(matches).toHaveLength(1)
      expect(matches[0]!.url).toBe(expected)
      expect(matches[0]!.kind).toBe('url')
      expect(input.slice(matches[0]!.start, matches[0]!.end)).toBe(expected)
    }
  })

  it('handles parentheses, brackets, and quotes without swallowing unbalanced closers', () => {
    expect(findUrls('(https://example.com)')).toEqual([
      { start: 1, end: 20, url: 'https://example.com', kind: 'url' },
    ])
    expect(findUrls('(راجع https://example.com/page).')).toEqual([
      { start: 6, end: 30, url: 'https://example.com/page', kind: 'url' },
    ])
    // Balanced parentheses inside Wikipedia-style URLs stay intact.
    expect(findUrls('المقال https://en.wikipedia.org/wiki/Arabic_(language) ممتاز')).toEqual([
      {
        start: 7,
        end: 54,
        url: 'https://en.wikipedia.org/wiki/Arabic_(language)',
        kind: 'url',
      },
    ])
    // Outer unbalanced paren is trimmed while balanced inner pair stays.
    expect(findUrls('(https://en.wikipedia.org/wiki/Arabic_(language))،')).toEqual([
      {
        start: 1,
        end: 48,
        url: 'https://en.wikipedia.org/wiki/Arabic_(language)',
        kind: 'url',
      },
    ])
    expect(findUrls('«https://example.com/docs»')).toEqual([
      { start: 1, end: 25, url: 'https://example.com/docs', kind: 'url' },
    ])
    expect(findUrls('"https://example.com" و \'https://example.org\'')).toEqual([
      { start: 1, end: 20, url: 'https://example.com', kind: 'url' },
      { start: 25, end: 44, url: 'https://example.org', kind: 'url' },
    ])
    expect(findUrls('[https://example.com/?a[0]=1]')).toEqual([
      { start: 1, end: 28, url: 'https://example.com/?a[0]=1', kind: 'url' },
    ])
  })

  it('stops before whitespace and zero-width characters', () => {
    for (const zw of ['\u200B', '\u200C', '\u200D', '\u2060', '\uFEFF']) {
      const text = `انظر https://example.com/a${zw}كلمة`
      const matches = findUrls(text)
      expect(matches).toHaveLength(1)
      expect(matches[0]!.url).toBe('https://example.com/a')
    }
  })

  it('treats Arabic letters immediately after a Latin-only host as the end of the URL', () => {
    expect(findUrls('زر https://example.comاليوم')).toEqual([
      { start: 3, end: 22, url: 'https://example.com', kind: 'url' },
    ])
    expect(findUrls('زر https://example.com.اليوم')).toEqual([
      { start: 3, end: 22, url: 'https://example.com', kind: 'url' },
    ])
    expect(findUrls('زر http://example.com:8080اليوم')).toEqual([
      { start: 3, end: 26, url: 'http://example.com:8080', kind: 'url' },
    ])
    expect(findUrls('موقعنا www.example.comللتسجيل')).toEqual([
      { start: 7, end: 22, url: 'www.example.com', kind: 'www' },
    ])
    expect(findUrls('راسلنا على info@example.comأو اتصل')).toEqual([
      { start: 11, end: 27, url: 'info@example.com', kind: 'email' },
    ])
    // Arabic IRI paths after '/' remain valid.
    expect(findUrls('المقال https://ar.wikipedia.org/wiki/القاهرة، مفيد')).toEqual([
      { start: 7, end: 44, url: 'https://ar.wikipedia.org/wiki/القاهرة', kind: 'url' },
    ])
  })

  it('matches bare emails, mailto URLs, and www links', () => {
    const text = 'راسل info@example.com، أو mailto:sales+ar@sub.example.sa؟ أو زر www.example.com/ar.'
    expect(findUrls(text)).toEqual([
      { start: 5, end: 21, url: 'info@example.com', kind: 'email' },
      { start: 26, end: 56, url: 'mailto:sales+ar@sub.example.sa', kind: 'url' },
      { start: 64, end: 82, url: 'www.example.com/ar', kind: 'www' },
    ])
    expect(findUrls('notwww.example.com and a.www.example.com')).toEqual([])
    expect(findUrls('email inside https://user@example.com/path')).toEqual([
      { start: 13, end: 42, url: 'https://user@example.com/path', kind: 'url' },
    ])
  })

  it('matches Arabic IDN hosts and IDN emails', () => {
    const text = 'الموقع https://مثال.السعودية/صفحة، والبريد دعم: info@مثال.السعودية؟ و www.موقع.مصر.'
    const matches = findUrls(text)
    expect(matches.map(m => ({ url: m.url, kind: m.kind }))).toEqual([
      { url: 'https://مثال.السعودية/صفحة', kind: 'url' },
      { url: 'info@مثال.السعودية', kind: 'email' },
      { url: 'www.موقع.مصر', kind: 'www' },
    ])
  })

  it('rejects URLs containing embedded bidi controls while allowing outer LRI...PDI', () => {
    // Embedded RLO / LRO / RLM / LRI / PDI inside host or path are rejected.
    expect(findUrls('انظر https://example.com/\u202Egpj.exe هنا')).toEqual([])
    expect(findUrls('انظر https://ex\u202Eample.com هنا')).toEqual([])
    expect(findUrls('انظر https://example.com/a\u200Fb هنا')).toEqual([])
    expect(findUrls('انظر https://example.com/a\u2066b هنا')).toEqual([])
    expect(findUrls('انظر https://example.com/\u200Fمقالة هنا')).toEqual([])
    expect(findUrls('انظر user\u202E@example.com هنا')).toEqual([])
    expect(findUrls('انظر user@ex\u200Fample.com هنا')).toEqual([])

    // Outer isolate wrapping an otherwise clean URL still matches cleanly.
    const wrapped = `انظر ${LRI}https://example.com/path${PDI}، للمزيد`
    expect(findUrls(wrapped)).toEqual([
      { start: 6, end: 30, url: 'https://example.com/path', kind: 'url' },
    ])
  })

  it('ignores javascript:, data:, vbscript:, file:, and ftp: schemes', () => {
    const text = [
      'javascript:alert(1)',
      'JAVASCRIPT:void(0)',
      'javascript:https://evil.example',
      'data:text/html,<script>alert(1)</script>',
      'data:image/png;base64,AAAA',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'ftp://files.example.com/a.zip',
    ].join(' ')
    expect(findUrls(text)).toEqual([])
  })

  it('returns empty array for empty or non-URL input', () => {
    expect(findUrls('')).toEqual([])
    expect(findUrls('مرحبا بالعالم، لا توجد روابط هنا.')).toEqual([])
    expect(findUrls('@username بدون نطاق')).toEqual([])
  })
})

describe('displayUrl', () => {
  it('wraps URLs in LRI ... PDI from the bidi module', () => {
    expect(displayUrl('https://example.com/a?x=1#top')).toBe(
      `${LRI}https://example.com/a?x=1#top${PDI}`,
    )
    expect(displayUrl('')).toBe('')
  })

  it('performs RFC 3492 punycode round trips against WHATWG URL and RFC vectors', () => {
    const arabicHosts = [
      'مثال.السعودية',
      'موقع.مصر',
      'مثال.إختبار',
      'شبكة.تونس',
      'موقع-1.السعودية',
      'bücher.de',
      'münchen.example',
    ]

    for (const unicodeHost of arabicHosts) {
      const asciiHost = new URL(`https://${unicodeHost}`).hostname
      expect(asciiHost).toContain('xn--')
      expect(displayUrl(`https://${asciiHost}/docs`)).toBe(
        `${LRI}https://${unicodeHost}/docs${PDI}`,
      )
      // Uppercase XN-- labels decode identically (non-xn-- ASCII labels keep case).
      const upperXn = asciiHost
        .split('.')
        .map(l => (l.startsWith('xn--') ? l.toUpperCase() : l))
        .join('.')
      expect(displayUrl(`https://${upperXn}`)).toBe(
        `${LRI}https://${unicodeHost}${PDI}`,
      )
    }

    // RFC 3492 Section 7.1 Egyptian Arabic vector (without final '?' in host check;
    // test via Arabic, Hebrew, Russian, Chinese, Japanese labels).
    expect(displayUrl('https://xn--4dbcagdahymbxekheh6e0a7fei0b.example')).toBe(
      `${LRI}https://למההםפשוטלאמדבריםעברית.example${PDI}`,
    )
    expect(displayUrl('https://xn--ihqwcrb4cv8a8dqg056pqjye.example')).toBe(
      `${LRI}https://他们为什么不说中文.example${PDI}`,
    )
    expect(displayUrl('https://xn--b1abfaaepdrnnbgefbadotcwatmq2g4l.example')).toBe(
      `${LRI}https://почемужеонинеговорятпорусски.example${PDI}`,
    )
    // Email and www punycode hosts decode too.
    expect(displayUrl('info@xn--mgbh0fb.xn--mgberp4a5d4ar')).toBe(
      `${LRI}info@مثال.السعودية${PDI}`,
    )
    expect(displayUrl('mailto:info@xn--mgbh0fb.xn--mgberp4a5d4ar')).toBe(
      `${LRI}mailto:info@مثال.السعودية${PDI}`,
    )
    expect(displayUrl('www.xn--mgbh0fb.xn--mgberp4a5d4ar')).toBe(
      `${LRI}www.مثال.السعودية${PDI}`,
    )
  })

  it('keeps malformed or unsafe punycode labels untouched without throwing', () => {
    expect(displayUrl('https://xn--.example')).toBe(`${LRI}https://xn--.example${PDI}`)
    expect(displayUrl('https://xn--!!!.example')).toBe(`${LRI}https://xn--!!!.example${PDI}`)
    expect(displayUrl('https://xn--99999999999999999999.example')).toBe(
      `${LRI}https://xn--99999999999999999999.example${PDI}`,
    )
    // Punycode encoding a bidi control (a + U+202E RLO + b = xn--ab-g4t) must not decode.
    expect(displayUrl('https://xn--ab-g4t.example')).toBe(
      `${LRI}https://xn--ab-g4t.example${PDI}`,
    )
  })

  it('decodes percent-encoded UTF-8 Arabic paths, queries, and fragments', () => {
    const wiki = 'https://ar.wikipedia.org/wiki/%D8%A7%D9%84%D9%82%D8%A7%D9%87%D8%B1%D8%A9'
    expect(displayUrl(wiki)).toBe(`${LRI}https://ar.wikipedia.org/wiki/القاهرة${PDI}`)

    const full = 'https://xn--mgbh0fb.xn--mgberp4a5d4ar/%D9%85%D9%82%D8%A7%D9%84?q=%D8%A8%D8%AD%D8%AB#%D9%82%D8%B3%D9%85'
    expect(displayUrl(full)).toBe(`${LRI}https://مثال.السعودية/مقال?q=بحث#قسم${PDI}`)

    expect(displayUrl(full, { decode: false })).toBe(`${LRI}${full}${PDI}`)
  })

  it('keeps encoded slashes, encoded spaces, control chars, and encoded bidi controls raw', () => {
    // Encoded slash (%2F / %2f) kept
    expect(displayUrl('https://example.com/a%2Fb')).toBe(`${LRI}https://example.com/a%2Fb${PDI}`)
    expect(displayUrl('https://example.com/%D9%85%D9%82%D8%A7%D9%84%2f1')).toBe(
      `${LRI}https://example.com/%D9%85%D9%82%D8%A7%D9%84%2f1${PDI}`,
    )
    // Encoded space (%20 / NBSP %C2%A0) kept
    expect(displayUrl('https://example.com/hello%20world')).toBe(
      `${LRI}https://example.com/hello%20world${PDI}`,
    )
    expect(displayUrl('https://example.com/hello%C2%A0world')).toBe(
      `${LRI}https://example.com/hello%C2%A0world${PDI}`,
    )
    // Encoded control chars (%00, %0A, %7F) kept
    expect(displayUrl('https://example.com/%00null')).toBe(`${LRI}https://example.com/%00null${PDI}`)
    expect(displayUrl('https://example.com/a%0Ab')).toBe(`${LRI}https://example.com/a%0Ab${PDI}`)
    // Encoded bidi controls (%E2%80%AE = RLO, %E2%80%8F = RLM, %D8%9C = ALM, %E2%81%A6 = LRI) kept
    expect(displayUrl('https://example.com/%E2%80%AEgpj.exe')).toBe(
      `${LRI}https://example.com/%E2%80%AEgpj.exe${PDI}`,
    )
    expect(displayUrl('https://example.com/%E2%80%8Ftest')).toBe(
      `${LRI}https://example.com/%E2%80%8Ftest${PDI}`,
    )
    expect(displayUrl('https://example.com/%D8%9Ctest')).toBe(
      `${LRI}https://example.com/%D8%9Ctest${PDI}`,
    )
    expect(displayUrl('https://example.com/%E2%81%A6test')).toBe(
      `${LRI}https://example.com/%E2%81%A6test${PDI}`,
    )
    // Malformed percent sequence kept without throwing
    expect(displayUrl('https://example.com/%D8%ZZ')).toBe(`${LRI}https://example.com/%D8%ZZ${PDI}`)
  })

  it('strips raw bidi controls from the input before wrapping in LRI...PDI, including with decode: false', () => {
    expect(displayUrl('https://\u202eexample.com')).toBe(`${LRI}https://example.com${PDI}`)
    expect(displayUrl('https://\u202eexample.com', { decode: false })).toBe(`${LRI}https://example.com${PDI}`)

    const allBidi = '\u200E\u200F\u061C\u202A\u202B\u202C\u202D\u202E\u2066\u2067\u2068\u2069'
    expect(displayUrl(`https://ex${allBidi}ample.com/a`)).toBe(`${LRI}https://example.com/a${PDI}`)
    expect(displayUrl(`https://ex${allBidi}ample.com/a`, { decode: false })).toBe(`${LRI}https://example.com/a${PDI}`)
    expect(displayUrl(allBidi)).toBe('')
  })

  it('keeps percent-encoded format characters (ZWSP, ZWNJ, ZWJ, WJ, BOM, SHY) encoded', () => {
    const encodedFormatCases = [
      'https://a.com/%E2%80%8B', // U+200B ZWSP
      'https://a.com/%E2%80%8C', // U+200C ZWNJ
      'https://a.com/%E2%80%8D', // U+200D ZWJ
      'https://a.com/%E2%81%A0', // U+2060 Word Joiner
      'https://a.com/%EF%BB%BF', // U+FEFF BOM
      'https://a.com/%C2%AD', // U+00AD Soft Hyphen
    ]
    for (const url of encodedFormatCases) {
      expect(displayUrl(url)).toBe(`${LRI}${url}${PDI}`)
    }
  })

  it('keeps %25 encoded so double-encoded escapes are never misread', () => {
    expect(displayUrl('https://a.com/%25')).toBe(`${LRI}https://a.com/%25${PDI}`)
    expect(displayUrl('https://a.com/%2541')).toBe(`${LRI}https://a.com/%2541${PDI}`)
    expect(displayUrl('https://a.com/?q=%2520')).toBe(`${LRI}https://a.com/?q=%2520${PDI}`)
  })

  it('respects maxLength without cutting the LRI/PDI wrapper or Arabic combining marks, and treats maxLength below 1 as no limit', () => {
    const out = displayUrl('https://example.com/very/long/path/here', { maxLength: 20 })
    expect(out.startsWith(LRI)).toBe(true)
    expect(out.endsWith(PDI)).toBe(true)
    const visible = out.slice(LRI.length, -PDI.length)
    expect(Array.from(visible).length).toBeLessThanOrEqual(20)
    expect(visible.endsWith('…')).toBe(true)

    expect(displayUrl('https://example.com', { maxLength: 0 })).toBe(`${LRI}https://example.com${PDI}`)
    expect(displayUrl('https://example.com', { maxLength: -5 })).toBe(`${LRI}https://example.com${PDI}`)
    expect(displayUrl('https://example.com', { maxLength: 0.5 })).toBe(`${LRI}https://example.com${PDI}`)
    expect(linkifyArabic('https://a.com', { maxLength: 0 })).toEqual([
      { type: 'link', text: `${LRI}https://a.com${PDI}`, href: 'https://a.com' },
    ])
  })
})

describe('isMixedScriptHost', () => {
  it('flags mixed-script lookalike hosts in both Unicode and punycode', () => {
    // Cyrillic 'а' (U+0430) + Latin 'pple'
    expect(isMixedScriptHost('\u0430pple.com')).toBe(true)
    expect(isMixedScriptHost('xn--pple-43d.com')).toBe(true)
    // All-Cyrillic label 'аррӏе' + Latin '.com' (classic homograph attack)
    expect(isMixedScriptHost('\u0430\u0440\u0440\u04CF\u0435.com')).toBe(true)
    expect(isMixedScriptHost('xn--80ak6aa92e.com')).toBe(true)
    // Greek omicron (U+03BF) + Latin
    expect(isMixedScriptHost('g\u03BF\u03BFgle.com')).toBe(true)
    // Arabic + Latin mixed host
    expect(isMixedScriptHost('بنك-bank.com')).toBe(true)
  })

  it('allows single-script Latin, Arabic, Cyrillic, and IP hosts', () => {
    expect(isMixedScriptHost('example.com')).toBe(false)
    expect(isMixedScriptHost('sub.example-123.com:8080')).toBe(false)
    expect(isMixedScriptHost('مثال.السعودية')).toBe(false)
    expect(isMixedScriptHost('xn--mgbh0fb.xn--mgberp4a5d4ar')).toBe(false)
    expect(isMixedScriptHost('пример.рф')).toBe(false)
    expect(isMixedScriptHost('127.0.0.1')).toBe(false)
    expect(isMixedScriptHost('')).toBe(false)
  })
})

describe('linkifyArabic', () => {
  it('returns structured text/link segments and never an HTML string', () => {
    const input = 'راجع <b>https://example.com/a?x=1</b>، أو راسل info@example.com؟'
    const segments = linkifyArabic(input)
    expect(Array.isArray(segments)).toBe(true)
    expect(segments).toEqual([
      { type: 'text', text: 'راجع <b>' },
      { type: 'link', text: `${LRI}https://example.com/a?x=1${PDI}`, href: 'https://example.com/a?x=1' },
      { type: 'text', text: '</b>، أو راسل ' },
      { type: 'link', text: `${LRI}info@example.com${PDI}`, href: 'mailto:info@example.com' },
      { type: 'text', text: '؟' },
    ])
  })

  it('enforces allowed protocols and never emits javascript: or data: hrefs', () => {
    const input = 'http://a.example و https://b.example و www.c.example و d@e.example و javascript:alert(1) و data:text/html,hi'

    const httpsOnly = linkifyArabic(input, { protocols: ['https'] })
    const links = httpsOnly.filter(s => s.type === 'link')
    expect(links.map(l => l.href)).toEqual([
      'https://b.example',
      'https://www.c.example',
    ])

    const httpOnly = linkifyArabic('زر www.example.com', { protocols: ['http'] })
    expect(httpOnly).toEqual([
      { type: 'text', text: 'زر ' },
      { type: 'link', text: `${LRI}www.example.com${PDI}`, href: 'http://www.example.com' },
    ])

    // Even if a caller bypasses TypeScript types, unsafe schemes never produce links.
    const forced = linkifyArabic('javascript:alert(1) data:text/plain,x', {
      protocols: ['javascript', 'data'] as unknown as ('http' | 'https' | 'mailto')[],
    })
    expect(forced).toEqual([
      { type: 'text', text: 'javascript:alert(1) data:text/plain,x' },
    ])
  })

  it('processes a 10,000-link input in linear time', () => {
    const build = (count: number) =>
      Array.from({ length: count }, (_, i) => `راجع https://example.com/item/${i}،`).join(' ')

    const small = build(2000)
    const large = build(10000)

    const t0 = performance.now()
    const smallSegs = linkifyArabic(small)
    const smallMs = performance.now() - t0

    const t1 = performance.now()
    const largeSegs = linkifyArabic(large)
    const largeMs = performance.now() - t1

    expect(smallSegs.filter(s => s.type === 'link')).toHaveLength(2000)
    expect(largeSegs.filter(s => s.type === 'link')).toHaveLength(10000)
    // 5x larger input should stay comfortably linear (well under 2000ms even on slow CI).
    expect(largeMs).toBeLessThan(2000)
    expect(largeMs).toBeLessThan(Math.max(smallMs * 12, 200))
  })

  it('stays linear on 100 KB adversarial inputs without spaces (repeated www. and trailing closers)', () => {
    const repeatedWww = '\u0628www.'.repeat(20000) + '-' // ~100 KB
    const trailingClosers = `https://a.com/${')'.repeat(100000)}` // ~100 KB

    const t0 = performance.now()
    const wwwSegments = linkifyArabic(repeatedWww)
    const wwwMs = performance.now() - t0

    const t1 = performance.now()
    const closerSegments = linkifyArabic(trailingClosers)
    const closerMs = performance.now() - t1

    expect(wwwSegments).toEqual([{ type: 'text', text: repeatedWww }])
    expect(closerSegments).toEqual([
      { type: 'link', text: `${LRI}https://a.com/${PDI}`, href: 'https://a.com/' },
      { type: 'text', text: ')'.repeat(100000) },
    ])
    expect(wwwMs).toBeLessThan(100)
    expect(closerMs).toBeLessThan(100)
  })
})

describe('useLinkify', () => {
  it('returns reactive segments that update when source text or options change', () => {
    const text = ref('انظر https://example.com، و info@example.com')
    const protocols = ref<('http' | 'https' | 'mailto')[]>(['http', 'https', 'mailto'])
    const segments = useLinkify(text, () => ({ protocols: protocols.value }))

    expect(segments.value.filter(s => s.type === 'link')).toHaveLength(2)

    protocols.value = ['https']
    expect(segments.value.filter(s => s.type === 'link').map(s => s.href)).toEqual([
      'https://example.com',
    ])

    text.value = 'الموقع www.example.com؟'
    expect(segments.value).toEqual([
      { type: 'text', text: 'الموقع ' },
      { type: 'link', text: `${LRI}www.example.com${PDI}`, href: 'https://www.example.com' },
      { type: 'text', text: '؟' },
    ])

    const nullable = ref<string | null>(null)
    expect(useLinkify(nullable).value).toEqual([])
  })
})
