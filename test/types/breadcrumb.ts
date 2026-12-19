import type { ComputedRef, Ref } from 'vue'
import { h, ref } from 'vue'
import {
  BreadcrumbNav,
  breadcrumbAria,
  breadcrumbLabel,
  breadcrumbRange,
  breadcrumbSchema,
  breadcrumbSeparator,
  breadcrumbToggleLabel,
  collapseBreadcrumbs,
  fitBreadcrumbs,
  schemaToJsonLd,
  useBreadcrumbs,
} from 'vue-rtl-kit'
import type {
  BreadcrumbAria,
  BreadcrumbItem,
  BreadcrumbItemProps,
  BreadcrumbLabelOptions,
  BreadcrumbNavProps,
  BreadcrumbRange,
  BreadcrumbSchema,
  BreadcrumbSchemaItem,
  BreadcrumbSeparator,
  BreadcrumbSeparatorKind,
  CollapseBreadcrumbsOptions,
  CollapsedBreadcrumbs,
  FitBreadcrumbsOptions,
  UseBreadcrumbsOptions,
  UseBreadcrumbsReturn,
} from 'vue-rtl-kit'

export interface ProductCrumb extends BreadcrumbItem {
  sku?: string
}

export const items: BreadcrumbItem[] = [
  { label: 'Home', href: '/' },
  { label: 'الإعدادات', href: '/settings' },
  { label: 'Notifications' },
]
export const products: ProductCrumb[] = [{ label: 'Keyboard', href: '/keyboard', sku: 'K-1' }]
export const collapseOptions: CollapseBreadcrumbsOptions = { maxVisible: 3, keepFirst: 1, keepLast: 1 }
export const collapsed: CollapsedBreadcrumbs<BreadcrumbItem> = collapseBreadcrumbs(items, collapseOptions)
export const crumb: BreadcrumbItem | undefined = collapsed.visible[1]
export const range: BreadcrumbRange = breadcrumbRange(items.length)
export const fitted: number = fitBreadcrumbs([40, 300, 40], { available: 450, separatorWidth: 8, ellipsisWidth: 20 })
export const fitOptions: FitBreadcrumbsOptions = { available: 450 }
export const separator: BreadcrumbSeparator = breadcrumbSeparator('arrow', 'rtl')
export const kind: BreadcrumbSeparatorKind = 'dot'
export const labelOptions: BreadcrumbLabelOptions = { dir: 'auto', maxChars: 12 }
export const label: string = breadcrumbLabel('الإعدادات', labelOptions)
export const schema: BreadcrumbSchema = breadcrumbSchema(items, { baseUrl: 'https://example.com/' })
export const entry: BreadcrumbSchemaItem = schema.itemListElement[0]!
export const jsonLd: string = schemaToJsonLd(schema)
export const aria: BreadcrumbAria = breadcrumbAria({ label: 'Trail' })
export const navProps: BreadcrumbNavProps = aria.navProps
export const itemProps: BreadcrumbItemProps = aria.itemProps(false)
export const toggle: string = breadcrumbToggleLabel(2, { expanded: true })

const options: UseBreadcrumbsOptions<ProductCrumb> = {
  items: products,
  dir: ref('rtl'),
  maxVisible: 4,
  keepFirst: 0,
  keepLast: 1,
  maxChars: 16,
  separator: 'slash',
  baseUrl: 'https://example.com',
  container: ref<HTMLElement | null>(null),
}
export const breadcrumbs: UseBreadcrumbsReturn<ProductCrumb> = useBreadcrumbs(options)
export const visible: ComputedRef<ProductCrumb[]> = breadcrumbs.visible
export const expanded: Ref<boolean> = breadcrumbs.isExpanded
export const current: ProductCrumb = visible.value[0]!
export const sku: string | undefined = current.sku
export const isolated: string = breadcrumbs.label({ label: 'x', sku: 'y' })
export const isCurrent: BreadcrumbItemProps = breadcrumbs.aria.itemProps(true)
export const landmark: BreadcrumbNavProps = breadcrumbs.aria.navProps
breadcrumbs.expand()
breadcrumbs.collapse()
useBreadcrumbs({ items: () => products, container: () => null })

export const nav = h(BreadcrumbNav, {
  items,
  dir: 'rtl',
  maxVisible: 3,
  maxChars: 20,
  separator: 'chevron',
  baseUrl: 'https://example.com',
  jsonLd: true,
  toggleLabel: (count, expanded) => (expanded ? `Hide ${count}` : `Show ${count}`),
  'aria-label': 'Trail',
})

h(BreadcrumbNav, { items, toggleLabel: 'إظهار العناصر المخفية' })
// @ts-expect-error toggleLabel is a string or a function
h(BreadcrumbNav, { items, toggleLabel: 1 })

export function slots(component: InstanceType<typeof BreadcrumbNav>): void {
  component.$slots.item?.({ item: items[0]!, index: 0, current: false, label: 'Home' })
  component.$slots.separator?.({ char: '‹', mirrored: true, dir: 'rtl', index: 1 })
}

// @ts-expect-error Items are required and every crumb needs a label.
h(BreadcrumbNav, { items: [{ href: '/' }] })
// @ts-expect-error The separator kinds do not include "pipe".
breadcrumbSeparator('pipe')
// @ts-expect-error A separator needs one of the four kinds.
h(BreadcrumbNav, { items, separator: 'pipe' })
// @ts-expect-error The crumb type must extend BreadcrumbItem.
useBreadcrumbs({ items: [{ text: 'Home' }] })
// @ts-expect-error The current-page flag is a boolean.
aria.itemProps('yes')
// @ts-expect-error The landmark takes a label, not a locale.
breadcrumbAria({ locale: 'ar' })
