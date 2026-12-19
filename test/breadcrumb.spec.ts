import { describe, expect, it } from 'vitest'
import {
  breadcrumbAria,
  breadcrumbLabel,
  breadcrumbRange,
  breadcrumbSchema,
  breadcrumbSeparator,
  breadcrumbToggleLabel,
  collapseBreadcrumbs,
  fitBreadcrumbs,
  schemaToJsonLd,
} from '../src/breadcrumb'
import { FSI, LRI, PDI, RLI, stripBidiControls } from '../src/bidi'
import * as publicApi from '../src'
import type { BreadcrumbSeparatorKind } from '../src/breadcrumb'

const letters = ['a', 'b', 'c', 'd', 'e', 'f'] as const

describe('breadcrumbSeparator', () => {
  it('points chevrons and arrows toward the inline end', () => {
    expect(breadcrumbSeparator('chevron', 'ltr')).toEqual({ char: '\u203A', mirrored: false })
    expect(breadcrumbSeparator('chevron', 'rtl')).toEqual({ char: '\u2039', mirrored: true })
    expect(breadcrumbSeparator('arrow', 'ltr')).toEqual({ char: '\u2192', mirrored: false })
    expect(breadcrumbSeparator('arrow', 'rtl')).toEqual({ char: '\u2190', mirrored: true })
  })

  it('leaves slashes and dots alone in both directions', () => {
    expect(breadcrumbSeparator('slash', 'ltr')).toEqual({ char: '/', mirrored: false })
    expect(breadcrumbSeparator('slash', 'rtl')).toEqual({ char: '/', mirrored: false })
    expect(breadcrumbSeparator('dot', 'ltr')).toEqual({ char: '\u2022', mirrored: false })
    expect(breadcrumbSeparator('dot', 'rtl')).toEqual({ char: '\u2022', mirrored: false })
  })

  it('defaults to the chevron in LTR and falls back to it for an unknown kind', () => {
    expect(breadcrumbSeparator()).toEqual(breadcrumbSeparator('chevron', 'ltr'))
    expect(breadcrumbSeparator(undefined, 'rtl')).toEqual(breadcrumbSeparator('chevron', 'rtl'))
    expect(breadcrumbSeparator('pipe' as BreadcrumbSeparatorKind, 'rtl')).toEqual(breadcrumbSeparator('chevron', 'rtl'))
  })

  it('always returns a single code point that is not a bidi control', () => {
    for (const kind of ['chevron', 'slash', 'dot', 'arrow'] as const) {
      for (const dir of ['ltr', 'rtl'] as const) {
        const { char } = breadcrumbSeparator(kind, dir)
        expect(Array.from(char), `${kind} ${dir}`).toHaveLength(1)
        expect(stripBidiControls(char)).toBe(char)
      }
    }
  })
})

describe('collapseBreadcrumbs', () => {
  it('returns three empty results for zero items', () => {
    expect(collapseBreadcrumbs([])).toEqual({ visible: [], hidden: [], collapsed: false })
  })

  it('shows a trail that fits in full', () => {
    const items = ['a', 'b', 'c', 'd']
    expect(collapseBreadcrumbs(items)).toEqual({ visible: ['a', 'b', 'c', 'd'], hidden: [], collapsed: false })
    expect(collapseBreadcrumbs(['a'])).toEqual({ visible: ['a'], hidden: [], collapsed: false })
  })

  it('keeps the first item, the last two items and the current page by default', () => {
    expect(collapseBreadcrumbs(letters)).toEqual({
      visible: ['a', 'e', 'f'],
      hidden: ['b', 'c', 'd'],
      collapsed: true,
    })
    expect(collapseBreadcrumbs(['a', 'b', 'c'])).toEqual({ visible: ['a', 'b', 'c'], hidden: [], collapsed: false })
    expect(collapseBreadcrumbs(['a', 'b', 'c'], { maxVisible: 2 })).toEqual({
      visible: ['c'],
      hidden: ['a', 'b'],
      collapsed: true,
    })
    expect(collapseBreadcrumbs(['a', 'b', 'c', 'd'], { maxVisible: 3 })).toEqual({
      visible: ['c', 'd'],
      hidden: ['a', 'b'],
      collapsed: true,
    })
  })

  it('honours keepFirst and keepLast when they fit', () => {
    expect(collapseBreadcrumbs(letters, { maxVisible: 5, keepFirst: 2, keepLast: 3 })).toEqual({
      visible: ['a', 'd', 'e', 'f'],
      hidden: ['b', 'c'],
      collapsed: true,
    })
    expect(collapseBreadcrumbs(letters, { maxVisible: 6, keepFirst: 2, keepLast: 3 })).toEqual({
      visible: ['a', 'b', 'c', 'd', 'e', 'f'],
      hidden: [],
      collapsed: false,
    })
    expect(collapseBreadcrumbs(letters, { maxVisible: 5, keepFirst: 0 })).toEqual({
      visible: ['e', 'f'],
      hidden: ['a', 'b', 'c', 'd'],
      collapsed: true,
    })
  })

  it('never hides the current page, whatever the limits say', () => {
    // A `keepLast` below one keeps exactly the current page.
    expect(collapseBreadcrumbs(letters, { keepLast: 0 })).toEqual({
      visible: ['a', 'f'],
      hidden: ['b', 'c', 'd', 'e'],
      collapsed: true,
    })
    expect(collapseBreadcrumbs(letters, { keepLast: 0, keepFirst: 0 })).toEqual({
      visible: ['f'],
      hidden: ['a', 'b', 'c', 'd', 'e'],
      collapsed: true,
    })
    expect(collapseBreadcrumbs(letters, { maxVisible: 2, keepLast: 0, keepFirst: 1 })).toEqual({
      visible: ['f'],
      hidden: ['a', 'b', 'c', 'd', 'e'],
      collapsed: true,
    })
    expect(collapseBreadcrumbs(letters, { maxVisible: 1 })).toEqual({
      visible: ['f'],
      hidden: ['a', 'b', 'c', 'd', 'e'],
      collapsed: true,
    })
  })

  it('shrinks keepFirst before keepLast when the limits do not fit together', () => {
    expect(collapseBreadcrumbs(letters, { maxVisible: 5, keepFirst: 3, keepLast: 3 })).toEqual({
      visible: ['a', 'd', 'e', 'f'],
      hidden: ['b', 'c'],
      collapsed: true,
    })
    expect(collapseBreadcrumbs(letters, { maxVisible: 4, keepFirst: 5, keepLast: 5 })).toEqual({
      visible: ['d', 'e', 'f'],
      hidden: ['a', 'b', 'c'],
      collapsed: true,
    })
    expect(collapseBreadcrumbs(letters, { maxVisible: 3, keepFirst: 5, keepLast: 5 })).toEqual({
      visible: ['e', 'f'],
      hidden: ['a', 'b', 'c', 'd'],
      collapsed: true,
    })
  })

  it('normalises small, negative, fractional and non-finite limits', () => {
    expect(collapseBreadcrumbs(letters, { maxVisible: 0 })).toEqual(collapseBreadcrumbs(letters, { maxVisible: 1 }))
    expect(collapseBreadcrumbs(letters, { maxVisible: -3 })).toEqual(collapseBreadcrumbs(letters, { maxVisible: 1 }))
    expect(collapseBreadcrumbs(letters, { maxVisible: Number.NaN })).toEqual(collapseBreadcrumbs(letters))
    expect(collapseBreadcrumbs(letters, { maxVisible: Number.POSITIVE_INFINITY })).toEqual(collapseBreadcrumbs(letters, { maxVisible: 4 }))
    expect(collapseBreadcrumbs(letters, { maxVisible: 2.9 })).toEqual(collapseBreadcrumbs(letters, { maxVisible: 2 }))
    expect(collapseBreadcrumbs(letters, { keepFirst: -2, keepLast: -2 })).toEqual(collapseBreadcrumbs(letters, { keepFirst: 0, keepLast: 0 }))
    expect(collapseBreadcrumbs(letters, { keepFirst: -2, keepLast: -2 }).visible).toEqual(['f'])
    expect(collapseBreadcrumbs(letters, { keepFirst: 1.9, keepLast: 2.9 })).toEqual(collapseBreadcrumbs(letters))
  })

  it('returns fresh arrays and leaves the input untouched', () => {
    const items = [...letters]
    const first = collapseBreadcrumbs(items)
    const second = collapseBreadcrumbs(items)
    expect(first.visible).not.toBe(items)
    expect(first.visible).not.toBe(second.visible)
    expect(first.hidden).not.toBe(second.hidden)
    expect(items).toEqual([...letters])
  })

  it('exposes the split through breadcrumbRange', () => {
    expect(breadcrumbRange(6)).toEqual({ keepFirst: 1, keepLast: 2, collapsed: true })
    expect(breadcrumbRange(4)).toEqual({ keepFirst: 4, keepLast: 0, collapsed: false })
    expect(breadcrumbRange(0)).toEqual({ keepFirst: 0, keepLast: 0, collapsed: false })
    expect(breadcrumbRange(6, { maxVisible: 2, keepLast: 0 })).toEqual({ keepFirst: 0, keepLast: 1, collapsed: true })
  })
})

describe('collapseBreadcrumbs properties', () => {
  // Deterministic LCG so a failure reproduces from the seed alone.
  function random(seed: number): () => number {
    let state = seed >>> 0
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 2 ** 32
    }
  }

  it('always keeps the last item, never exceeds maxVisible and partitions the trail', () => {
    const next = random(20261216)
    for (let run = 0; run < 3000; run++) {
      const length = Math.floor(next() * 13)
      const items = Array.from({ length }, (_, index) => ({ id: index }))
      const maxVisible = Math.floor(next() * 12)
      const keepFirst = Math.floor(next() * 6)
      const keepLast = Math.floor(next() * 6)
      const { visible, hidden, collapsed } = collapseBreadcrumbs(items, { maxVisible, keepFirst, keepLast })
      const label = JSON.stringify({ length, maxVisible, keepFirst, keepLast })

      if (length) expect(visible.at(-1), label).toBe(items[length - 1])
      expect(visible.length, label).toBeLessThanOrEqual(Math.max(1, maxVisible))
      expect([...visible, ...hidden].length, label).toBe(length)
      expect(collapsed, label).toBe(hidden.length > 0)
      if (length <= Math.max(1, maxVisible)) expect(hidden, label).toEqual([])
      expect(visible, label).toEqual(items.filter(item => visible.includes(item)))
      expect(hidden, label).toEqual(items.filter(item => hidden.includes(item)))
      for (const item of items) expect(visible.includes(item) !== hidden.includes(item), label).toBe(true)
    }
  })
})

describe('fitBreadcrumbs', () => {
  it('fits every middle item when the whole trail fits', () => {
    expect(fitBreadcrumbs([40, 300, 40, 60], { available: 464, separatorWidth: 8, ellipsisWidth: 20 })).toBe(2)
    expect(fitBreadcrumbs([40, 300, 40, 60], { available: 10_000 })).toBe(2)
  })

  it('counts middle items next to the gap and the two ends', () => {
    const options = { separatorWidth: 8, ellipsisWidth: 20 }
    expect(fitBreadcrumbs([40, 300, 40, 60], { available: 450, ...options })).toBe(1)
    expect(fitBreadcrumbs([40, 300, 40, 60], { available: 443, ...options })).toBe(0)
    expect(fitBreadcrumbs([40, 300, 40, 60], { available: 135, ...options })).toBe(0)
    // Gap layout: 40 + 60 + 20 + two separators = 136.
    expect(fitBreadcrumbs([40, 300, 40, 60], { available: 136, ...options })).toBe(0)
    expect(fitBreadcrumbs([40, 300, 40, 60], { available: 135, ...options })).toBe(0)
    // Each middle item adds its width and one separator: 236, then 254, then 272.
    expect(fitBreadcrumbs([100, 10, 10, 10, 100], { available: 236, ...options })).toBe(0)
    expect(fitBreadcrumbs([100, 10, 10, 10, 100], { available: 253, ...options })).toBe(0)
    expect(fitBreadcrumbs([100, 10, 10, 10, 100], { available: 254, ...options })).toBe(1)
    expect(fitBreadcrumbs([100, 10, 10, 10, 100], { available: 261, ...options })).toBe(1)
    // The whole trail is 230 + four separators; without the gap it fits first.
    expect(fitBreadcrumbs([100, 10, 10, 10, 100], { available: 262, ...options })).toBe(3)
  })

  it('counts the widest middle items first so the answer holds whichever items are kept', () => {
    const options = { separatorWidth: 8, ellipsisWidth: 20 }
    // The whole trail (50 + 10 + 200 + 60 + four separators = 362) fits from 362.
    // Below that the gap takes a slot and the 200 wide crumb is counted before
    // the two 10 wide ones: 146 + 208 = 354 fits one, not two.
    expect(fitBreadcrumbs([50, 10, 200, 60], { available: 544, ...options })).toBe(2)
    expect(fitBreadcrumbs([50, 10, 10, 200, 60], { available: 362, ...options })).toBe(3)
    expect(fitBreadcrumbs([50, 10, 10, 200, 60], { available: 354, ...options })).toBe(1)
    expect(fitBreadcrumbs([50, 10, 10, 200, 60], { available: 353, ...options })).toBe(0)
    expect(fitBreadcrumbs([50, 200, 10, 10, 60], { available: 354, ...options })).toBe(1)
    expect(fitBreadcrumbs([50, 200, 10, 10, 60], { available: 353, ...options })).toBe(0)
  })

  it('returns zero without middle items or usable width', () => {
    expect(fitBreadcrumbs([], { available: 500 })).toBe(0)
    expect(fitBreadcrumbs([100], { available: 500 })).toBe(0)
    expect(fitBreadcrumbs([100, 100], { available: 500 })).toBe(0)
    expect(fitBreadcrumbs([100, 100, 100], { available: 0 })).toBe(0)
    expect(fitBreadcrumbs([100, 100, 100], { available: Number.NaN })).toBe(0)
    expect(fitBreadcrumbs([100, 100, 100], { available: -1 })).toBe(0)
  })

  it('treats missing, negative and non-finite widths as zero', () => {
    expect(fitBreadcrumbs([100, 100, 100], { available: 300, separatorWidth: Number.NaN, ellipsisWidth: -5 })).toBe(1)
    expect(fitBreadcrumbs([100, -5, Number.NaN, 100], { available: 200 })).toBe(2)
    expect(fitBreadcrumbs([100, -5, Number.NaN, 100], { available: 199 })).toBe(0)
    expect(fitBreadcrumbs([100, 100, 100], { available: 299 })).toBe(0)
  })

  it('never returns more than the number of middle items and grows with the available width', () => {
    const next = random(7)
    for (let run = 0; run < 500; run++) {
      const widths = Array.from({ length: 3 + Math.floor(next() * 8) }, () => Math.floor(next() * 200))
      const separatorWidth = Math.floor(next() * 20)
      const ellipsisWidth = Math.floor(next() * 40)
      let previous = 0
      for (const available of [0, 50, 100, 200, 400, 800, 1600, 3200]) {
        const fitted = fitBreadcrumbs(widths, { available, separatorWidth, ellipsisWidth })
        expect(fitted).toBeGreaterThanOrEqual(0)
        expect(fitted).toBeLessThanOrEqual(widths.length - 2)
        expect(fitted).toBeGreaterThanOrEqual(previous)
        previous = fitted
      }
      expect(previous).toBe(widths.length - 2)
    }
  })

  function random(seed: number): () => number {
    let state = seed >>> 0
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      return state / 2 ** 32
    }
  }
})

describe('breadcrumbLabel', () => {
  it('wraps a fitting label in a first-strong isolate', () => {
    expect(breadcrumbLabel('Home')).toBe(`${FSI}Home${PDI}`)
    expect(breadcrumbLabel('الإعدادات')).toBe(`${FSI}الإعدادات${PDI}`)
    expect(breadcrumbLabel('الإصدار v1.2.3')).toBe(`${FSI}الإصدار v1.2.3${PDI}`)
    expect(breadcrumbLabel('Account (2)', { dir: 'ltr' })).toBe(`${LRI}Account (2)${PDI}`)
    expect(breadcrumbLabel('الإعدادات', { dir: 'rtl' })).toBe(`${RLI}الإعدادات${PDI}`)
  })

  it('returns an empty string for empty and control-only labels', () => {
    expect(breadcrumbLabel('')).toBe('')
    expect(breadcrumbLabel(`${RLI}${PDI}`)).toBe('')
  })

  it('strips embedded bidi controls before isolating', () => {
    expect(breadcrumbLabel(`${RLI}abc${PDI}`)).toBe(`${FSI}abc${PDI}`)
    expect(breadcrumbLabel(`ab\u202Ec`)).toBe(`${FSI}abc${PDI}`)
  })

  it('truncates on grapheme boundaries with the ellipsis inside the limit', () => {
    const clusters = [...new Intl.Segmenter().segment('مُحَمَّدٌ')].map(part => part.segment)
    expect(clusters).toHaveLength(4)
    expect(breadcrumbLabel('مُحَمَّدٌ', { maxChars: 4 })).toBe(`${FSI}مُحَمَّدٌ${PDI}`)
    const short = stripBidiControls(breadcrumbLabel('مُحَمَّدٌ', { maxChars: 3 }))
    expect(short).toBe(`${clusters.slice(0, 2).join('')}…`)
    expect([...new Intl.Segmenter().segment(short)].map(part => part.segment)).toEqual([...clusters.slice(0, 2), '…'])
    expect(breadcrumbLabel('Account settings', { maxChars: 10 })).toBe(`${FSI}Account s…${PDI}`)
    expect(breadcrumbLabel('Family 👨‍👩‍👧‍👦 tree', { maxChars: 10 })).toBe(`${FSI}Family 👨‍👩‍👧‍👦…${PDI}`)
    expect(breadcrumbLabel('ab   ', { maxChars: 3 })).toBe(`${FSI}ab…${PDI}`)
    expect(breadcrumbLabel('   ', { maxChars: 2 })).toBe(`${FSI}…${PDI}`)
  })

  it('defaults to 32 grapheme clusters and leaves the isolate out of the count', () => {
    const text = 'a'.repeat(32)
    expect(breadcrumbLabel(text)).toBe(`${FSI}${text}${PDI}`)
    expect(breadcrumbLabel(`${text}b`)).toBe(`${FSI}${'a'.repeat(31)}…${PDI}`)
    expect(Array.from(stripBidiControls(breadcrumbLabel('ال'.repeat(20), { maxChars: 5 })))).toHaveLength(5)
  })

  it('rejects a limit below one the way truncateText does', () => {
    expect(() => breadcrumbLabel('abc', { maxChars: 0 })).toThrow(TypeError)
    expect(() => breadcrumbLabel('abc', { maxChars: 2.5 })).toThrow(TypeError)
  })
})

describe('breadcrumbSchema', () => {
  const items = [
    { label: 'Home', href: '/' },
    { label: 'المنتجات', href: 'products/' },
    { label: 'Laptops', href: 'https://example.com/laptops' },
    { label: 'Gaming' },
  ]

  it('builds a BreadcrumbList with 1-based positions and absolute urls', () => {
    expect(breadcrumbSchema(items, { baseUrl: 'https://example.com/docs/' })).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://example.com/' },
        { '@type': 'ListItem', position: 2, name: 'المنتجات', item: 'https://example.com/docs/products/' },
        { '@type': 'ListItem', position: 3, name: 'Laptops', item: 'https://example.com/laptops' },
        { '@type': 'ListItem', position: 4, name: 'Gaming' },
      ],
    })
    expect(breadcrumbSchema([])).toEqual({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [] })
  })

  it('keeps logical order for RTL trails', () => {
    const arabic = ['الرئيسية', 'الحساب', 'الأمان'].map(label => ({ label, href: `/x/${label}` }))
    expect(breadcrumbSchema(arabic, { baseUrl: 'https://example.com' }).itemListElement.map(item => item.name))
      .toEqual(['الرئيسية', 'الحساب', 'الأمان'])
  })

  it('needs an absolute baseUrl for relative hrefs and a label for every item', () => {
    expect(() => breadcrumbSchema(items, { baseUrl: '/' })).toThrow(TypeError)
    expect(() => breadcrumbSchema([{ label: 'x', href: 'y' }])).toThrow(TypeError)
    expect(() => breadcrumbSchema([{ label: 'x', href: 'y' }], { baseUrl: 'example.com' })).toThrow(TypeError)
    expect(() => breadcrumbSchema([{ href: '/x' } as never])).toThrow(TypeError)
    expect(() => breadcrumbSchema(['Home'] as never)).toThrow(TypeError)
    expect(breadcrumbSchema([{ label: 'x', href: 'https://example.com/y' }]).itemListElement[0]!.item)
      .toBe('https://example.com/y')
  })
})

describe('schemaToJsonLd', () => {
  it('serialises to JSON that cannot close a script element or leave a string', () => {
    const schema = breadcrumbSchema([{ label: '</script><script>alert(1)</script>', href: '/a?x=1&y=2' }], { baseUrl: 'https://example.com/' })
    const json = schemaToJsonLd(schema)
    expect(json).not.toContain('<')
    expect(json).not.toContain('>')
    expect(json).not.toContain('&')
    expect(json).toContain('\\u003c/script\\u003e')
    expect(JSON.parse(json)).toEqual(schema)
  })

  it('escapes the line and paragraph separators', () => {
    const json = schemaToJsonLd({ name: 'a\u2028b\u2029c' })
    expect(json).toBe('{"name":"a\\u2028b\\u2029c"}')
    expect(JSON.parse(json)).toEqual({ name: 'a\u2028b\u2029c' })
  })

  it('gives an empty string for values JSON cannot serialise', () => {
    expect(schemaToJsonLd(undefined)).toBe('')
    expect(schemaToJsonLd(() => {})).toBe('')
  })
})

describe('breadcrumbAria', () => {
  it('names the landmark and marks only the current page', () => {
    const aria = breadcrumbAria()
    expect(aria.navProps).toEqual({ 'aria-label': 'Breadcrumb' })
    expect(aria.itemProps(true)).toEqual({ 'aria-current': 'page' })
    expect(aria.itemProps(false)).toEqual({})
    expect('aria-current' in aria.itemProps(false)).toBe(false)
  })

  it('keeps an explicit label', () => {
    expect(breadcrumbAria({ label: 'مسار التنقل' }).navProps).toEqual({ 'aria-label': 'مسار التنقل' })
    expect(breadcrumbAria({ label: 'You are here' }).itemProps(true)).toEqual({ 'aria-current': 'page' })
  })
})

describe('breadcrumbToggleLabel', () => {
  it('names the reveal button with the right plural and ignores negative or fractional counts', () => {
    expect(breadcrumbToggleLabel(1)).toBe('Show 1 hidden item')
    expect(breadcrumbToggleLabel(3)).toBe('Show 3 hidden items')
    expect(breadcrumbToggleLabel(3, { expanded: true })).toBe('Hide 3 items')
    expect(breadcrumbToggleLabel(1, { expanded: true })).toBe('Hide 1 item')
    expect(breadcrumbToggleLabel(2.9)).toBe('Show 2 hidden items')
    expect(breadcrumbToggleLabel(-4)).toBe('Show 0 hidden items')
  })
})

describe('breadcrumb exports', () => {
  it('are available from the package root next to the composable and the component', () => {
    for (const name of [
      'breadcrumbAria',
      'breadcrumbLabel',
      'breadcrumbRange',
      'breadcrumbSchema',
      'breadcrumbSeparator',
      'breadcrumbToggleLabel',
      'collapseBreadcrumbs',
      'fitBreadcrumbs',
      'schemaToJsonLd',
      'useBreadcrumbs',
      'BreadcrumbNav',
    ]) {
      expect(publicApi, name).toHaveProperty(name)
    }
  })
})
