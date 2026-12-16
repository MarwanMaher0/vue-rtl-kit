import { h, ref } from 'vue'
import type { ComputedRef } from 'vue'
import { treeAria, treeFlatten, treeKeyboard, TreeView, useTreeFocus } from 'vue-rtl-kit'
import type {
  TreeAriaAttrs, TreeAriaOptions, TreeContainerProps, TreeExpanded, TreeId, TreeItemProps,
  TreeKeyboardOptions, TreeKeyboardResult, TreeNode, TreeRow, UseTreeFocusOptions, UseTreeFocusReturn,
} from 'vue-rtl-kit'

const nodes = ref<TreeNode<string>[]>([{ id: 'a', children: [{ id: 'b' }] }])
const expanded = ref<string[]>(['a'])
const active = ref<string | null>(null)
const rows: TreeRow<string>[] = treeFlatten(nodes.value, expanded.value)
const options: TreeKeyboardOptions<string> = { rows, activeId: 'b', dir: 'rtl', selectionMode: 'multiple' }
export const action: TreeKeyboardResult<string> | null = treeKeyboard('ArrowLeft', options)
const aria: TreeAriaOptions = { selected: true, label: 'Folder' }
export const attrs: TreeAriaAttrs = treeAria(rows[0]!, aria)
const focusOptions: UseTreeFocusOptions<string> = { nodes, expanded, active, dir: () => 'rtl', onSelect: id => id.toUpperCase() }
const focus: UseTreeFocusReturn<string> = useTreeFocus(focusOptions)
export const visible: ComputedRef<TreeRow<string>[]> = focus.rows
export const item: TreeItemProps = focus.itemProps('a')
export const tab: 0 | -1 = item.tabindex
export const container: TreeContainerProps = focus.containerProps
export const keydown: (event: KeyboardEvent) => void = focus.onKeydown
useTreeFocus({ nodes, expanded: ref(new Set<string>()), active, dir: ref('ltr' as const) })
export const view = h(TreeView, {
  nodes: nodes.value, dir: 'rtl', expanded: expanded.value, active: active.value,
  'onUpdate:expanded': (_ids: TreeExpanded) => {},
  'onUpdate:active': (_id: TreeId | null) => {},
})
export function slot(view: InstanceType<typeof TreeView>): void {
  view.$slots.label?.({ row: rows[0]! })
}

// @ts-expect-error Each node requires an id.
treeFlatten([{ children: [] }], [])
// @ts-expect-error Only single and multiple selection are supported.
treeKeyboard('Enter', { rows, activeId: 'a', selectionMode: 'range' })
// @ts-expect-error Direction must be resolved to ltr or rtl.
useTreeFocus({ nodes, expanded, active, dir: () => 'auto' })
