import { describe, expect, it } from 'vitest'
import type { TreeNode } from '../src/tree'
import { treeAria, treeFlatten, treeKeyboard } from '../src/tree'

const nodes = [
  { id: 'a', children: [{ id: 'b', children: [{ id: 'c' }] }, { id: 'd' }] },
  { id: 'e', children: [{ id: 'f' }] },
  { id: 'g', children: [] },
]
const rows = treeFlatten(nodes, ['a', 'g'])

describe('treeFlatten', () => {
  it('lists only visible rows, numbering siblings separately from visible indices', () => {
    expect(rows).toEqual([
      { id: 'a', parentId: null, level: 1, index: 0, hasChildren: true, expanded: true, setSize: 3, posInSet: 1 },
      { id: 'b', parentId: 'a', level: 2, index: 1, hasChildren: true, expanded: false, setSize: 2, posInSet: 1 },
      { id: 'd', parentId: 'a', level: 2, index: 2, hasChildren: false, expanded: false, setSize: 2, posInSet: 2 },
      { id: 'e', parentId: null, level: 1, index: 3, hasChildren: true, expanded: false, setSize: 3, posInSet: 2 },
      { id: 'g', parentId: null, level: 1, index: 4, hasChildren: false, expanded: false, setSize: 3, posInSet: 3 },
    ])
    expect(treeFlatten(nodes, new Set(['b'])).map(r => r.id)).toEqual(['a', 'e', 'g'])
  })

  it('drops cycles and duplicates from the hierarchy without mutating input', () => {
    const root: TreeNode<number> = { id: 0 }
    root.children = [root, { id: 1, children: [root] }, { id: 1 }]
    const result = treeFlatten([root], [0, 1])
    expect(result).toHaveLength(2)
    expect(result[1]).toMatchObject({ id: 1, parentId: 0, setSize: 1, posInSet: 1, hasChildren: false, expanded: false })
    expect(root.children).toHaveLength(3)
  })

  it('handles 10,000 nested nodes and 10,000 siblings without recursion', () => {
    const ids = Array.from({ length: 10000 }, (_, i) => i)
    const deep = ids.reduceRight<TreeNode<number>[]>((children, id) => [{ id, children }], [])
    const flat = treeFlatten(deep, ids)
    expect(flat[9999]).toMatchObject({ id: 9999, index: 9999, level: 10000, parentId: 9998 })
    expect(treeKeyboard('End', { rows: flat, activeId: 0 })?.activeId).toBe(9999)
    expect(treeFlatten(ids.map(id => ({ id })), [])[9999]).toMatchObject({ setSize: 10000, posInSet: 10000 })
  })
})

describe('treeKeyboard', () => {
  const press = (key: string, activeId: string) => treeKeyboard(key, { rows, activeId })!

  it('moves by visible index without wrapping and distinguishes boundaries from unrelated keys', () => {
    expect(press('ArrowDown', 'b').activeId).toBe('d')
    expect(press('ArrowUp', 'd').activeId).toBe('b')
    expect(press('Home', 'g').activeId).toBe('a')
    expect(press('End', 'a').activeId).toBe('g')
    expect(press('ArrowUp', 'a').none).toBe(true)
    expect(press('ArrowDown', 'g').none).toBe(true)
    expect(press('ArrowLeft', 'missing').activeId).toBe('a')
    expect(press('Tab', 'a')).toBeNull()
    expect(treeKeyboard('Home', { rows: treeFlatten([], []), activeId: null })).toBeNull()
  })

  it('opens or enters, closes or ascends, and stops at leaves and roots', () => {
    expect(press('ArrowRight', 'b')).toEqual({ activeId: 'b', expand: ['b'], collapse: [], select: null, toggle: null, none: false })
    expect(press('ArrowRight', 'a').activeId).toBe('b')
    expect(press('ArrowLeft', 'a').collapse).toEqual(['a'])
    expect(press('ArrowLeft', 'b').activeId).toBe('a')
    expect(press('ArrowLeft', 'e').none).toBe(true)
    expect(press('ArrowRight', 'd').none).toBe(true)
  })

  it('expands closed sibling branches only, including the current branch', () => {
    expect(press('*', 'd').expand).toEqual(['b'])
    expect(press('*', 'a').expand).toEqual(['e'])
    expect(treeKeyboard('*', { rows: treeFlatten(nodes, []), activeId: 'e' })?.expand).toEqual(['a', 'e'])
  })

  it('selects on Enter and Space, toggling with Space in multiple mode', () => {
    expect(press('Enter', 'b').select).toBe('b')
    expect(press(' ', 'd').select).toBe('d')
    expect(treeKeyboard('Space', { rows, activeId: 'd', selectionMode: 'multiple' }))
      .toMatchObject({ select: null, toggle: 'd', none: false })
  })

  it('mirrors both horizontal arrows at every visible position in random trees', () => {
    let seed = 3977
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    for (let trial = 0; trial < 100; trial++) {
      const groups: TreeNode<number>[][] = [[]]
      const expanded = new Set<number>()
      for (let id = 0; id < 40; id++) {
        const children: TreeNode<number>[] = []
        groups[Math.floor(random() * groups.length)]!.push({ id, children })
        groups.push(children)
        if (random() < 0.6) expanded.add(id)
      }
      const rows = treeFlatten(groups[0]!, expanded)
      for (const { id: activeId } of rows) {
        const rtl = { rows, activeId, dir: 'rtl' } as const
        const ltr = { rows, activeId, dir: 'ltr' } as const
        expect(treeKeyboard('ArrowLeft', rtl)).toEqual(treeKeyboard('ArrowRight', ltr))
        expect(treeKeyboard('ArrowRight', rtl)).toEqual(treeKeyboard('ArrowLeft', ltr))
      }
    }
  })
})

it('treeAria reports hierarchy, selection, optional labels and only branch expansion', () => {
  expect(treeAria(rows[1]!, { selected: true, label: 'باب' })).toEqual({
    'role': 'treeitem', 'aria-level': 2, 'aria-setsize': 2, 'aria-posinset': 1,
    'aria-expanded': 'false', 'aria-selected': 'true', 'aria-label': 'باب',
  })
  expect(treeAria(rows[0]!, { selected: false })['aria-expanded']).toBe('true')
  expect(treeAria(rows[2]!, { selected: false })).toStrictEqual({
    'role': 'treeitem', 'aria-level': 2, 'aria-setsize': 2, 'aria-posinset': 2, 'aria-selected': 'false',
  })
})

describe('treeFlatten with missing input', () => {
  it('returns no rows for null or undefined nodes and treats missing expanded as collapsed', () => {
    expect(treeFlatten(null, ['a'])).toEqual([])
    expect(treeFlatten(undefined, undefined)).toEqual([])
    expect(treeFlatten(nodes, null).map(row => row.id)).toEqual(['a', 'e', 'g'])
    expect(treeFlatten(nodes, undefined).map(row => row.id)).toEqual(['a', 'e', 'g'])
  })
})
