import type { Direction } from './types'

export type TreeId = string | number

/** IDs must be unique across the tree, not just among siblings. */
export interface TreeNode<Id extends TreeId = TreeId> {
  id: Id
  children?: readonly TreeNode<Id>[]
}

export interface TreeRow<Id extends TreeId = TreeId> {
  id: Id
  parentId: Id | null
  /** Root level is 1, as in aria-level. */
  level: number
  /** Zero-based position in the visible, depth-first list. */
  index: number
  hasChildren: boolean
  expanded: boolean
  setSize: number
  posInSet: number
}

export type TreeExpanded<Id extends TreeId = TreeId> = readonly Id[] | ReadonlySet<Id>

/**
 * Flatten visible nodes without recursion, ignoring repeated IDs (including cycles).
 * `null` or `undefined` for `nodes` or `expanded` count as empty.
 */
export function treeFlatten<Id extends TreeId>(
  nodes: readonly TreeNode<Id>[] | null | undefined,
  expanded: TreeExpanded<Id> | null | undefined,
): TreeRow<Id>[] {
  if (!nodes) return []
  const open = new Set(expanded ?? [])
  const seen = new Set<Id>()
  const rows: TreeRow<Id>[] = []
  const stack: { node: TreeNode<Id>, parentId: Id | null, level: number, setSize: number, posInSet: number }[] = []

  // Reserve a whole sibling group together so skipped edges don't inflate ARIA counts.
  function push(group: readonly TreeNode<Id>[], parentId: Id | null, level: number): void {
    const siblings = group.filter(({ id }) => {
      if (seen.has(id)) return false
      seen.add(id)
      return true
    })
    for (let i = siblings.length - 1; i >= 0; i--) {
      stack.push({ node: siblings[i]!, parentId, level, setSize: siblings.length, posInSet: i + 1 })
    }
  }

  push(nodes, null, 1)
  while (stack.length) {
    const { node: { id, children }, parentId, level, setSize, posInSet } = stack.pop()!
    const hasChildren = !!children?.some(child => !seen.has(child.id))
    const expanded = hasChildren && open.has(id)
    rows.push({ id, parentId, level, index: rows.length, hasChildren, expanded, setSize, posInSet })
    if (expanded) push(children!, id, level + 1)
  }
  return rows
}

export interface TreeKeyboardOptions<Id extends TreeId = TreeId> {
  rows: readonly TreeRow<Id>[]
  activeId: Id | null
  dir?: Direction
  selectionMode?: 'single' | 'multiple'
}

/** Changes to apply, not a replacement expansion or selection model. */
export interface TreeKeyboardResult<Id extends TreeId = TreeId> {
  activeId: Id
  expand: Id[]
  collapse: Id[]
  select: Id | null
  toggle: Id | null
  /** The key belongs to the tree but has no effect at this position. */
  none: boolean
}

/** Interpret a KeyboardEvent.key without touching the DOM or mutating the rows. */
export function treeKeyboard<Id extends TreeId>(
  key: string,
  { rows, activeId, dir = 'ltr', selectionMode = 'single' }: TreeKeyboardOptions<Id>,
): TreeKeyboardResult<Id> | null {
  const row = rows.find(r => r.id === activeId) ?? rows[0]
  if (!row) return null
  const { id, index, parentId } = row
  const result: TreeKeyboardResult<Id> = {
    activeId: id, expand: [], collapse: [], select: null, toggle: null, none: false,
  }
  switch (key) {
    case 'ArrowDown': result.activeId = rows[index + 1]?.id ?? id; break
    case 'ArrowUp': result.activeId = rows[index - 1]?.id ?? id; break
    case 'Home': result.activeId = rows[0]!.id; break
    case 'End': result.activeId = rows[rows.length - 1]!.id; break
    case dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight':
      if (row.expanded) result.activeId = rows[index + 1]!.id
      else if (row.hasChildren) result.expand.push(id)
      break
    case dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft':
      if (row.expanded) result.collapse.push(id)
      else result.activeId = parentId ?? id
      break
    case '*':
      for (const sibling of rows) {
        if (sibling.parentId === parentId && sibling.hasChildren && !sibling.expanded) result.expand.push(sibling.id)
      }
      break
    case 'Enter':
    case ' ':
    case 'Space':
      if (key !== 'Enter' && selectionMode === 'multiple') result.toggle = id
      else result.select = id
      break
    default: return null
  }
  result.none = result.activeId === activeId && !result.expand.length && !result.collapse.length
    && result.select === null && result.toggle === null
  return result
}

export interface TreeAriaOptions {
  selected: boolean
  label?: string
}

export interface TreeAriaAttrs {
  role: 'treeitem'
  'aria-level': number
  'aria-setsize': number
  'aria-posinset': number
  'aria-expanded'?: 'true' | 'false'
  'aria-selected': 'true' | 'false'
  'aria-label'?: string
}

/** Explicit hierarchy for a flat DOM; leaves must not announce an expansion state. */
export function treeAria(row: TreeRow, { selected, label }: TreeAriaOptions): TreeAriaAttrs {
  const attrs: TreeAriaAttrs = {
    'role': 'treeitem',
    'aria-level': row.level,
    'aria-setsize': row.setSize,
    'aria-posinset': row.posInSet,
    'aria-selected': selected ? 'true' : 'false',
  }
  if (row.hasChildren) attrs['aria-expanded'] = row.expanded ? 'true' : 'false'
  if (label !== undefined) attrs['aria-label'] = label
  return attrs
}
