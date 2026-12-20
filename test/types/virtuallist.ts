import type { ComputedRef, CSSProperties, Ref } from 'vue'
import { h, ref, shallowRef } from 'vue'
import { scrollOffsetFor, useVirtualList, virtualItemStyle, virtualKeyboard, VirtualList, virtualRange } from 'vue-rtl-kit'
import type {
  Direction,
  UseVirtualListOptions,
  UseVirtualListReturn,
  VirtualAlign,
  VirtualAxis,
  VirtualItemSize,
  VirtualItemStyle,
  VirtualItemStyleOptions,
  VirtualKeyboardOptions,
  VirtualListExposed,
  VirtualListItem,
  VirtualListSlotProps,
  VirtualRange,
  VirtualRangeOptions,
  VirtualScrollOffsetOptions,
  VirtualScrollToIndexOptions,
} from 'vue-rtl-kit'

const rangeOptions: VirtualRangeOptions = { offset: 400, viewport: 200, count: 1000, itemSize: 40, overscan: 3, gap: 8 }
export const range: VirtualRange = virtualRange(rangeOptions)
export const start: number = range.start
export const end: number = range.end
export const before: number = range.before
export const after: number = range.after
export const total: number = range.total
export const empty: VirtualRange = virtualRange({ offset: 0, viewport: 0, count: 0, itemSize: [] })

const sizes: VirtualItemSize = [40, 60, 80]
const axis: VirtualAxis = 'inline'
const styleOptions: VirtualItemStyleOptions = { axis, dir: 'rtl', gap: 4 }
export const style: VirtualItemStyle = virtualItemStyle(2, sizes, styleOptions)
export const inset: string = style.insetInlineStart
export const pinned: Direction | undefined = style.direction
// The style can be bound directly.
export const css: CSSProperties = virtualItemStyle(0, 40)

const align: VirtualAlign = 'nearest'
const scrollOptions: VirtualScrollOffsetOptions = { align, viewport: 200, gap: 0, count: 3, offset: 0 }
export const target: number = scrollOffsetFor(1, sizes, scrollOptions)
export const plain: number = scrollOffsetFor(1, 40)

const keyOptions: VirtualKeyboardOptions = { index: 3, count: 10, dir: 'rtl', pageSize: 5, axis: 'block' }
export const next: number | null = virtualKeyboard('ArrowRight', keyOptions)

const container = shallowRef<HTMLElement | null>(null)
export const options: UseVirtualListOptions = {
  count: ref(100),
  itemSize: () => 40,
  overscan: 2,
  gap: ref(0),
  axis: ref<VirtualAxis>('inline'),
  dir: () => 'rtl',
  container,
}
export const list: UseVirtualListReturn = useVirtualList(options)
export const items: ComputedRef<VirtualListItem[]> = list.items
export const first: VirtualListItem | undefined = list.items.value[0]
export const itemStyle: VirtualItemStyle | undefined = first?.style
export const totalSize: ComputedRef<number> = list.totalSize
export const resolved: ComputedRef<Direction> = list.dir
export const active: Ref<number> = list.activeIndex
const toIndex: VirtualScrollToIndexOptions = { align: 'center', behavior: 'smooth' }
list.scrollToIndex(3, toIndex)
list.scrollToIndex(3)
list.onScroll()
export const onKeydown: (event: KeyboardEvent) => void = list.onKeydown
export const onFocusin: (event: FocusEvent) => void = list.onFocusin
useVirtualList({ count: 10, itemSize: [10, 20] })

export const component = h(VirtualList, { count: 100, itemSize: 40, axis: 'inline', dir: 'rtl', overscan: 2, gap: 4, label: 'الصور' })
export const sized = h(VirtualList, { count: 3, itemSize: [40, 60, 80] })

export function slots(instance: InstanceType<typeof VirtualList>): void {
  const props: VirtualListSlotProps = { index: 0, active: true, offset: 0, size: 40 }
  instance.$slots.default?.(props)
}

export function exposed(instance: InstanceType<typeof VirtualList>): void {
  const api: VirtualListExposed = instance
  api.scrollToIndex(3, { align: 'start' })
}

export const listRef = ref<InstanceType<typeof VirtualList> | null>(null)
listRef.value?.scrollToIndex(3)

// @ts-expect-error The count is required.
virtualRange({ offset: 0, viewport: 200, itemSize: 40 })
// @ts-expect-error Physical axes are not accepted.
virtualItemStyle(0, 40, { axis: 'horizontal' })
// @ts-expect-error Physical alignments are not accepted.
scrollOffsetFor(0, 40, { align: 'left' })
// @ts-expect-error The keyboard needs the current index.
virtualKeyboard('ArrowRight', { count: 10 })
// @ts-expect-error The offset is read-only.
list.offset.value = 10
// @ts-expect-error Item sizes are numbers.
useVirtualList({ count: 10, itemSize: '40px' })
