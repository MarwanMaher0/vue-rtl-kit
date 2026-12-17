import type { ComputedRef } from 'vue'
import { ref } from 'vue'
import { axisSide, formatTick, formatTicks, legendOrder, mirrorAnchor, mirrorBand, mirrorScale, niceTicks, useChartAxis } from 'vue-rtl-kit'
import type { AxisAnchor, FormatTickOptions, MirrorOptions, NiceTicksOptions, NiceTicksResult, UseChartAxisOptions, UseChartAxisReturn } from 'vue-rtl-kit'

const options: NiceTicksOptions = { count: 4, step: 2.5, includeZero: true }
export const axis: NiceTicksResult = niceTicks(2, 10, options)
const format: FormatTickOptions = { locale: 'ar', numberingSystem: 'arab', currency: 'SAR', compact: true }
export const label: string = formatTick(1500, format)
export const labels: string[] = formatTicks([1, 2] as const, { unit: '%' })
const rtl: MirrorOptions = { dir: 'rtl' }
export const pixels: [number, number] = mirrorScale([0, 100] as const, rtl)
export const x: number = mirrorBand(30, 15, 100, rtl)
export const anchor: AxisAnchor = mirrorAnchor('middle', 'rtl')
export const side: 'left' | 'right' = axisSide('start', 'rtl')
export const legend: { id: number }[] = legendOrder([{ id: 1 }], 'ltr')

const config: UseChartAxisOptions = { domain: ref([0, 1] as const), width: () => 100, dir: () => 'rtl', locale: ref('ar') }
const chart: UseChartAxisReturn = useChartAxis(config)
export const ticks: ComputedRef<number[]> = chart.ticks
export const text: ComputedRef<string[]> = chart.labels
export const value: number = chart.invert(chart.scale(0.2))
// @ts-expect-error Both bounds are required.
useChartAxis({ domain: [2], width: 100 })
// @ts-expect-error Only logical sides are accepted.
axisSide('left', 'rtl')
// @ts-expect-error SVG uses middle, not center.
mirrorAnchor('center', rtl)
// @ts-expect-error The step is numeric.
niceTicks(0, 1, { step: 'auto' })
