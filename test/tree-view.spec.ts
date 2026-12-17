import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { TreeView } from '../src'
import type { TreeExpanded, TreeId, TreeRow } from '../src'

const nodes = [{ id: 'files', children: [{ id: 'notes' }] }, { id: 'other' }]

describe('TreeView', () => {
  it('syncs both v-models, scoped labels, logical indentation and focus on external collapse', async () => {
    const expanded = ref<TreeExpanded>([])
    const active = ref<TreeId | null>(null)
    const wrapper = mount(defineComponent({
      setup() {
        return () => h(TreeView, {
          'aria-label': 'Files',
          nodes,
          'dir': 'rtl',
          'expanded': expanded.value,
          'active': active.value,
          'onUpdate:expanded': (ids: TreeExpanded) => { expanded.value = ids },
          'onUpdate:active': (id: TreeId | null) => { active.value = id },
        }, { label: ({ row }: { row: TreeRow }) => h('b', `${row.level}: ${row.id}`) })
      },
    }), { attachTo: document.body })
    try {
      await nextTick()
      expect(wrapper.attributes()).toMatchObject({ role: 'tree', dir: 'rtl', 'aria-label': 'Files' })
      expect(active.value).toBe('files')
      const branch = wrapper.get<HTMLElement>('[tabindex="0"]')
      branch.element.focus()
      await branch.trigger('keydown', { key: 'ArrowLeft' })
      expect(expanded.value).toEqual(['files'])
      await branch.trigger('keydown', { key: 'ArrowLeft' })
      expect(active.value).toBe('notes')
      const child = wrapper.get<HTMLElement>('[aria-level="2"]')
      expect(child.get('b').text()).toBe('2: notes')
      expect(child.attributes('style')).toBe('padding-inline-start: 1em;')
      expect(child.attributes('aria-expanded')).toBeUndefined()
      expect(document.activeElement).toBe(child.element)
      expanded.value = []
      await nextTick()
      expect(active.value).toBe('files')
      expect(document.activeElement).toBe(branch.element)
      active.value = 'other'
      await nextTick()
      expect(document.activeElement?.textContent).toBe('1: other')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('also works uncontrolled, with text-only fallback labels, clicks and keyboard selection', async () => {
    const wrapper = mount(TreeView, { props: { nodes: [] } })
    expect(wrapper.find('[role="treeitem"]').exists()).toBe(false)
    await wrapper.setProps({ nodes: [{ id: 0, children: [{ id: '<img>' }] }] })
    const root = wrapper.get('[role="treeitem"]')
    await root.trigger('click')
    expect(wrapper.emitted('update:expanded')).toEqual([[[0]]])
    const child = wrapper.get('[aria-level="2"]')
    expect(child.text()).toBe('<img>')
    expect(wrapper.find('img').exists()).toBe(false)
    await child.trigger('focus')
    await child.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('select')).toEqual([[0], ['<img>']])
    expect(child.attributes('tabindex')).toBe('0')
    await root.trigger('click')
    expect(wrapper.find('[aria-level="2"]').exists()).toBe(false)
    expect(root.attributes('tabindex')).toBe('0')
    wrapper.unmount()
  })
})
