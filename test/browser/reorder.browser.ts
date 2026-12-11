import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { FSI, PDI, useReorderList } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('moves a grabbed item visually right in RTL and restores its order and focus on Escape', async () => {
  const original = ['A', 'Plan (Q4)', 'C']
  const model = ref([...original])
  const wrapper = mount(defineComponent({
    setup() {
      const reorder = useReorderList(model, { getKey: item => item, orientation: 'horizontal', locale: 'ar-MA' })
      return () => h('section', { dir: 'rtl', lang: 'ar' }, [
        h('ul', { style: 'display: flex; gap: 16px' }, reorder.items.value.map(item => h('li', { key: item }, [
          h('button', { ...reorder.itemProps(item), type: 'button', 'data-key': item }, [h('bdi', item)]),
        ]))),
        h('p', { 'aria-live': 'polite' }, reorder.announcement.value),
        h('button', { type: 'button', id: 'after' }, 'After'),
      ])
    },
  }), { attachTo: attachHost(document.createElement('div')) })

  const buttons = () => wrapper.findAll<HTMLButtonElement>('li button')
  const order = () => buttons().map(button => button.text())
  const item = () => wrapper.get<HTMLButtonElement>('[data-key="Plan (Q4)"]')
  const x = () => item().element.getBoundingClientRect().x
  const live = () => wrapper.get('[aria-live="polite"]').text()
  const press = async (keys: string): Promise<void> => {
    await userEvent.keyboard(keys)
    await nextTick()
  }

  try {
    expect(getComputedStyle(wrapper.get('ul').element).direction).toBe('rtl')
    expect(buttons()[0]!.element.getBoundingClientRect().x).toBeGreaterThan(x())
    const initialX = x()
    const originalRef = model.value
    buttons()[0]!.element.focus()
    await press('{ArrowLeft}')
    expect(document.activeElement).toBe(item().element)
    expect(wrapper.findAll('[tabindex="0"]').map(node => node.element)).toEqual([item().element])

    await press(' ')
    expect(item().attributes('data-grabbed')).toBe('true')
    await press('{ArrowRight}')
    expect(order()).toEqual(['Plan (Q4)', 'A', 'C'])
    expect(x()).toBeGreaterThan(initialX)
    expect(model.value).toBe(originalRef)
    expect(model.value).toEqual(original)
    expect(document.activeElement).toBe(item().element)
    expect(live()).toContain(`${FSI}Plan (Q4)${PDI}`)
    expect(live()).toContain('١ من ٣')

    await press('{Escape}')
    expect(order()).toEqual(original)
    expect(x()).toBeCloseTo(initialX)
    expect(document.activeElement).toBe(item().element)
    expect(item().attributes('data-grabbed')).toBeUndefined()

    await press('{Enter}{ArrowRight}')
    await userEvent.tab()
    await nextTick()
    expect(order()).toEqual(original)
    expect(document.activeElement).toBe(wrapper.get('#after').element)
  }
  finally {
    wrapper.unmount()
  }
})
