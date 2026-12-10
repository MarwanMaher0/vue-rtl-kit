import { describe, expect, it } from 'vitest'
import { pageLabel, paginationRange } from '../src'
import type { PaginationItem } from '../src'

const content = (items: PaginationItem[]): Array<number | '…'> => items.map(item => item.type === 'page' ? item.page : '…')

describe('paginationRange', () => {
  it.each([
    [1, [1, 2, 3, 4, 5, '…', 10], ['ellipsis-end']],
    [4, [1, 2, 3, 4, 5, '…', 10], ['ellipsis-end']],
    [5, [1, '…', 4, 5, 6, '…', 10], ['ellipsis-start', 'ellipsis-end']],
    [10, [1, '…', 6, 7, 8, 9, 10], ['ellipsis-start']],
  ] as const)('keeps seven slots in the default window at page %i', (page, expected, gaps) => {
    const items = paginationRange({ page, pageCount: 10 })
    expect(content(items)).toEqual(expected)
    expect(items.filter(item => item.type === 'ellipsis').map(item => item.key)).toEqual(gaps)
    for (const item of items) {
      if (item.type === 'page') expect(item.key).toBe(`page-${item.page}`)
      else expect(item.page).toBeUndefined()
    }
  })

  it('renders all pages for a small count and supports zero siblings and boundaries', () => {
    expect(content(paginationRange({ page: 1, pageCount: 1 }))).toEqual([1])
    expect(content(paginationRange({ page: 7, pageCount: 7 }))).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(content(paginationRange({ page: 5, pageCount: 100, siblings: 0, boundaries: 0 }))).toEqual(['…', 5, '…'])
    expect(content(paginationRange({ page: 1, pageCount: 100, siblings: 0, boundaries: 0 }))).toEqual([1, 2, '…'])
    expect(content(paginationRange({ page: 22, pageCount: 50, siblings: 2, boundaries: 2 })))
      .toEqual([1, 2, '…', 20, 21, 22, 23, 24, '…', 49, 50])
  })

  it('normalizes non-finite, negative, fractional and out-of-bounds inputs', () => {
    for (const pageCount of [0, -4, -0.5, NaN, Infinity, -Infinity]) {
      expect(paginationRange({ page: 4, pageCount })).toEqual([])
    }
    const first = paginationRange({ page: 1, pageCount: 10 })
    const last = paginationRange({ page: 10, pageCount: 10 })
    expect(paginationRange({ page: -20, pageCount: 10 })).toEqual(first)
    expect(paginationRange({ page: 20, pageCount: 10 })).toEqual(last)
    expect(paginationRange({ page: Infinity, pageCount: 10, siblings: NaN, boundaries: -Infinity })).toEqual(first)
    expect(paginationRange({ page: 5.9, pageCount: 10.9, siblings: 1.8, boundaries: 1.1 }))
      .toEqual(paginationRange({ page: 5, pageCount: 10 }))
    expect(paginationRange({ page: 5, pageCount: 10, siblings: -1, boundaries: -2 }))
      .toEqual(paginationRange({ page: 5, pageCount: 10, siblings: 0, boundaries: 0 }))
  })

  it('allocates only the visible window for very large counts', () => {
    const pageCount = Number.MAX_SAFE_INTEGER
    const items = paginationRange({ page: pageCount - 2, pageCount })
    expect(content(items)).toEqual([1, '…', pageCount - 4, pageCount - 3, pageCount - 2, pageCount - 1, pageCount])
  })

  it('preserves the slot budget, the selected page and boundaries without duplicates or one-page gaps', () => {
    for (const pageCount of [1, 5, 8, 10, 17, 23]) {
      for (const siblings of [0, 1, 3]) {
        for (const boundaries of [0, 1, 3]) {
          for (let page = 1; page <= pageCount; page++) {
            const items = paginationRange({ page, pageCount, siblings, boundaries })
            const pages = items.flatMap(item => item.type === 'page' ? [item.page] : [])
            expect(items).toHaveLength(Math.min(pageCount, 2 * boundaries + 2 * siblings + 3))
            expect(new Set(items.map(item => item.key)).size).toBe(items.length)
            expect(pages).toContain(page)
            expect(pages).toEqual([...new Set(pages)].sort((a, b) => a - b))
            for (let i = 1; i <= Math.min(boundaries, pageCount); i++) {
              expect(pages).toContain(i)
              expect(pages).toContain(pageCount + 1 - i)
            }
            for (let i = 0; i < items.length; i++) {
              if (items[i]!.type !== 'ellipsis') continue
              const previous = items[i - 1]?.page ?? 0
              const next = items[i + 1]?.page ?? pageCount + 1
              expect(next - previous - 1).toBeGreaterThanOrEqual(2)
            }
          }
        }
      }
    }
  })
})

describe('pageLabel', () => {
  it.each([
    ['prev', 'Previous page', 'الصفحة السابقة'],
    ['next', 'Next page', 'الصفحة التالية'],
    ['first', 'First page', 'الصفحة الأولى'],
    ['last', 'Last page', 'الصفحة الأخيرة'],
    ['page', 'Page 3', 'الصفحة ٣'],
    ['of', 'Page 3 of 10', 'الصفحة ٣ من ١٠'],
  ] as const)('localizes the %s label', (kind, en, ar) => {
    expect(pageLabel(3, { kind, total: 10 })).toBe(en)
    expect(pageLabel(3, { kind, total: 10, locale: 'ar' })).toBe(ar)
  })

  it('honors locale defaults and explicit Unicode numbering extensions', () => {
    expect(pageLabel(3)).toBe('Page 3')
    expect(pageLabel(3, { kind: 'of' })).toBe('Page 3')
    expect(pageLabel(3, { locale: 'ar-MA', kind: 'of', total: 10 })).toBe('الصفحة ٣ من ١٠')
    expect(pageLabel(3, { locale: 'ar-MA-u-nu-latn', kind: 'of', total: 10 })).toBe('الصفحة 3 من 10')
    expect(pageLabel(3, { locale: 'en-u-nu-arabext' })).toBe('Page ۳')
    expect(pageLabel(3, { locale: 'fa-IR' })).toBe('Page 3')
  })
})
