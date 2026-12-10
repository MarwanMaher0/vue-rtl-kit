import type { PropType, SlotsType, VNode } from 'vue'
import { defineComponent, h, ref } from 'vue'
import type { PaginationItem } from '../pagination'
import { paginationLanguage, paginationNumber, usePagination } from '../pagination'
import type { Direction } from '../types'

export interface PaginationItemSlotProps {
  item: PaginationItem
  label: string | undefined
  text: string
  current: boolean
}

export interface PaginationArrowSlotProps {
  label: string
  disabled: boolean
  dir: Direction
}

function chevron(right: boolean): VNode {
  return h('svg', {
    width: 16,
    height: 16,
    viewBox: '0 0 16 16',
    'aria-hidden': 'true',
    focusable: 'false',
    style: { verticalAlign: 'middle' },
  }, [h('path', {
    d: 'M9 3 4 8l5 5',
    transform: right ? 'translate(16 0) scale(-1 1)' : undefined,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.5,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  })])
}

/** Direction-aware navigation with a single numbered tab stop. */
export const PaginationNav = /*#__PURE__*/ defineComponent({
  name: 'PaginationNav',
  props: {
    page: { type: Number, default: undefined },
    pageCount: { type: Number, required: true },
    siblings: { type: Number, default: undefined },
    boundaries: { type: Number, default: undefined },
    locale: { type: String, default: undefined },
    dir: { type: String as PropType<Direction>, default: undefined },
  },
  emits: { 'update:page': (page: number) => Number.isSafeInteger(page) && page > 0 },
  slots: Object as SlotsType<{
    item: PaginationItemSlotProps
    prev: PaginationArrowSlotProps
    next: PaginationArrowSlotProps
  }>,
  setup(props, { emit, slots }) {
    const localPage = ref(1)
    const pagination = usePagination({
      page: () => props.page ?? localPage.value,
      pageCount: () => props.pageCount,
      siblings: () => props.siblings,
      boundaries: () => props.boundaries,
      locale: () => props.locale,
      dir: () => props.dir,
      onPageChange(page) {
        if (props.page === undefined) localPage.value = page
        emit('update:page', page)
      },
    })
    const { items, locale, dir, navRef, onKeydown, ariaLabel, tabIndex, goTo } = pagination

    function arrow(kind: 'prev' | 'next'): VNode {
      const disabled = !(kind === 'prev' ? pagination.canPrev : pagination.canNext).value
      const label = ariaLabel(kind)!
      const right = (kind === 'prev') === (dir.value === 'rtl')
      return h('button', {
        key: kind,
        class: `rtl-pagination-${kind}`,
        type: 'button',
        'aria-label': label,
        disabled,
        tabindex: -1,
        onClick: pagination[kind],
      }, slots[kind]?.({ label, disabled, dir: dir.value }) ?? [chevron(right)])
    }

    return () => {
      const lang = paginationLanguage(locale.value)
      return h('nav', {
        ref: navRef,
        class: 'rtl-pagination',
        style: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.25em' },
        dir: dir.value,
        lang,
        'aria-label': lang === 'ar' ? 'ترقيم الصفحات' : 'Pagination',
        onKeydown,
      }, [arrow('prev'), ...items.value.map((item) => {
        const index = tabIndex(item)
        const current = index === 0
        const label = ariaLabel(item)
        const text = item.type === 'page' ? paginationNumber(item.page, locale.value) : '…'
        const content = slots.item?.({ item, label, text, current }) ?? text
        return item.type === 'ellipsis'
          ? h('span', { key: item.key, class: 'rtl-pagination-ellipsis', 'aria-hidden': 'true' }, content)
          : h('button', {
              key: item.key,
              class: 'rtl-pagination-page',
              type: 'button',
              'data-page': item.page,
              'aria-current': current ? 'page' : undefined,
              'aria-label': label,
              tabindex: index,
              onClick: () => goTo(item.page),
            }, content)
      }), arrow('next')])
    }
  },
})
