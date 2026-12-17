import type { ComponentPublicInstance, ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentScope, hasInjectionContext, inject, isReadonly, isRef, onScopeDispose, reactive, shallowRef, toValue, watch } from 'vue'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { TreeAriaAttrs, TreeExpanded, TreeId, TreeNode, TreeRow } from '../tree'
import { treeAria, treeFlatten, treeKeyboard } from '../tree'
import type { Direction } from '../types'

export interface UseTreeFocusOptions<Id extends TreeId = TreeId> {
  /** A ref or getter; `null` / `undefined` mean no nodes. */
  nodes: MaybeRefOrGetter<readonly TreeNode<Id>[] | null | undefined>
  /** A ref or getter. A getter is read-only, so keyboard and click expansion is not written back. */
  expanded: MaybeRefOrGetter<TreeExpanded<Id> | null | undefined>
  active: Ref<Id | null>
  dir?: MaybeRefOrGetter<Direction | undefined>
  onSelect?: (id: Id) => void
}

export interface TreeItemProps extends TreeAriaAttrs {
  tabindex: 0 | -1
  ref: (element: Element | ComponentPublicInstance | null) => void
  onFocus: () => void
  onClick: () => void
}

export interface TreeContainerProps {
  role: 'tree'
  dir: Direction
  onKeydown: (event: KeyboardEvent) => void
}

export interface UseTreeFocusReturn<Id extends TreeId = TreeId> {
  rows: ComputedRef<TreeRow<Id>[]>
  onKeydown: (event: KeyboardEvent) => void
  itemProps: (id: Id) => TreeItemProps
  containerProps: TreeContainerProps
}

/** Bind containerProps once and itemProps(id) on each visible treeitem. */
export function useTreeFocus<Id extends TreeId>({
  nodes, expanded, active, dir, onSelect,
}: UseTreeFocusOptions<Id>): UseTreeFocusReturn<Id> {
  const scope = hasInjectionContext() ? inject(directionScopeKey, null) ?? inject(rtlInstanceKey, null) : null
  const rows = computed(() => treeFlatten(toValue(nodes), toValue(expanded)))
  const byId = computed(() => new Map(rows.value.map(row => [row.id, row])))
  const selected = shallowRef<Id | null>(null)
  const elements = new Map<Id, HTMLElement>()
  let disposed = false
  if (getCurrentScope()) onScopeDispose(() => {
    disposed = true
    elements.clear()
  })

  // Walk the previous parent chain only when a row disappears. A removal
  // falls back to the first row; a newly closed branch takes focus itself.
  watch([byId, active], ([visible, id], [previous]) => {
    if (id !== null && visible.has(id)) return
    let parent = id !== null ? previous?.get(id)?.parentId : null
    while (parent != null) {
      const row = visible.get(parent)
      if (row?.hasChildren && !row.expanded) {
        active.value = parent
        return
      }
      parent = previous?.get(parent)?.parentId
    }
    active.value = rows.value[0]?.id ?? null
  }, { immediate: true })

  // Run after Vue patches the rows and sets their refs, before nextTick resolves.
  watch(active, (id) => {
    if (id !== null) elements.get(id)?.focus()
  }, { flush: 'post' })

  function setExpanded(open: Id[], close: Id[]): void {
    if (!isRef(expanded) || isReadonly(expanded)) return
    const current = expanded.value
    const next = new Set(current ?? [])
    for (const id of open) next.add(id)
    for (const id of close) next.delete(id)
    ;(expanded as Ref<TreeExpanded<Id> | null | undefined>).value = Array.isArray(current) ? [...next] : next
  }

  function select(id: Id): void {
    selected.value = id
    onSelect?.(id)
  }

  function onKeydown(event: KeyboardEvent): void {
    if (disposed || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    const target = event.target as HTMLElement | null
    if (target?.isContentEditable || target?.matches?.('input,select,textarea')) return
    const result = treeKeyboard(event.key, { rows: rows.value, activeId: active.value, dir: containerProps.dir })
    if (!result) return
    event.preventDefault()
    active.value = result.activeId
    if (result.expand.length || result.collapse.length) setExpanded(result.expand, result.collapse)
    if (result.select !== null) select(result.select)
  }

  function itemProps(id: Id): TreeItemProps {
    const row = byId.value.get(id)!
    return {
      ...treeAria(row, { selected: selected.value === id }),
      tabindex: active.value === id ? 0 : -1,
      ref(element) {
        if (element) elements.set(id, element as HTMLElement)
        else elements.delete(id)
      },
      onFocus() {
        if (!disposed) active.value = id
      },
      onClick() {
        if (disposed) return
        active.value = id
        if (row.hasChildren) setExpanded(row.expanded ? [] : [id], row.expanded ? [id] : [])
        select(id)
      },
    }
  }

  const containerProps = reactive<TreeContainerProps>({
    role: 'tree',
    get dir() { return toValue(dir) ?? scope?.dir.value ?? 'ltr' },
    onKeydown,
  })
  return { rows, onKeydown, itemProps, containerProps }
}
