import type { ListMarkerOptions, ListMarkerStyle, ListMarkerSuffix, ToAbjadOptions } from 'vue-rtl-kit'
import { counterStyleCss, fromAbjad, listMarker, toAbjad, vArabicList } from 'vue-rtl-kit'

export const numeral: string = toAbjad(1446)
export const separated: string = toAbjad(1446, { separator: ' ' satisfies ToAbjadOptions['separator'] })
export const parsed: number | null = fromAbjad('غ تم و')
export const marker: string = listMarker(3, 'hijai' satisfies ListMarkerStyle, ')' satisfies ListMarkerSuffix)
export const rule: string = counterStyleCss('contract-clauses', 'abjad')
export const options: ListMarkerOptions = { style: 'arabic-indic', suffix: 'none' }
export const directive: typeof vArabicList = vArabicList

// @ts-expect-error Only the four styles have markers.
listMarker(1, 'roman')
// @ts-expect-error The suffix is a hyphen, a bracket, a dot or none.
listMarker(1, 'abjad', ':')
