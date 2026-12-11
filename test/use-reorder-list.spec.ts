import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, watch } from 'vue'
import { createDirectionState, directionScopeKey, FSI, PDI, useReorderList } from '../src'
import type { ReorderChange } from '../src'

function keydown(key: string, init: KeyboardEventInit = {}) {
  return new KeyboardEvent('keydown', { key, cancelable: true, ...init })
}

describe('useReorderList', () => {
  it('renders an isolated preview then writes exactly once on drop', () => {
    const first = { id: 1, label: 'Plan (Q4)' }
    const second = { id: 2, label: 'مرحبا' }
    const third = { id: 3, label: 'Other' }
    const model = ref([first, second, third])
    const original = model.value
    const tracked = vi.fn()
    const stop = watch(model, tracked, { flush: 'sync' })
    try {
      const reorder = useReorderList(model, { getKey: item => item.id, getLabel: item => item.label, locale: 'ar-MA' })
      expect(reorder.items.value).toBe(original)
      expect(reorder.itemProps(1).tabindex).toBe(0)
      expect(reorder.itemProps(2).tabindex).toBe(-1)
      expect(reorder.itemProps(1)['aria-roledescription']).toContain('إعادة الترتيب')
      expect(reorder.itemProps(1)).not.toHaveProperty('aria-grabbed')

      const press = (key: string) => reorder.itemProps(1).onKeydown(keydown(key))
      press(' ')
      expect(reorder.grabbedKey.value).toBe(1)
      expect(reorder.itemProps(1)['data-grabbed']).toBe('true')
      expect(reorder.announcement.value).toContain(`${FSI}Plan (Q4)${PDI}`)
      press('ArrowDown')
      expect(reorder.items.value.map(item => item.id)).toEqual([2, 1, 3])
      expect(reorder.announcement.value).toContain('٢ من ٣')
      press('End')
      expect(reorder.items.value.map(item => item.id)).toEqual([2, 3, 1])
      expect(reorder.items.value[2]).toBe(original[0])
      expect(model.value).toBe(original)
      expect(tracked).not.toHaveBeenCalled()
      press('Enter')
      expect(reorder.items.value).toBe(model.value)
      expect(model.value.map(item => item.id)).toEqual([2, 3, 1])
      expect(reorder.grabbedKey.value).toBeNull()
      expect(reorder.itemProps(1)['data-grabbed']).toBeUndefined()
      expect(reorder.itemProps(1).tabindex).toBe(0)
      expect(tracked).toHaveBeenCalledTimes(1)
    }
    finally {
      stop()
    }
  })

  it('uses a controlled callback instead of assigning, and does not commit no-ops', () => {
    const model = ref(['a', 'b', 'c', 'd'])
    const original = model.value
    const onReorder = vi.fn<(change: ReorderChange<string>) => void>()
    const reorder = useReorderList(model, { getKey: item => item, onReorder })
    reorder.grab('b')
    reorder.moveTo(1)
    reorder.drop()
    reorder.grab('a')
    reorder.moveBy(2)
    reorder.moveTo(0)
    reorder.drop()
    expect(onReorder).not.toHaveBeenCalled()
    reorder.grab('b')
    reorder.moveBy(1)
    reorder.moveBy(1)
    reorder.drop()
    expect(onReorder).toHaveBeenCalledTimes(1)
    expect(onReorder).toHaveBeenCalledWith({ from: 1, to: 3, items: ['a', 'c', 'd', 'b'] })
    expect(model.value).toBe(original)
    expect(reorder.items.value).toBe(original)
  })

  it.each([
    ['en', 'Reordering cancelled for', 'Position 2 of 2.'],
    ['ar-MA', 'أُلغي ترتيب', 'الموضع ٢ من ٢.'],
    ['ar-u-nu-latn', 'أُلغي ترتيب', 'الموضع 2 من 2.'],
  ])('cancels with the restored position in %s on Escape, Tab, and Shift+Tab', (locale, action, position) => {
    const model = ref(['a', 'INV-12'])
    const original = model.value
    const onReorder = vi.fn()
    const reorder = useReorderList(model, { getKey: item => item, onReorder, locale })
    for (const event of [keydown('Escape'), keydown('Tab'), keydown('Tab', { shiftKey: true })]) {
      reorder.grab('INV-12')
      reorder.moveTo(0)
      expect(reorder.items.value[0]).toBe('INV-12')
      reorder.itemProps('INV-12').onKeydown(event)
      expect(event.defaultPrevented).toBe(event.key === 'Escape')
      expect(reorder.grabbedKey.value).toBeNull()
      expect(reorder.items.value).toBe(original)
      expect(reorder.announcement.value).toBe(`${action} ${FSI}INV-12${PDI}. ${position}`)
    }
    expect(onReorder).not.toHaveBeenCalled()
  })

  it('discards a stale preview on replacement, in-place edits, and key changes', async () => {
    const model = ref([{ id: 'a' }, { id: 'b' }])
    const onReorder = vi.fn()
    const reorder = useReorderList(model, { getKey: item => item.id, onReorder })
    reorder.grab('b')
    reorder.moveBy(-1)
    model.value = [{ id: 'a' }, { id: 'b' }]
    expect(reorder.items.value).toBe(model.value)
    expect(reorder.grabbedKey.value).toBeNull()
    reorder.drop()
    expect(onReorder).not.toHaveBeenCalled()
    reorder.grab('b')
    model.value.reverse()
    await nextTick()
    expect(reorder.grabbedKey.value).toBeNull()
    expect(reorder.announcement.value).toContain('cancelled')
    reorder.grab('b')
    model.value[0]!.id = 'c'
    await nextTick()
    expect(reorder.grabbedKey.value).toBeNull()
    expect(reorder.itemProps('c').tabindex).toBe(0)
  })

  it('checks duplicate keys and handles empty and single lists', async () => {
    expect(() => useReorderList(ref(['a', 'a']), { getKey: item => item })).toThrow(RangeError)
    const model = ref<string[]>([])
    const reorder = useReorderList(model, { getKey: item => item })
    reorder.grab('a')
    reorder.moveTo(5)
    expect(reorder.grabbedKey.value).toBeNull()
    expect(reorder.items.value).toEqual([])
    expect(reorder.itemProps('a').tabindex).toBe(-1)
    model.value.push('a')
    reorder.grab('a')
    reorder.moveBy(-1)
    expect(reorder.items.value).toBe(model.value)
    expect(reorder.announcement.value).toContain('boundary')
    expect(reorder.announcement.value).toContain('1 of 1')
    reorder.drop()
    await nextTick()
  })

  it('clamps oversized grid moves and ignores modified, IME and repeat activation keys', () => {
    const model = ref(['a', 'b', 'c', 'd'])
    const reorder = useReorderList(model, { getKey: item => item, orientation: 'grid', columns: 3 })
    const press = (event: KeyboardEvent) => reorder.itemProps('b').onKeydown(event)
    press(keydown('Enter'))
    for (const init of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }, { isComposing: true }]) {
      const event = keydown('ArrowDown', init)
      press(event)
      expect(event.defaultPrevented).toBe(false)
    }
    press(keydown('Enter', { repeat: true }))
    expect(reorder.grabbedKey.value).toBe('b')
    expect(reorder.items.value).toBe(model.value)
    press(keydown('ArrowDown'))
    expect(reorder.items.value).toEqual(['a', 'c', 'd', 'b'])
    expect(reorder.announcement.value).toContain('boundary')
    expect(reorder.announcement.value).toContain('4 of 4')
    press(keydown('Home'))
    expect(reorder.items.value).toEqual(['b', 'a', 'c', 'd'])
    reorder.abort()
    expect(reorder.items.value).toBe(model.value)
  })

  it('uses explicit direction, then scope direction, then locale', () => {
    const scope = createDirectionState({ dir: 'ltr', locale: 'ar' })
    const dir = ref<'rtl' | undefined>()
    const options = { getKey: (item: string) => item, orientation: 'horizontal' as const, dir, locale: 'ar' }
    const model = ref(['a', 'b', 'c'])
    const app = createApp({}).provide(directionScopeKey, { ...scope, isRoot: false })
    const scoped = app.runWithContext(() => useReorderList(model, options))
    scoped.grab('b')
    scoped.itemProps('b').onKeydown(keydown('ArrowRight'))
    expect(scoped.items.value).toEqual(['a', 'c', 'b'])
    scoped.abort()
    dir.value = 'rtl'
    scoped.grab('b')
    scoped.itemProps('b').onKeydown(keydown('ArrowRight'))
    expect(scoped.items.value).toEqual(['b', 'a', 'c'])
    dir.value = undefined
    const unscoped = useReorderList(model, options)
    unscoped.grab('b')
    unscoped.itemProps('b').onKeydown(keydown('ArrowRight'))
    expect(unscoped.items.value).toEqual(['b', 'a', 'c'])
  })

  it('uses the handle label by default, and ignores events from nested controls', async () => {
    const wrapper = mount({
      setup() {
        const reorder = useReorderList(ref(['a', 'b']), { getKey: item => item })
        return () => h('div', [
          h('div', { ...reorder.itemProps('a'), 'aria-label': 'Plan (Q4)' }, [h('input')]),
          h('p', reorder.announcement.value),
        ])
      },
    })
    try {
      await wrapper.get('input').trigger('keydown', { key: ' ' })
      expect(wrapper.get('p').text()).toBe('')
      await wrapper.get('[aria-label]').trigger('keydown', { key: 'Enter' })
      expect(wrapper.get('p').text()).toContain(`${FSI}Plan (Q4)${PDI}`)
    }
    finally {
      wrapper.unmount()
    }
  })
})
