import type { ComputedRef, Ref, WritableComputedRef } from 'vue'
import { h, ref } from 'vue'
import {
  tabAria,
  tabIndicator,
  tabKeyboard,
  TabList,
  tabScrollTarget,
  useTabs,
} from 'vue-rtl-kit'
import type {
  TabActivation,
  TabAriaOptions,
  TabAriaPanelProps,
  TabAriaResult,
  TabAriaTabProps,
  TabDisabled,
  TabIndicatorOptions,
  TabIndicatorPosition,
  TabIndicatorStyle,
  TabKeyboardOptions,
  TabKeyboardResult,
  TabKeyEvent,
  TabListItem,
  TabListObjectItem,
  TabOrientation,
  TabPanelSlotProps,
  TabRect,
  TabScrollTargetOptions,
  TabSlotProps,
  UseTabProps,
  UseTabsOptions,
  UseTabsReturn,
} from 'vue-rtl-kit'

export const orientation: TabOrientation = 'horizontal'
export const activation: TabActivation = 'auto'
export const disabledList: TabDisabled = [1, 3]

export const keyboardOpts: TabKeyboardOptions = {
  index: 0,
  count: 4,
  dir: 'rtl',
  orientation,
  activation,
  disabled: disabledList,
}
export const keyboardRes: TabKeyboardResult = tabKeyboard('ArrowLeft', keyboardOpts)

export const rects: readonly TabRect[] = [
  { left: 220, width: 80 },
  { left: 120, width: 100 },
]
export const indicatorOpts: TabIndicatorOptions = {
  dir: 'rtl',
  container: { left: 0, width: 300 },
}
export const indicatorPos: TabIndicatorPosition = tabIndicator(rects, 0, indicatorOpts)

export const scrollOpts: TabScrollTargetOptions = {
  dir: 'rtl',
  viewport: { left: 0, width: 300 },
  scrollStart: 0,
  padding: 16,
}
export const scrollTarget: number = tabScrollTarget(rects, 1, scrollOpts)

export const ariaOpts: TabAriaOptions = {
  id: 'account',
  index: 0,
  selected: true,
  panelId: 'account-custom-panel',
}
export const ariaRes: TabAriaResult = tabAria(ariaOpts)
export const ariaTab: TabAriaTabProps = ariaRes.tabProps
export const ariaPanel: TabAriaPanelProps = ariaRes.panelProps

const model = ref(0)
export const useTabsOpts: UseTabsOptions = {
  count: () => 3,
  modelValue: model,
  dir: () => 'rtl',
  orientation: ref<TabOrientation>('horizontal'),
  activation: 'manual',
  disabled: [1],
}
export const tabs: UseTabsReturn = useTabs(useTabsOpts)
export const active: WritableComputedRef<number> = tabs.active
export const resolvedDir: ComputedRef<'ltr' | 'rtl'> = tabs.dir
export const listRef: Ref<HTMLElement | null> = tabs.listRef
export const indicatorStyle: Readonly<Ref<TabIndicatorStyle>> = tabs.indicatorStyle
export const firstTabProps: UseTabProps = tabs.tabProps(0)
export const firstPanelProps: TabAriaPanelProps = tabs.panelProps(0)
export const keyHandler: (event: TabKeyEvent) => void = tabs.onKeydown
tabs.scrollIntoView(1)
tabs.active.value = 2

export const objectItem: TabListObjectItem = { key: 'billing', label: 'الفواتير', disabled: false }
export const listItems: readonly TabListItem[] = ['نظرة عامة', objectItem]
export const vnode = h(TabList, {
  modelValue: model.value,
  items: listItems,
  dir: 'rtl',
  orientation: 'horizontal',
  label: 'أقسام الحساب',
  'onUpdate:modelValue': (next: number) => {
    model.value = next
  },
})

export function checkSlots(instance: InstanceType<typeof TabList>): void {
  const tabSlotProps: TabSlotProps = { item: objectItem, index: 1, selected: true, disabled: false }
  const panelSlotProps: TabPanelSlotProps = { item: 'نظرة عامة', index: 0, selected: false }
  instance.$slots.tab?.(tabSlotProps)
  instance.$slots.panel?.(panelSlotProps)
}

// @ts-expect-error dir must be 'ltr' | 'rtl', never 'auto'
tabKeyboard('ArrowLeft', { index: 0, count: 3, dir: 'auto' })
// @ts-expect-error orientation must be 'horizontal' | 'vertical'
tabKeyboard('ArrowLeft', { index: 0, count: 3, dir: 'rtl', orientation: 'both' })
// @ts-expect-error activation must be 'auto' | 'manual'
tabKeyboard('ArrowLeft', { index: 0, count: 3, dir: 'rtl', activation: 'click' })
// @ts-expect-error useTabs requires count
useTabs({ modelValue: model })
// @ts-expect-error indicatorStyle is a readonly ref
tabs.indicatorStyle.value = { inlineSize: '10px' }
