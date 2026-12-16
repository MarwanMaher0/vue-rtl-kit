import type { PropType, SlotsType } from 'vue'
import { defineComponent, h, shallowRef, toRef, watch } from 'vue'
import { useTreeFocus } from '../composables/useTreeFocus'
import type { TreeExpanded, TreeId, TreeNode, TreeRow } from '../tree'
import type { Direction } from '../types'

/** A flat, direction-aware ARIA tree. Both models also work uncontrolled. */
export const TreeView = /*#__PURE__*/ defineComponent({
  name: 'TreeView',
  props: {
    nodes: { type: Array as PropType<readonly TreeNode[]>, required: true },
    expanded: { type: [Array, Set] as PropType<TreeExpanded>, default: () => [] },
    active: { type: [String, Number] as PropType<TreeId | null>, default: null },
    dir: { type: String as PropType<Direction>, default: undefined },
  },
  emits: {
    'update:expanded': (_ids: TreeExpanded) => true,
    'update:active': (_id: TreeId | null) => true,
    'select': (_id: TreeId) => true,
  },
  slots: Object as SlotsType<{ label: { row: TreeRow } }>,
  setup(props, { emit, slots }) {
    const expanded = shallowRef(props.expanded)
    const active = shallowRef(props.active)
    watch(() => props.expanded, (ids) => { expanded.value = ids })
    watch(() => props.active, (id) => { active.value = id })
    watch(expanded, (ids) => {
      if (ids !== props.expanded) emit('update:expanded', ids)
    })
    watch(active, (id) => {
      if (id !== props.active) emit('update:active', id)
    })

    const { rows, itemProps, containerProps } = useTreeFocus({
      nodes: toRef(props, 'nodes'), expanded, active,
      dir: () => props.dir,
      onSelect: id => emit('select', id),
    })
    return () => h('div', containerProps, rows.value.map(row => h('div', {
      key: row.id,
      ...itemProps(row.id),
      style: { paddingInlineStart: `${row.level - 1}em` },
    }, slots.label?.({ row }) ?? String(row.id))))
  },
})
