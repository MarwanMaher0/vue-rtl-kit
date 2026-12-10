import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, effectScope, h, nextTick, onUpdated, ref } from 'vue'
import { usePagination } from '../src'
import type { UsePaginationReturn } from '../src'

describe('usePagination', () => {
  it('writes to a mutable ref and derives its page, labels and controls from reactive options', () => {
    const model = ref(5)
    const count = ref(10)
    const boundaries = ref(1)
    const siblings = ref(1)
    const locale = ref('en')
    const scope = effectScope()
    try {
      const pagination = scope.run(() => usePagination({
        page: model, pageCount: count, boundaries, siblings: () => siblings.value, locale,
      }))!
      const { items, page, canPrev, canNext, dir, ariaLabel, tabIndex } = pagination
      const current = () => items.value.find(item => tabIndex(item) === 0)!
      expect(items.value).toHaveLength(7)
      expect(current().page).toBe(5)
      expect(ariaLabel(current())).toBe('Page 5')
      expect(ariaLabel('of')).toBe('Page 5 of 10')
      expect(ariaLabel(items.value.find(item => item.type === 'ellipsis')!)).toBeUndefined()
      expect([canPrev.value, canNext.value, dir.value]).toEqual([true, true, 'ltr'])

      pagination.next()
      expect(model.value).toBe(6)
      pagination.prev()
      expect(model.value).toBe(5)
      pagination.first()
      expect(model.value).toBe(1)
      expect(canPrev.value).toBe(false)
      pagination.last()
      expect(model.value).toBe(10)
      expect(canNext.value).toBe(false)
      pagination.goTo(6.9)
      expect(model.value).toBe(6)
      page.value = 5
      expect(model.value).toBe(5)

      boundaries.value = 0
      siblings.value = 0
      locale.value = 'ar-MA'
      expect(items.value.map(item => item.key)).toEqual(['ellipsis-start', 'page-5', 'ellipsis-end'])
      expect(ariaLabel(current())).toBe('الصفحة ٥')
      expect(ariaLabel('next')).toBe('الصفحة التالية')
      expect(dir.value).toBe('rtl')

      count.value = 3
      expect(page.value).toBe(3)
      expect(current().page).toBe(3)
      expect(canNext.value).toBe(false)
      count.value = 0
      expect(page.value).toBe(0)
      expect(items.value).toEqual([])
      expect([canPrev.value, canNext.value]).toEqual([false, false])
      pagination.last()
      expect(model.value).toBe(5)
    }
    finally {
      scope.stop()
    }
  })

  it('supports a numeric initial page and controlled getters without writing to the parent', () => {
    const scope = effectScope()
    try {
      scope.run(() => {
        const local = usePagination({ page: 0, pageCount: 8 })
        expect(local.page.value).toBe(1)
        local.next()
        local.goTo(100)
        expect(local.page.value).toBe(8)
        local.goTo(NaN)
        expect(local.page.value).toBe(1)

        const model = ref(4)
        const changed = vi.fn()
        const controlled = usePagination({ page: () => model.value, pageCount: 8, onPageChange: changed })
        controlled.goTo(4)
        expect(changed).not.toHaveBeenCalled()
        controlled.next()
        expect(changed.mock.calls).toEqual([[5]])
        expect(controlled.page.value).toBe(4)
        expect(model.value).toBe(4)
        model.value = 5
        expect(controlled.page.value).toBe(5)
        const readonly = usePagination({ page: computed(() => model.value), pageCount: 8 })
        readonly.last()
        expect(readonly.page.value).toBe(5)
      })
    }
    finally {
      scope.stop()
    }
  })

  it('handles only unmodified directional navigation keys and respects canceled events', () => {
    const scope = effectScope()
    try {
      scope.run(() => {
        const pageCount = ref(10)
        const dir = ref<'ltr' | 'rtl'>('rtl')
        const pagination = usePagination({ page: 4, pageCount, dir })
        const press = (key: string, options: KeyboardEventInit = {}, canceled = false): boolean => {
          const event = new KeyboardEvent('keydown', { key, cancelable: true, ...options })
          if (canceled) event.preventDefault()
          pagination.onKeydown(event)
          return event.defaultPrevented
        }
        for (const option of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey', 'isComposing'] as const) {
          expect(press('ArrowLeft', { [option]: true })).toBe(false)
        }
        expect(press('Escape')).toBe(false)
        expect(press('End', {}, true)).toBe(true)
        expect(pagination.page.value).toBe(4)
        expect(press('ArrowLeft')).toBe(true)
        expect(pagination.page.value).toBe(5)
        expect(press('ArrowRight')).toBe(true)
        expect(pagination.page.value).toBe(4)
        dir.value = 'ltr'
        expect(press('ArrowRight')).toBe(true)
        expect(pagination.page.value).toBe(5)
        expect(press('ArrowLeft')).toBe(true)
        expect(pagination.page.value).toBe(4)
        expect(press('End')).toBe(true)
        expect(pagination.page.value).toBe(10)
        expect(press('Home')).toBe(true)
        expect(pagination.page.value).toBe(1)
        pageCount.value = 0
        expect(press('End')).toBe(false)
      })
    }
    finally {
      scope.stop()
    }
  })

  it('restores browser focus after a range changes, without stealing outside focus', async () => {
    const model = ref(5)
    const count = ref(20)
    let pagination!: UsePaginationReturn
    let moveFocusOnUpdate = false
    const outsideRef = ref<HTMLButtonElement | null>(null)
    const wrapper = mount(defineComponent({
      setup() {
        pagination = usePagination({ page: model, pageCount: count })
        const { items, navRef, tabIndex, onKeydown, goTo, page } = pagination
        onUpdated(() => { if (moveFocusOnUpdate) outsideRef.value?.focus() })
        return () => h('div', [
          h('button', { ref: outsideRef, type: 'button' }, 'Outside'),
          h('nav', { ref: navRef, onKeydown }, items.value.map(item => item.type === 'ellipsis'
            ? h('span', { key: item.key, 'aria-hidden': 'true' }, '…')
            : h('button', {
                key: item.key,
                type: 'button',
                'data-page': item.page,
                'aria-current': item.page === page.value ? 'page' : undefined,
                tabindex: tabIndex(item),
                onClick: () => goTo(item.page),
              }, String(item.page)))),
        ])
      },
    }), { attachTo: document.body })

    const pageButton = (n: number): HTMLButtonElement => wrapper.get<HTMLButtonElement>(`button[data-page="${n}"]`).element
    const expectSelectedFocus = (n: number): void => {
      expect(document.activeElement).toBe(pageButton(n))
      expect(wrapper.findAll('nav [tabindex="0"]').map(button => button.element)).toEqual([pageButton(n)])
    }
    const settle = async (): Promise<void> => {
      await nextTick()
      await nextTick()
    }
    try {
      const initial = pageButton(5)
      initial.focus()
      expectSelectedFocus(5)
      await wrapper.get('button[data-page="5"]').trigger('keydown', { key: 'End' })
      await settle()
      expect(model.value).toBe(20)
      expect(initial.isConnected).toBe(false)
      expectSelectedFocus(20)

      count.value = 3
      await settle()
      expectSelectedFocus(3)

      moveFocusOnUpdate = true
      pagination.first()
      await settle()
      expect(wrapper.get('[aria-current="page"]').element).toBe(pageButton(1))
      expect(document.activeElement).toBe(outsideRef.value)

      moveFocusOnUpdate = false
      pagination.next()
      await settle()
      expect(wrapper.get('[aria-current="page"]').element).toBe(pageButton(2))
      expect(document.activeElement).toBe(outsideRef.value)
    }
    finally {
      wrapper.unmount()
    }
  })
})
