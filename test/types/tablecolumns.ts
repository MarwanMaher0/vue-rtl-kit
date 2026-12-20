import type { ComputedRef, CSSProperties, Ref } from 'vue'
import { h, ref } from 'vue'
import { ColumnResizer, fitColumns, pinOffsets, resizeColumn, resizeKeyboard, useTableColumns } from 'vue-rtl-kit'
import type {
  ColumnHandleProps,
  ColumnPinStyle,
  ColumnStyle,
  FitColumnsOptions,
  PinnedColumns,
  ResizeColumnOptions,
  ResizeKeyboardOptions,
  UseTableColumnsOptions,
  UseTableColumnsReturn,
} from 'vue-rtl-kit'

export const pinned: PinnedColumns = { start: [0, 1], end: [3] }
export const offsets: ColumnPinStyle[] = pinOffsets([120, 80, 60, 40], pinned, 'rtl')
export const pinnedStyle: ColumnPinStyle = offsets[0]!
export const position: 'static' | 'sticky' = pinnedStyle.position
export const insetStart: string | undefined = pinnedStyle.insetInlineStart
export const insetEnd: string | undefined = pinnedStyle.insetInlineEnd
export const unpinned: ColumnPinStyle = pinOffsets([120])[0]!

export const resizeOptions: ResizeColumnOptions = { startX: 300, currentX: 260, dir: 'rtl', min: 100, max: 400 }
export const resized: number = resizeColumn(200, resizeOptions)
export const keyboardOptions: ResizeKeyboardOptions = { width: 200, dir: 'rtl', step: 8, bigStep: 32, min: 100 }
export const moved: number | null = resizeKeyboard('ArrowLeft', keyboardOptions)
export const fitOptions: FitColumnsOptions = { min: 48 }
export const fitted: number[] = fitColumns([300, 200], 450, fitOptions)

const widths = ref([240, 120])
export const options: UseTableColumnsOptions = {
  widths,
  pinned: () => ({ start: [0] }),
  dir: () => 'rtl',
  min: ref(100),
  max: () => 500,
  step: 16,
  bigStep: 64,
  label: (index: number) => `العمود ${index + 1}`,
  onCommit: (width: number, index: number) => { widths.value[index] = width },
}
export const columns: UseTableColumnsReturn = useTableColumns(options)
export const style: ColumnStyle = columns.styles(0)
export const inlineSize: string | number | undefined = style.inlineSize
export const sticky: string | undefined = style.position
export const props: ColumnHandleProps = columns.handleProps(1)
export const handleStyle: CSSProperties = props.style
export const role: 'separator' = props.role
export const tabindex: 0 = props.tabindex
export const orientation: 'vertical' = props['aria-orientation']
export const label: string = props['aria-label']
export const column: number = props['data-column']
export const now: number | undefined = props['aria-valuenow']
export const pointerdown: (event: PointerEvent) => void = props.onPointerdown
export const keydown: (event: KeyboardEvent) => void = props.onKeydown
export const dblclick: (event: MouseEvent) => void = props.onDblclick
export const reset: (index?: number) => void = columns.reset
export const fit: number[] = columns.fit(300)
export const dragging: Readonly<Ref<number | null>> = columns.dragging
export const dir: ComputedRef<'rtl' | 'ltr'> = columns.dir

export const resizer = h(ColumnResizer, {
  modelValue: widths.value[0],
  min: 100,
  max: 500,
  step: 8,
  bigStep: 32,
  dir: 'rtl',
  label: 'الاسم',
  'onUpdate:modelValue': (next: number) => { widths.value = [next, 120] },
})
useTableColumns({ widths })
columns.reset(0)

// @ts-expect-error Only the two writing directions are supported.
pinOffsets([120], { start: [0] }, 'auto')
// @ts-expect-error A resize needs the pointer positions.
resizeColumn(200, { dir: 'rtl' })
// @ts-expect-error A keyboard resize needs the current width.
resizeKeyboard('ArrowLeft', { dir: 'rtl' })
// @ts-expect-error useTableColumns needs the widths ref.
useTableColumns({ pinned: { start: [0] } })
// @ts-expect-error useTableColumns needs a writable array ref, not a single width.
useTableColumns({ widths: ref(240) })
// @ts-expect-error Pinned columns are indices, not column names.
useTableColumns({ widths, pinned: { start: ['name'] } })
// @ts-expect-error The direction is 'rtl' or 'ltr'.
h(ColumnResizer, { modelValue: 240, dir: 'auto' })
// @ts-expect-error Pins are logical; there is no physical side to read.
export const left: string = pinnedStyle.left
