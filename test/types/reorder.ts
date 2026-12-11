import type { ComputedRef } from 'vue'
import { h, ref } from 'vue'
import { moveItem, reorderAnnouncement, reorderKey, useReorderList } from 'vue-rtl-kit'
import type {
  ReorderAnnouncement,
  ReorderChange,
  ReorderItemProps,
  ReorderKeyAction,
  UseReorderListOptions,
  UseReorderListReturn,
} from 'vue-rtl-kit'

interface Card { id: number; title: string }

const model = ref<Card[]>([{ id: 1, title: 'Plan' }])
const title = model.value[0]!.title
const options: UseReorderListOptions<Card, number> = {
  getKey: item => item.id,
  getLabel: item => item.title,
  orientation: () => 'grid',
  dir: ref('rtl'),
  columns: 3,
  locale: 'ar',
  onReorder: ({ items }: ReorderChange<Card>) => { model.value = items },
}

const reorder: UseReorderListReturn<Card, number> = useReorderList(model, options)
export const preview: ComputedRef<readonly Card[]> = reorder.items
export const active: ComputedRef<number | null> = reorder.grabbedKey
export const bindings: ReorderItemProps = reorder.itemProps(1)
export const handle = h('button', { key: 1, ...bindings }, title)
export const action: ReorderKeyAction | null = reorderKey('Home', { dir: 'rtl' })
export const moved: Card[] = moveItem(model.value, 0, 1)
const event: ReorderAnnouncement = { type: 'grab', label: title, position: 1, total: 1 }
export const announcement: string = reorderAnnouncement(event, { locale: 'ar' })
const inferred = useReorderList(model, { getKey: item => item.id })
export const inferredKey: ComputedRef<number | null> = inferred.grabbedKey
export const frozen: readonly string[] = moveItem(Object.freeze(['a', 'b']), 0, 1)

// @ts-expect-error A numeric key cannot be passed as a string.
reorder.itemProps('1')
// @ts-expect-error Keys must be valid Vue vnode keys.
useReorderList(model, { getKey: item => ({ id: item.id }) })
// @ts-expect-error This orientation is not supported.
reorderKey('Home', { dir: 'rtl', orientation: 'both' })
