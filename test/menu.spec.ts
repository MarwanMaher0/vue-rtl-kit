import { describe, expect, it } from 'vitest'
import { menuAria, menuItemAt, menuItemsAt, menuKeyboard, menuTypeahead, normalizeMenuPath, submenuSide } from '../src/menu'
import type { MenuItem } from '../src/menu'

const items: MenuItem[] = [
  { label: 'New' },
  { separator: true },
  { label: 'Open', items: [{ label: 'Recent', items: [{ label: 'a.txt' }] }, { label: 'Folder', disabled: true }, { label: 'Other' }] },
  { label: 'Save', disabled: true },
  { label: 'Export' },
  { separator: true },
]

const key = (event: string, path: number[], dir: 'ltr' | 'rtl' = 'ltr', orientation?: 'vertical' | 'horizontal') =>
  menuKeyboard(event, { path, items, dir, orientation })

describe('menuKeyboard', () => {
  it('moves with wrap and skips disabled entries and separators', () => {
    expect(key('ArrowDown', [0])).toEqual({ path: [2], action: 'move' })
    expect(key('ArrowDown', [2])).toEqual({ path: [4], action: 'move' })
    expect(key('ArrowDown', [4])).toEqual({ path: [0], action: 'move' })
    expect(key('ArrowUp', [0])).toEqual({ path: [4], action: 'move' })
    expect(key('ArrowUp', [4])).toEqual({ path: [2], action: 'move' })
    expect(key('ArrowDown', [2, 0])).toEqual({ path: [2, 2], action: 'move' })
    expect(key('ArrowDown', [2, 1])).toEqual({ path: [2, 2], action: 'move' })
    expect(key('ArrowUp', [2, 0])).toEqual({ path: [2, 2], action: 'move' })
  })

  it('keeps the path and reports none when nothing is enabled or the key does nothing', () => {
    const disabled = [{ label: 'a', disabled: true }, { separator: true }]
    expect(menuKeyboard('ArrowDown', { path: [0], items: disabled, dir: 'ltr' })).toEqual({ path: [0], action: 'none' })
    expect(menuKeyboard('Home', { path: [0], items: disabled, dir: 'rtl' })).toEqual({ path: [0], action: 'none' })
    expect(key('ArrowRight', [0])).toEqual({ path: [0], action: 'none' })
    expect(key('ArrowLeft', [0])).toEqual({ path: [0], action: 'none' })
    expect(key('Enter', [3])).toEqual({ path: [3], action: 'none' })
    expect(key(' ', [3])).toEqual({ path: [3], action: 'none' })
    expect(key('a', [0])).toEqual({ path: [0], action: 'none' })
    expect(key('Tab', [2, 0])).toEqual({ path: [2, 0], action: 'none' })
    expect(key('Escape', [])).toEqual({ path: [], action: 'none' })
    expect(key('Home', [])).toEqual({ path: [], action: 'none' })
  })

  it('opens a submenu towards the inline-end side and closes it with the opposite key', () => {
    expect(key('ArrowRight', [2])).toEqual({ path: [2, 0], action: 'open' })
    expect(key('ArrowLeft', [2, 0])).toEqual({ path: [2], action: 'close' })
    expect(key('ArrowLeft', [2])).toEqual({ path: [2], action: 'none' })
    expect(key('ArrowRight', [2, 0])).toEqual({ path: [2, 0, 0], action: 'open' })

    expect(key('ArrowLeft', [2], 'rtl')).toEqual({ path: [2, 0], action: 'open' })
    expect(key('ArrowRight', [2, 0], 'rtl')).toEqual({ path: [2], action: 'close' })
    expect(key('ArrowRight', [2], 'rtl')).toEqual({ path: [2], action: 'none' })
    expect(key('ArrowLeft', [2, 0], 'rtl')).toEqual({ path: [2, 0, 0], action: 'open' })
  })

  it('jumps with Home and End, skipping what cannot be focused', () => {
    expect(key('Home', [4])).toEqual({ path: [0], action: 'move' })
    expect(key('End', [0])).toEqual({ path: [4], action: 'move' })
    expect(key('Home', [0])).toEqual({ path: [0], action: 'move' })
    expect(key('End', [2, 2], 'rtl')).toEqual({ path: [2, 2], action: 'move' })
  })

  it('closes one level with Escape and reports the closed root as an empty path', () => {
    expect(key('Escape', [2, 0, 0])).toEqual({ path: [2, 0], action: 'close' })
    expect(key('Escape', [2, 0])).toEqual({ path: [2], action: 'close' })
    expect(key('Escape', [2])).toEqual({ path: [], action: 'close' })
  })

  it('activates leaves with Enter and Space and opens triggers', () => {
    expect(key('Enter', [0])).toEqual({ path: [0], action: 'activate' })
    expect(key(' ', [2, 2])).toEqual({ path: [2, 2], action: 'activate' })
    expect(key('Enter', [2])).toEqual({ path: [2, 0], action: 'open' })
    expect(key(' ', [2, 0])).toEqual({ path: [2, 0, 0], action: 'open' })
  })

  it('opens a closed menu on its first or last enabled entry', () => {
    expect(key('ArrowDown', [])).toEqual({ path: [0], action: 'open' })
    expect(key('ArrowUp', [])).toEqual({ path: [4], action: 'open' })
    expect(key('Enter', [], 'rtl')).toEqual({ path: [0], action: 'open' })
    expect(menuKeyboard('ArrowDown', { path: [], items: [], dir: 'ltr' })).toEqual({ path: [], action: 'none' })
  })

  it('opens a submenu whose entries are all disabled on its first entry', () => {
    const tree = [{ label: 'a', items: [{ label: 'x', disabled: true }, { separator: true }, { label: 'y', disabled: true }] }, { label: 'sep', items: [{ separator: true }] }]
    expect(menuKeyboard('ArrowRight', { path: [0], items: tree, dir: 'ltr' })).toEqual({ path: [0, 0], action: 'open' })
    expect(menuKeyboard('ArrowLeft', { path: [1], items: tree, dir: 'rtl' })).toEqual({ path: [1], action: 'none' })
  })

  it('moves with the inline keys and opens with ArrowDown in a horizontal menu', () => {
    expect(key('ArrowRight', [0], 'ltr', 'horizontal')).toEqual({ path: [2], action: 'move' })
    expect(key('ArrowLeft', [0], 'rtl', 'horizontal')).toEqual({ path: [2], action: 'move' })
    expect(key('ArrowLeft', [0], 'ltr', 'horizontal')).toEqual({ path: [4], action: 'move' })
    expect(key('ArrowRight', [0], 'rtl', 'horizontal')).toEqual({ path: [4], action: 'move' })
    expect(key('ArrowDown', [2], 'rtl', 'horizontal')).toEqual({ path: [2, 0], action: 'open' })
    expect(key('ArrowUp', [2, 0], 'ltr', 'horizontal')).toEqual({ path: [2], action: 'close' })
    expect(key('ArrowUp', [2], 'ltr', 'horizontal')).toEqual({ path: [2], action: 'none' })
  })

  it('treats a stale path as its longest valid prefix and never throws', () => {
    // A root index that leaves the tree means the root level has nothing current.
    expect(key('ArrowDown', [9])).toEqual({ path: [0], action: 'open' })
    expect(key('ArrowDown', [1])).toEqual({ path: [0], action: 'open' })
    expect(key('ArrowDown', [3, 0])).toEqual({ path: [4], action: 'move' })
    expect(key('ArrowDown', [2, 7])).toEqual({ path: [4], action: 'move' })
    expect(key('ArrowRight', [2, 7])).toEqual({ path: [2, 0], action: 'open' })
    expect(key('Escape', [2, 7])).toEqual({ path: [], action: 'close' })
    expect(key('Escape', [0, 0, 0])).toEqual({ path: [], action: 'close' })
    expect(key('Escape', [2, 0, 7])).toEqual({ path: [2], action: 'close' })
    expect(menuKeyboard('Enter', { path: [-1], items, dir: 'ltr' })).toEqual({ path: [0], action: 'open' })
    expect(menuKeyboard('ArrowUp', { path: [Number.NaN], items, dir: 'rtl' })).toEqual({ path: [4], action: 'open' })
    expect(menuKeyboard('Escape', { path: [0.5], items, dir: 'rtl' })).toEqual({ path: [0.5], action: 'none' })
  })

  it('reads entries and levels out of a tree', () => {
    expect(menuItemAt(items, [2, 0, 0])).toEqual({ label: 'a.txt' })
    expect(menuItemAt(items, [1])).toBeUndefined()
    expect(menuItemAt(items, [0, 0])).toBeUndefined()
    expect(menuItemsAt(items, [])).toBe(items)
    expect(menuItemsAt(items, [2])).toBe(items)
    expect(menuItemsAt(items, [2, 0])).toBe(items[2]!.items)
    expect(menuItemsAt(items, [2, 0, 0])).toBe(items[2]!.items![0]!.items)
    expect(menuItemsAt(items, [7])).toBe(items)
    expect(menuItemsAt(items, [2, 7])).toBe(items[2]!.items)
    expect(menuItemsAt(items, [0, 7])).toEqual([])
    expect(normalizeMenuPath(items, [2, 0, 0])).toEqual([2, 0, 0])
    expect(normalizeMenuPath(items, [2, 0, 4])).toEqual([2, 0])
    expect(normalizeMenuPath(items, [0, 0])).toEqual([0])
    expect(normalizeMenuPath(items, [3, 0])).toEqual([3])
    expect(normalizeMenuPath(items, [1, 0])).toEqual([])
  })
})

describe('submenuSide', () => {
  it('prefers the inline-end side: right in LTR and left in RTL', () => {
    expect(submenuSide({ left: 100, right: 200 }, 150, 1024, 'ltr')).toBe('end')
    expect(submenuSide({ left: 400, right: 500 }, 150, 1024, 'rtl')).toBe('end')
    expect(submenuSide({ left: 100, right: 200 }, 150, undefined, 'rtl')).toBe('end')
    expect(submenuSide({ left: 100, right: 200 }, 150, { width: Number.POSITIVE_INFINITY }, 'rtl')).toBe('end')
    expect(submenuSide({ left: 100, right: 200 }, 150, undefined, 'ltr')).toBe('end')
  })

  it('flips when the submenu would overflow the viewport', () => {
    expect(submenuSide({ left: 900, right: 1000 }, 150, 1024, 'ltr')).toBe('start')
    expect(submenuSide({ left: 20, right: 120 }, 150, 1024, 'rtl')).toBe('start')
    // Exactly fitting does not flip.
    expect(submenuSide({ left: 874, right: 1000 }, 24, 1024, 'ltr')).toBe('end')
  })

  it('honours a viewport offset and picks the roomier side when neither fits', () => {
    expect(submenuSide({ left: 40, right: 60 }, 50, { left: 50, width: 100 }, 'rtl')).toBe('start')
    expect(submenuSide({ left: 40, right: 60 }, 50, { left: 50, width: 100 }, 'ltr')).toBe('end')
    expect(submenuSide({ left: 40, right: 60 }, 50, { left: 0, width: 100 }, 'rtl')).toBe('end')
    expect(submenuSide({ left: 400, right: 460 }, 500, 1000, 'ltr')).toBe('end')
    expect(submenuSide({ left: 540, right: 600 }, 500, 1000, 'ltr')).toBe('start')
    expect(submenuSide({ left: 400, right: 460 }, 500, 1000, 'rtl')).toBe('start')
    expect(submenuSide({ left: 400, right: 460 }, 600, 1000, 'ltr')).toBe('end')
    expect(submenuSide({ left: 400, right: 460 }, 600, 1000, 'rtl')).toBe('start')
    expect(submenuSide({ left: 540, right: 600 }, 600, 1000, 'ltr')).toBe('start')
  })

  it('never flips on measurements it cannot trust', () => {
    expect(submenuSide({ left: Number.NaN, right: 500 }, Number.POSITIVE_INFINITY, 1024, 'ltr')).toBe('end')
    expect(submenuSide({ left: 20, right: 120 }, 100, Number.NaN, 'rtl')).toBe('end')
    expect(submenuSide({ left: 1000, right: 1100 }, -5, { width: Number.POSITIVE_INFINITY }, 'ltr')).toBe('end')
  })
})

describe('menuAria', () => {
  it('labels the menu, its items and groups', () => {
    expect(menuAria({ id: 'file' })).toEqual({
      menu: { role: 'menu', id: 'file', 'aria-orientation': 'vertical' },
      menuitem: { role: 'menuitem', tabindex: 0, 'aria-haspopup': undefined, 'aria-expanded': undefined, 'aria-controls': undefined },
      group: { role: 'group' },
    })
    expect(menuAria().menu).toEqual({ role: 'menu', 'aria-orientation': 'vertical' })
    expect(menuAria({ orientation: 'horizontal' }).menu).toEqual({ role: 'menu', 'aria-orientation': 'horizontal' })
    expect(menuAria({ level: 1, orientation: 'horizontal' }).menu).toEqual({ role: 'menu', 'aria-orientation': 'vertical' })
  })

  it('marks submenu triggers and disabled entries', () => {
    expect(menuAria({ id: 'sub', hasPopup: true, expanded: true }).menuitem).toEqual({
      role: 'menuitem',
      tabindex: 0,
      'aria-haspopup': 'menu',
      'aria-expanded': 'true',
      'aria-controls': 'sub',
    })
    expect(menuAria({ hasPopup: true }).menuitem).toMatchObject({ 'aria-haspopup': 'menu', 'aria-expanded': 'false' })
    expect(menuAria({ id: 'sub', expanded: true }).menuitem['aria-haspopup']).toBeUndefined()
    expect(menuAria({ hasPopup: true }).menuitem['aria-controls']).toBeUndefined()
    expect(menuAria({ level: 2, hasPopup: true }).menuitem.tabindex).toBe(-1)
  })
})

describe('menuTypeahead', () => {
  const entries: MenuItem[] = [
    { label: 'أَحْمَد' },
    { label: 'زياد', disabled: true },
    { separator: true },
    { label: '١٢٣' },
    { label: 'احمد ثاني' },
    { label: 'Ziad' },
  ]

  it('finds the next folded prefix match after the current index, wrapping around', () => {
    expect(menuTypeahead(entries, 'احمد', -1)).toBe(0)
    expect(menuTypeahead(entries, 'احمد', 0)).toBe(4)
    expect(menuTypeahead(entries, 'احمد', 4)).toBe(0)
    expect(menuTypeahead(entries, '123', undefined)).toBe(3)
    expect(menuTypeahead(entries, 'ziad')).toBe(5)
    expect(menuTypeahead(entries, 'z', 5)).toBe(5)
  })

  it('skips disabled entries and separators and reports no match as -1', () => {
    expect(menuTypeahead(entries, 'زياد')).toBe(-1)
    expect(menuTypeahead(entries, 'x')).toBe(-1)
    expect(menuTypeahead(entries, '', 0)).toBe(-1)
    expect(menuTypeahead([], 'a', 0)).toBe(-1)
    expect(menuTypeahead([{ disabled: true }, { separator: true }], 'a')).toBe(-1)
  })
})

/** Small deterministic PRNG so a failing seed can be replayed. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function randomTree(random: () => number, depth = 0): MenuItem[] {
  const count = Math.floor(random() * 6)
  return Array.from({ length: count }, () => {
    const roll = random()
    if (roll < 0.12) return { separator: true }
    return {
      label: `item-${Math.floor(random() * 3)}`,
      disabled: roll < 0.3,
      items: depth < 2 && roll > 0.65 ? randomTree(random, depth + 1) : undefined,
    }
  })
}

/** A random path that walks the tree and sometimes leaves it on purpose. */
function randomPath(random: () => number, tree: MenuItem[]): number[] {
  const path: number[] = []
  let siblings = tree
  for (let level = 0; level < 4; level++) {
    if (!siblings.length || random() < 0.25) break
    const index = random() < 0.1 ? Math.floor(random() * (siblings.length + 2)) : Math.floor(random() * siblings.length)
    path.push(index)
    siblings = siblings[index]?.items ?? []
  }
  return path
}

describe('menuKeyboard direction property', () => {
  it('in RTL, ArrowLeft behaves exactly as ArrowRight does in LTR (and the other way round)', () => {
    const random = mulberry32(20261217)
    const keys = ['ArrowLeft', 'ArrowRight']
    for (let sample = 0; sample < 400; sample++) {
      const tree = randomTree(random)
      const path = randomPath(random, tree)
      for (const orientation of ['vertical', 'horizontal'] as const) {
        const ltrLeft = menuKeyboard('ArrowLeft', { path, items: tree, dir: 'ltr', orientation })
        const ltrRight = menuKeyboard('ArrowRight', { path, items: tree, dir: 'ltr', orientation })
        const rtlLeft = menuKeyboard('ArrowLeft', { path, items: tree, dir: 'rtl', orientation })
        const rtlRight = menuKeyboard('ArrowRight', { path, items: tree, dir: 'rtl', orientation })
        expect({ sample, path, orientation, rtlLeft }).toEqual({ sample, path, orientation, rtlLeft: ltrRight })
        expect({ sample, path, orientation, rtlRight }).toEqual({ sample, path, orientation, rtlRight: ltrLeft })
        // The keys in one direction are each other's mirror only through the direction flip.
        for (const key of keys) {
          expect(menuKeyboard(key, { path, items: tree, dir: 'rtl', orientation })).toEqual(
            menuKeyboard(key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft', { path, items: tree, dir: 'ltr', orientation }),
          )
        }
      }
    }
  })
})
