import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { TreeView } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('mirrors real tree arrow keys and inline padding after a live direction change', async () => {
  const host = attachHost(document.createElement('section'))
  const wrapper = mount(TreeView, {
    attachTo: host,
    props: { nodes: [{ id: 'docs', children: [{ id: 'ملف' }] }, { id: 'last' }], dir: 'rtl' },
  })
  const root = wrapper.get<HTMLElement>('[role="treeitem"]').element
  function focused(label: string): void {
    const stops = wrapper.findAll('[tabindex="0"]')
    expect(stops).toHaveLength(1)
    expect(stops[0]!.text()).toBe(label)
    expect(document.activeElement).toBe(stops[0]!.element)
  }
  try {
    root.focus()
    for (const dir of ['rtl', 'ltr'] as const) {
      await wrapper.setProps({ dir })
      expect(getComputedStyle(root).direction).toBe(dir)
      const enter = dir === 'rtl' ? '{ArrowLeft}' : '{ArrowRight}'
      const leave = dir === 'rtl' ? '{ArrowRight}' : '{ArrowLeft}'
      await userEvent.keyboard(enter)
      focused('docs')
      expect(root.getAttribute('aria-expanded')).toBe('true')
      await userEvent.keyboard(enter)
      focused('ملف')
      const style = getComputedStyle(document.activeElement!)
      expect(parseFloat(dir === 'rtl' ? style.paddingRight : style.paddingLeft)).toBeGreaterThan(0)
      await userEvent.keyboard('{ArrowDown}')
      focused('last')
      await userEvent.keyboard('{ArrowUp}')
      focused('ملف')
      await userEvent.keyboard(leave)
      focused('docs')
      await userEvent.keyboard(leave)
      expect(root.getAttribute('aria-expanded')).toBe('false')
      expect(wrapper.find('[aria-level="2"]').exists()).toBe(false)
      focused('docs')
    }
  }
  finally {
    wrapper.unmount()
  }
})
