import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MaybeRefOrGetter, Ref } from 'vue'
import { defineComponent, effectScope, h, nextTick, ref, toValue, watchPostEffect } from 'vue'
import { createRtl, useBreadcrumbs } from '../src'
import { RtlProvider } from '../src/components'
import { FSI, PDI } from '../src/bidi'
import type { BreadcrumbItem, UseBreadcrumbsReturn } from '../src'

const trail: BreadcrumbItem[] = [
  { label: 'Home', href: '/' },
  { label: 'المنتجات', href: '/products' },
  { label: 'Laptops', href: '/products/laptops' },
  { label: 'Gaming', href: '/products/laptops/gaming' },
  { label: 'X15', href: '/products/laptops/gaming/x15' },
  { label: 'Account' },
]
const labels = (items: BreadcrumbItem[]): string[] => items.map(item => item.label)

describe('useBreadcrumbs', () => {
  it('collapses a ref of items, keeps the current page and exposes what to render', () => {
    const items = ref(trail)
    const scope = effectScope()
    try {
      const breadcrumbs = scope.run(() => useBreadcrumbs({ items, baseUrl: 'https://example.com' }))!
      const { visible, hidden, hiddenCount, hiddenAt, separator, toggleLabel, aria, schema } = breadcrumbs

      expect(labels(visible.value)).toEqual(['Home', 'X15', 'Account'])
      expect(visible.value.at(-1)!.label).toBe(trail.at(-1)!.label)
      expect(labels(hidden.value)).toEqual(['المنتجات', 'Laptops', 'Gaming'])
      expect([hiddenCount.value, hiddenAt.value, breadcrumbs.isExpanded.value]).toEqual([3, 1, false])
      expect(separator.value).toEqual({ char: '\u203A', mirrored: false })
      expect(toggleLabel.value).toBe('Show 3 hidden items')
      expect(aria.navProps).toEqual({ 'aria-label': 'Breadcrumb' })
      expect(aria.itemProps(true)).toEqual({ 'aria-current': 'page' })
      expect(aria.itemProps(false)).toEqual({})
      expect(breadcrumbs.label(trail[1]!)).toBe(`${FSI}المنتجات${PDI}`)
      expect(breadcrumbs.label({ label: 'x'.repeat(40) })).toBe(`${FSI}${'x'.repeat(31)}…${PDI}`)
      expect(breadcrumbs.label({ label: '' })).toBe('')
      expect(schema.value.itemListElement.map(item => [item.position, item.name, item.item])).toEqual([
        [1, 'Home', 'https://example.com/'],
        [2, 'المنتجات', 'https://example.com/products'],
        [3, 'Laptops', 'https://example.com/products/laptops'],
        [4, 'Gaming', 'https://example.com/products/laptops/gaming'],
        [5, 'X15', 'https://example.com/products/laptops/gaming/x15'],
        [6, 'Account', undefined],
      ])
      // Collapsing reads the ref; it never writes to it.
      expect(labels(items.value)).toEqual(labels(trail))
    }
    finally {
      scope.stop()
    }
  })

  it('follows the items, the limits and the direction at runtime', () => {
    const items = ref(trail)
    const maxVisible = ref<number | undefined>(4)
    const dir = ref<'ltr' | 'rtl'>('ltr')
    const scope = effectScope()
    try {
      const breadcrumbs = scope.run(() => useBreadcrumbs({ items, maxVisible, dir, keepLast: 1 }))!
      expect(labels(breadcrumbs.visible.value)).toEqual(['Home', 'Account'])

      maxVisible.value = 6
      expect(labels(breadcrumbs.visible.value)).toEqual(labels(trail))
      expect(breadcrumbs.hidden.value).toEqual([])
      expect(breadcrumbs.toggleLabel.value).toBe('Show 0 hidden items')

      maxVisible.value = 3
      dir.value = 'rtl'
      expect(breadcrumbs.separator.value).toEqual({ char: '\u2039', mirrored: true })
      expect(breadcrumbs.dir.value).toBe('rtl')
      expect(labels(breadcrumbs.visible.value)).toEqual(['Home', 'Account'])

      items.value = [...trail.slice(0, 3), { label: 'Support', href: '/support' }]
      expect(labels(breadcrumbs.visible.value)).toEqual(['Home', 'Support'])
      expect(labels(breadcrumbs.hidden.value)).toEqual(['المنتجات', 'Laptops'])
      expect(breadcrumbs.toggleLabel.value).toBe('Show 2 hidden items')
    }
    finally {
      scope.stop()
    }
  })

  it('expands the whole trail and collapses it again, also for a new trail or limit', () => {
    const items = ref(trail)
    const maxVisible = ref(4)
    const scope = effectScope()
    try {
      const breadcrumbs = scope.run(() => useBreadcrumbs({ items, maxVisible }))!
      expect(breadcrumbs.isExpanded.value).toBe(false)
      breadcrumbs.expand()
      expect(breadcrumbs.isExpanded.value).toBe(true)
      expect(breadcrumbs.visible.value).toEqual(trail)
      expect(breadcrumbs.hidden.value).toEqual([])
      expect(breadcrumbs.hiddenCount.value).toBe(3)
      expect(breadcrumbs.hiddenAt.value).toBe(1)
      expect(breadcrumbs.toggleLabel.value).toBe('Hide 3 items')
      expect(breadcrumbs.aria.navProps['aria-label']).toBe('Breadcrumb')

      breadcrumbs.collapse()
      expect(breadcrumbs.isExpanded.value).toBe(false)
      expect(labels(breadcrumbs.visible.value)).toEqual(['Home', 'X15', 'Account'])
      expect(breadcrumbs.toggleLabel.value).toBe('Show 3 hidden items')

      breadcrumbs.expand()
      items.value = trail.slice(0, 2)
      expect(breadcrumbs.isExpanded.value).toBe(false)
      expect(labels(breadcrumbs.visible.value)).toEqual(['Home', 'المنتجات'])
      // Nothing to reveal: expanding a trail that fits does nothing.
      breadcrumbs.expand()
      expect(breadcrumbs.isExpanded.value).toBe(false)

      items.value = trail
      breadcrumbs.expand()
      expect(breadcrumbs.isExpanded.value).toBe(true)
      maxVisible.value = 5
      expect(breadcrumbs.isExpanded.value).toBe(false)
      expect(labels(breadcrumbs.visible.value)).toEqual(['Home', 'X15', 'Account'])
      expect(breadcrumbs.hiddenCount.value).toBe(3)
    }
    finally {
      scope.stop()
    }
  })

  it('accepts getters and plain values and keeps the current page through odd limits', () => {
    const scope = effectScope()
    try {
      const breadcrumbs = scope.run(() => useBreadcrumbs({
        items: () => trail,
        maxVisible: 2,
        keepFirst: 0,
        keepLast: 0,
        separator: () => 'arrow',
        dir: () => 'rtl',
      }))!
      expect(labels(breadcrumbs.visible.value)).toEqual(['Account'])
      expect(breadcrumbs.hiddenCount.value).toBe(5)
      expect(breadcrumbs.separator.value).toEqual({ char: '\u2190', mirrored: true })
      expect(breadcrumbs.toggleLabel.value).toBe('Show 5 hidden items')
    }
    finally {
      scope.stop()
    }
  })

  it('resolves the direction from the nearest scope and falls back to LTR', () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
    const roots: UseBreadcrumbsReturn[] = []
    const scopes: UseBreadcrumbsReturn[] = []
    const Provider = defineComponent({
      setup() {
        roots.push(useBreadcrumbs({ items: trail }))
        // A child component rendered by the provider, not slot content the
        // parent owns, is what the scope applies to.
        return () => h(RtlProvider, { dir: 'ltr', locale: 'en' }, () => h(Scoped))
      },
    })
    const Scoped = defineComponent({
      setup() {
        scopes.push(useBreadcrumbs({ items: trail }))
        return () => h('nav', 'x')
      },
    })
    const wrapper = mount(Provider, { global: { plugins: [rtl] } })
    try {
      expect(roots.at(-1)!.dir.value).toBe('rtl')
      expect(roots.at(-1)!.separator.value.char).toBe('\u2039')
      // The nearest provider wins over the app-level scope.
      expect(scopes.at(-1)!.dir.value).toBe('ltr')
      expect(scopes.at(-1)!.separator.value.char).toBe('\u203A')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }

    // Without any scope the trail is LTR until `dir` says otherwise.
    const plain = effectScope()
    try {
      const detached = plain.run(() => useBreadcrumbs({ items: trail }))!
      const forced = plain.run(() => useBreadcrumbs({ items: trail, dir: 'rtl' }))!
      expect([detached.dir.value, detached.separator.value.char, detached.aria.navProps['aria-label']])
        .toEqual(['ltr', '\u203A', 'Breadcrumb'])
      expect([forced.dir.value, forced.separator.value.char]).toEqual(['rtl', '\u2039'])
    }
    finally {
      plain.stop()
    }
  })

  it('renders nothing expanded before the first call and does not attach anything without a container', () => {
    const observers: FakeObserver[] = []
    const Original = globalThis.ResizeObserver
    globalThis.ResizeObserver = fakeResizeObserver(observers) as unknown as typeof ResizeObserver
    try {
      const scope = effectScope()
      const breadcrumbs = scope.run(() => useBreadcrumbs({ items: trail, container: ref(null) }))!
      scope.stop()
      expect(observers).toHaveLength(0)
      expect(labels(breadcrumbs.visible.value)).toEqual(['Home', 'X15', 'Account'])
    }
    finally {
      globalThis.ResizeObserver = Original
    }
  })
})

const mounted: VueWrapper[] = []

interface FakeObserver {
  callback: ResizeObserverCallback
  observe: ReturnType<typeof vi.fn>
  disconnect: ReturnType<typeof vi.fn>
}

function fakeResizeObserver(observers: FakeObserver[]): new (callback: ResizeObserverCallback) => ResizeObserver {
  return class {
    observe = vi.fn()
    disconnect = vi.fn()
    unobserve = vi.fn()
    constructor(readonly callback: ResizeObserverCallback) {
      observers.push(this as unknown as FakeObserver)
    }
  } as unknown as new (callback: ResizeObserverCallback) => ResizeObserver
}

/** The markup a consumer writes for the container option: crumbs, separators and a toggle. */
function mountMeasured(items: MaybeRefOrGetter<readonly BreadcrumbItem[]>, width: Ref<number>): { wrapper: VueWrapper, breadcrumbs: UseBreadcrumbsReturn, nav: HTMLElement } {
  let breadcrumbs!: UseBreadcrumbsReturn
  const container = ref<HTMLElement | null>(null)
  const Trail = defineComponent({
    setup() {
      breadcrumbs = useBreadcrumbs({ items, container, maxVisible: 6 })
      watchPostEffect(() => {
        const nav = container.value
        if (!nav) return
        Object.defineProperty(nav, 'clientWidth', { value: width.value, configurable: true })
        for (const element of nav.querySelectorAll('[data-crumb], [data-crumb-separator], [data-crumb-toggle]')) {
          vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({ width: 120 } as DOMRect)
        }
      })
      return () => {
        const shown = breadcrumbs.visible.value
        const at = breadcrumbs.hiddenAt.value
        const children = shown.map((item, position) => {
          const index = position < at ? position : toValue(items).length - shown.length + position
          return h('li', { key: index, 'data-crumb': '' }, [
            index > 0 ? h('span', { 'data-crumb-separator': '', 'aria-hidden': 'true' }, breadcrumbs.separator.value.char) : null,
            h('a', { href: item.href }, breadcrumbs.label(item)),
          ])
        })
        if (breadcrumbs.hiddenCount.value > 0) {
          children.splice(at, 0, h('li', { key: 'toggle' }, [h('button', { type: 'button', 'data-crumb-toggle': '' }, '\u2026')]))
        }
        return h('nav', { ref: container }, [h('ol', children)])
      }
    },
  })
  const wrapper = mount(Trail, { attachTo: document.body })
  mounted.push(wrapper)
  return { wrapper, breadcrumbs, nav: wrapper.get('nav').element as HTMLElement }
}

describe('useBreadcrumbs with a container', () => {
  afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount()
    vi.restoreAllMocks()
  })

  it('fits the trail to the container width through a ResizeObserver and disconnects on unmount', async () => {
    const observers: FakeObserver[] = []
    const Original = globalThis.ResizeObserver
    globalThis.ResizeObserver = fakeResizeObserver(observers) as unknown as typeof ResizeObserver
    try {
      const width = ref(300)
      const { wrapper, breadcrumbs, nav } = mountMeasured(trail, width)
      await nextTick()
      await nextTick()
      expect(observers).toHaveLength(1)
      expect(observers[0]!.observe).toHaveBeenCalledWith(nav)

      // Six 120px crumbs do not fit 300px: the gap layout with the last two does.
      expect(labels(breadcrumbs.visible.value)).toEqual(['X15', 'Account'])
      expect(nav.querySelectorAll('[data-crumb]')).toHaveLength(2)
      expect(nav.querySelector('[data-crumb-toggle]')).not.toBeNull()
      expect(breadcrumbs.toggleLabel.value).toBe('Show 4 hidden items')
      // Expanding ignores the measurement; collapsing returns to it.
      breadcrumbs.expand()
      await nextTick()
      expect(labels(breadcrumbs.visible.value)).toEqual(labels(trail))
      breadcrumbs.collapse()
      await nextTick()
      expect(labels(breadcrumbs.visible.value)).toEqual(['X15', 'Account'])

      width.value = 800
      await nextTick()
      observers[0]!.callback([], {} as ResizeObserver)
      await nextTick()
      await nextTick()
      expect(labels(breadcrumbs.visible.value)).toEqual(['Home', 'X15', 'Account'])

      wrapper.unmount()
      mounted.pop()
      expect(observers[0]!.disconnect).toHaveBeenCalledTimes(1)
    }
    finally {
      globalThis.ResizeObserver = Original
    }
  })

  it('stops observing when the effect scope is disposed', async () => {
    const observers: FakeObserver[] = []
    const Original = globalThis.ResizeObserver
    globalThis.ResizeObserver = fakeResizeObserver(observers) as unknown as typeof ResizeObserver
    const scope = effectScope()
    try {
      const container = ref<HTMLElement | null>(null)
      scope.run(() => useBreadcrumbs({ items: trail, container }))
      container.value = document.createElement('nav')
      await nextTick()
      expect(observers).toHaveLength(1)
      scope.stop()
      expect(observers[0]!.disconnect).toHaveBeenCalledTimes(1)
    }
    finally {
      globalThis.ResizeObserver = Original
    }
  })
})
