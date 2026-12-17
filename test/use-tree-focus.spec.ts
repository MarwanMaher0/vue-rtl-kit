import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { RtlProvider, useTreeFocus } from '../src'
import type { Direction, TreeNode, UseTreeFocusReturn } from '../src'

const folders: TreeNode<string>[] = [
  { id: 'first' },
  { id: 'docs', children: [{ id: 'sub', children: [{ id: 'note' }] }] },
  { id: 'end', children: [{ id: 'last' }] },
]

describe('useTreeFocus', () => {
  it('follows active through the DOM update and distinguishes collapse from removal', async () => {
    const nodes = ref(folders)
    const expanded = ref(new Set(['docs', 'sub']))
    const active = ref<string | null>('note')
    const dir = ref<Direction>('rtl')
    const onSelect = vi.fn()
    let tree!: UseTreeFocusReturn<string>
    const wrapper = mount(defineComponent({
      setup() {
        tree = useTreeFocus({ nodes, expanded, active, dir, onSelect })
        return () => h('section', tree.containerProps, tree.rows.value.map(({ id }) =>
          h('div', { key: id, ...tree.itemProps(id) }, id)))
      },
    }), { attachTo: document.body })
    const current = () => wrapper.get<HTMLElement>('[tabindex="0"]')
    const check = (id: string) => {
      expect(active.value).toBe(id)
      expect(wrapper.findAll('[tabindex="0"]')).toHaveLength(1)
      expect(current().text()).toBe(id)
      expect(document.activeElement).toBe(current().element)
    }
    try {
      expect(tree.containerProps.role).toBe('tree')
      expect(tree.containerProps.onKeydown).toBe(tree.onKeydown)
      current().element.focus()
      expanded.value.delete('docs')
      await nextTick()
      check('docs')
      await current().trigger('keydown', { key: '*' })
      expect(expanded.value).toEqual(new Set(['docs', 'sub', 'end']))
      await current().trigger('keydown', { key: 'ArrowLeft' })
      check('sub')
      dir.value = 'ltr'
      await current().trigger('keydown', { key: 'ArrowLeft' })
      expect(expanded.value.has('sub')).toBe(false)
      await current().trigger('keydown', { key: ' ' })
      expect(onSelect).toHaveBeenCalledWith('sub')
      expect(current().attributes('aria-selected')).toBe('true')
      active.value = 'last'
      await nextTick()
      check('last')
      nodes.value = folders.slice(0, 2)
      await nextTick()
      check('first')
      active.value = 'missing'
      await nextTick()
      check('first')
      nodes.value = []
      await nextTick()
      expect(active.value).toBeNull()
      expect(wrapper.find('[tabindex="0"]').exists()).toBe(false)
      nodes.value = folders
      await nextTick()
      check('first')
    }
    finally {
      wrapper.unmount()
    }
    tree.onKeydown(new KeyboardEvent('keydown', { key: 'End' }))
    expect(active.value).toBe('first')
  })

  it('reads the nearest direction scope and lets a live getter override it', async () => {
    const override = ref<Direction>()
    const expanded = ref<string[]>([])
    const active = ref('docs')
    let tree!: UseTreeFocusReturn<string>
    const Child = defineComponent({
      setup() {
        tree = useTreeFocus({ nodes: ref(folders), active, expanded, dir: () => override.value })
        return () => h('div', tree.containerProps)
      },
    })
    const wrapper = mount(RtlProvider, { props: { dir: 'rtl' }, slots: { default: Child } })
    try {
      expect(tree.containerProps.dir).toBe('rtl')
      tree.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
      expect(expanded.value).toEqual(['docs'])
      override.value = 'ltr'
      await nextTick()
      expect(wrapper.get('[role="tree"]').attributes('dir')).toBe('ltr')
      tree.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
      expect(expanded.value).toEqual([])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('leaves unrelated keys, editable controls, shortcuts and composition alone', () => {
    const scope = effectScope()
    const active = ref('first')
    const tree = scope.run(() => useTreeFocus({ nodes: ref(folders), active, expanded: ref([]) }))!
    const input = document.createElement('input')
    input.onkeydown = tree.onKeydown
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }))
    for (const init of [{ key: 'Tab' }, { ctrlKey: true }, { altKey: true }, { metaKey: true }, { isComposing: true }]) {
      const event = new KeyboardEvent('keydown', { key: 'End', cancelable: true, ...init })
      tree.onKeydown(event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(active.value).toBe('first')
    const end = new KeyboardEvent('keydown', { key: 'End', cancelable: true })
    tree.onKeydown(end)
    expect(end.defaultPrevented).toBe(true)
    expect(active.value).toBe('end')
    scope.stop()
  })
})

describe('useTreeFocus with getters and null input', () => {
  it('accepts getters for nodes and expanded and treats null as empty', async () => {
    const nodes = ref<TreeNode<string>[] | null>(folders)
    const open = ref(['docs'])
    const active = ref<string | null>(null)
    const scope = effectScope()
    const tree = scope.run(() => useTreeFocus({ nodes: () => nodes.value, expanded: () => open.value, active }))!
    expect(tree.rows.value.map(row => row.id)).toEqual(['first', 'docs', 'sub', 'end'])
    expect(active.value).toBe('first')

    tree.itemProps('end').onClick()
    expect(open.value).toEqual(['docs'])

    nodes.value = null
    await nextTick()
    expect(tree.rows.value).toEqual([])
    expect(active.value).toBeNull()
    scope.stop()
  })
})
