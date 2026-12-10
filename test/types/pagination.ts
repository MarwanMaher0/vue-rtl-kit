import type { ComputedRef, Ref } from 'vue'
import { h, ref } from 'vue'
import { pageLabel, PaginationNav, paginationRange, usePagination } from 'vue-rtl-kit'
import type { PaginationItem, PaginationRangeOptions, UsePaginationOptions, UsePaginationReturn } from 'vue-rtl-kit'

export const rangeOptions: PaginationRangeOptions = { page: 5, pageCount: 10, siblings: 2, boundaries: 1 }
export const items: PaginationItem[] = paginationRange(rangeOptions)
export const label: string = pageLabel(5, { locale: 'ar', kind: 'of', total: 10 })

const model = ref(4)
export const options: UsePaginationOptions = {
  page: model,
  pageCount: () => 10,
  locale: ref('ar'),
  dir: () => 'rtl',
}
export const pagination: UsePaginationReturn = usePagination(options)
export const canNext: ComputedRef<boolean> = pagination.canNext
export const navRef: Ref<HTMLElement | null> = pagination.navRef
export const index: 0 | -1 = pagination.tabIndex(items[0]!)
export const keydown: (event: KeyboardEvent) => void = pagination.onKeydown
pagination.page.value = 2
usePagination({ page: () => model.value, pageCount: 10, onPageChange: page => { model.value = page } })
export const nav = h(PaginationNav, { pageCount: 10, 'onUpdate:page': (page: number) => { model.value = page } })

export function slots(nav: InstanceType<typeof PaginationNav>): void {
  nav.$slots.item?.({ item: { type: 'page', key: 'page-1', page: 1 }, label: 'Page 1', text: '1', current: true })
  nav.$slots.prev?.({ label: 'Previous page', disabled: true, dir: 'ltr' })
  nav.$slots.next?.({ label: 'Next page', disabled: false, dir: 'rtl' })
}

// @ts-expect-error A page item requires its numeric page.
export const missingPage: PaginationItem = { type: 'page', key: 'page-1' }
// @ts-expect-error The page count is required.
usePagination({ page: 1 })
// @ts-expect-error The supported label kinds do not include "current".
pageLabel(2, { kind: 'current' })
