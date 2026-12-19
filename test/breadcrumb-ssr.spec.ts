// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  BreadcrumbNav,
  breadcrumbAria,
  breadcrumbLabel,
  breadcrumbSchema,
  breadcrumbSeparator,
  collapseBreadcrumbs,
  fitBreadcrumbs,
  schemaToJsonLd,
  useBreadcrumbs,
} from '../src'

const trail = [
  { label: 'Home', href: '/' },
  { label: 'المنتجات', href: '/products' },
  { label: 'Laptops', href: '/products/laptops' },
  { label: 'Gaming', href: '/products/laptops/gaming' },
  { label: 'Account' },
]

it('runs the Vue-free helpers from the root export without a window or document', () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  expect(breadcrumbSeparator('chevron', 'rtl')).toEqual({ char: '\u2039', mirrored: true })
  expect(collapseBreadcrumbs(trail).visible.map(item => item.label)).toEqual(['Home', 'Gaming', 'Account'])
  expect(fitBreadcrumbs([40, 300, 40, 60], { available: 450, separatorWidth: 8, ellipsisWidth: 20 })).toBe(1)
  expect(breadcrumbLabel('Account (2)')).toBe('\u2068Account (2)\u2069')
  expect(breadcrumbAria().itemProps(true)).toEqual({ 'aria-current': 'page' })
  expect(schemaToJsonLd(breadcrumbSchema(trail, { baseUrl: 'https://example.com' }))).not.toContain('<')
})

it('renders BreadcrumbNav and useBreadcrumbs on the server with RTL separators and escaped JSON-LD', async () => {
  const html = await renderToString(createSSRApp({
    render: () => h(BreadcrumbNav, { items: trail, dir: 'rtl', baseUrl: 'https://example.com/docs/', jsonLd: true }),
  }))
  expect(html).toMatch(/<nav\b[^>]*\bdir="rtl"[^>]*\baria-label="Breadcrumb"/)
  expect(html).toContain('<ol class="rtl-breadcrumb-list"')
  expect(html.match(/data-crumb(?=[ >])/g)).toHaveLength(3)
  expect(html.match(/aria-current="page"/g)).toHaveLength(1)
  expect(html).toContain('dir="ltr">‹</span>')
  expect(html).not.toContain('>›</span>')
  expect(html).toContain('aria-expanded="false" aria-label="Show 2 hidden items"')
  expect(html).toContain('<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList"')
  expect(html).toContain('"item":"https://example.com/products/laptops/gaming"')
  const script = /<script type="application\/ld\+json">([^<]*)<\/script>/.exec(html)![1]!
  expect(script).not.toContain('<')
  expect(JSON.parse(script).itemListElement).toHaveLength(5)
  expect(html.match(/<script/g)).toHaveLength(1)
  expect(html).not.toContain('v-html')

  // A container ref is null on the server: nothing is measured, nothing breaks.
  const container = ref<HTMLElement | null>(null)
  let crumbs!: ReturnType<typeof useBreadcrumbs>
  const custom = await renderToString(createSSRApp(defineComponent({
    setup() {
      crumbs = useBreadcrumbs({ items: trail, container, dir: 'rtl', baseUrl: 'https://example.com' })
      return () => h('nav', { ref: container, ...crumbs.aria.navProps, dir: crumbs.dir.value }, [
        h('ol', crumbs.visible.value.map(item => h('li', { 'data-crumb': '' }, crumbs.label(item)))),
        h('script', { type: 'application/ld+json', innerHTML: schemaToJsonLd(crumbs.schema.value) }),
      ])
    },
  })))
  expect(crumbs.visible.value.map(item => item.label)).toEqual(['Home', 'Gaming', 'Account'])
  expect(crumbs.separator.value.char).toBe('\u2039')
  expect(crumbs.hiddenCount.value).toBe(2)
  expect(crumbs.aria.navProps['aria-label']).toBe('Breadcrumb')
  expect(custom).toContain('<nav aria-label="Breadcrumb" dir="rtl">')
  expect(custom.match(/<li /g)).toHaveLength(3)
  expect(custom).toContain('"position":3,"name":"Laptops"')
})
