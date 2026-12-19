import type { PropType, SlotsType, VNode } from 'vue'
import { defineComponent, h, onScopeDispose, shallowRef } from 'vue'
import { useTabs } from '../composables/useTabs'
import { isClient } from '../env'
import type { TabOrientation } from '../tabs'
import type { Direction } from '../types'

/** Object item accepted by {@link TabList}'s `items` prop. */
export interface TabListObjectItem {
  label?: string
  key?: string | number
  disabled?: boolean
  content?: string
  [key: string]: unknown
}

/** Tab entry accepted by {@link TabList}: either a plain label string or an object item. */
export type TabListItem = string | TabListObjectItem

/** Scoped slot props passed to `<TabList #tab>`. */
export interface TabSlotProps<T extends TabListItem = TabListItem> {
  item: T
  index: number
  selected: boolean
  disabled: boolean
}

/** Scoped slot props passed to `<TabList #panel>`. */
export interface TabPanelSlotProps<T extends TabListItem = TabListItem> {
  item: T
  index: number
  selected: boolean
}

/**
 * Accessible, RTL-aware WAI-ARIA tab list component with logical-CSS active
 * indicator, `ResizeObserver` tracking, roving focus, and `prefers-reduced-motion`
 * support.
 */
export const TabList = /*#__PURE__*/ defineComponent({
  name: 'TabList',
  props: ['modelValue', 'items', 'dir', 'orientation', 'label'] as unknown as {
    modelValue: NumberConstructor
    items: { type: PropType<readonly TabListItem[]>, required: true }
    dir: PropType<Direction>
    orientation: PropType<TabOrientation>
    label: StringConstructor
  },
  emits: ['update:modelValue'] as unknown as {
    'update:modelValue': (index: number) => boolean
  },
  slots: Object as SlotsType<{
    tab: TabSlotProps
    panel: TabPanelSlotProps
  }>,
  setup(props, { emit, slots }) {
    const mql = isClient && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)')
    const noAnim = shallowRef(!mql || mql.matches)
    if (mql) {
      const sync = (e: MediaQueryListEvent) => {
        noAnim.value = e.matches
      }
      mql.addEventListener('change', sync)
      onScopeDispose(() => mql.removeEventListener('change', sync))
    }

    const tabs = useTabs({
      count: () => props.items.length,
      modelValue: () => props.modelValue,
      dir: () => props.dir,
      orientation: () => props.orientation,
      disabled: () => props.items.map(t => !!(t as TabListObjectItem).disabled),
      onChange: next => emit('update:modelValue', next),
    })

    return () => {
      const vert = props.orientation === 'vertical'
      const axis = vert ? 'block' : 'inline'
      const d = tabs.dir.value
      const act = tabs.active.value
      const panels: VNode[] = []
      const buttons = props.items.map((item, index) => {
        const o = item as TabListObjectItem
        const key = o.key != null ? o.key : index
        const selected = act === index
        const tp = tabs.tabProps(index)
        panels.push(h(
          'div',
          { key, ...tabs.panelProps(index) },
          slots.panel ? slots.panel({ item, index, selected }) : o.content,
        ))
        return h(
          'button',
          { key, type: 'button', style: { flexShrink: 0 }, ...tp },
          slots.tab
            ? slots.tab({ item, index, selected, disabled: !!tp.disabled })
            : (typeof item === 'string' ? item : o.label),
        )
      })

      return h('div', { dir: d }, [
        h(
          'div',
          {
            ref: tabs.listRef,
            role: 'tablist',
            dir: d,
            'aria-orientation': vert ? 'vertical' : 'horizontal',
            'aria-label': props.label,
            style: {
              position: 'relative',
              display: 'flex',
              flexDirection: vert ? 'column' : 'row',
              [vert ? 'overflowBlock' : 'overflowInline']: 'auto',
            },
            onKeydown: tabs.onKeydown,
          },
          [
            ...buttons,
            act >= 0 && h('span', {
              class: 'rtl-tablist-indicator',
              'aria-hidden': 'true',
              style: {
                position: 'absolute',
                [vert ? 'insetInlineStart' : 'insetBlockEnd']: 0,
                [vert ? 'inlineSize' : 'blockSize']: '2px',
                background: 'currentColor',
                pointerEvents: 'none',
                transition: noAnim.value ? 'none' : `inset-${axis}-start .15s,${axis}-size .15s`,
                ...tabs.indicatorStyle.value,
              },
            }),
          ],
        ),
        ...panels,
      ])
    }
  },
})
