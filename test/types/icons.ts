import type { ComputedRef } from 'vue'
import { h, ref } from 'vue'
import {
  iconMirrorClass, iconMirrorStyle, registerMirrorRule, RtlIcon, shouldMirrorIcon, UnknownIconError, useIconMirror,
} from 'vue-rtl-kit'
import type {
  Direction, IconMirrorClass, IconMirrorRule, IconMirrorRules, IconMirrorStyle,
  ShouldMirrorIconOptions, UseIconMirrorOptions, UseIconMirrorReturn,
} from 'vue-rtl-kit'

const rule: IconMirrorRule = { pattern: /^app-/, mirror: true }
const list: IconMirrorRules = [rule, { pattern: 'volume-*', mirror: false }] as const
const map: IconMirrorRules = { 'app-bike': true, 'arrow-left': false } as const
const options: ShouldMirrorIconOptions = { dir: 'rtl', rules: list, strict: true, mirror: undefined }
export const mirrored: boolean = shouldMirrorIcon('mdi:arrow-left', options)
export const byDefault: boolean = shouldMirrorIcon('arrow-left')
export const missing: boolean = shouldMirrorIcon(null, { rules: map })
export const style: IconMirrorStyle = iconMirrorStyle('chevron-right', 'rtl')
export const transform: 'scaleX(-1)' | undefined = style.transform
export const styleFromOptions: { transform?: string } = iconMirrorStyle('chevron-right', { dir: 'ltr', rules: map })
export const className: IconMirrorClass = iconMirrorClass('chevron-right', 'ltr')
export const classLiteral: 'rtl-flip' | '' = iconMirrorClass(undefined)
export const dispose: () => void = registerMirrorRule('app-bike', true)
registerMirrorRule(/^app-/i, false)()

const error = new UnknownIconError('home')
export const icon: string = error.icon
export const base: Error = error
export function iconOf(caught: unknown): string {
  return caught instanceof UnknownIconError ? caught.icon : ''
}

// @ts-expect-error Only "rtl" and "ltr" are directions.
shouldMirrorIcon('arrow-left', { dir: 'auto' })
// @ts-expect-error A rule's decision is a boolean.
shouldMirrorIcon('arrow-left', { rules: { 'arrow-left': 'yes' } })
// @ts-expect-error A rule needs its decision.
shouldMirrorIcon('arrow-left', { rules: [{ pattern: 'arrow-left' }] })
// @ts-expect-error The name is a string.
shouldMirrorIcon(24)
// @ts-expect-error The decision is required.
registerMirrorRule('app-bike')
// @ts-expect-error A pattern is a string or a regular expression.
registerMirrorRule(['app-bike'], true)
// @ts-expect-error The style holds only the flip transform.
style.transform = 'scaleX(1)'
// @ts-expect-error The error keeps the icon name read-only.
error.icon = 'user'

const name = ref<string | null>('arrow-left')
const dir = ref<Direction | undefined>()
const reactive: UseIconMirrorOptions = { dir, mirror: () => undefined, rules: () => map, strict: ref(false) }
const bound: UseIconMirrorReturn = useIconMirror(name, reactive)
export const flag: ComputedRef<boolean> = bound.mirrored
export const boundStyle: ComputedRef<IconMirrorStyle> = bound.style
export const boundClass: ComputedRef<IconMirrorClass> = bound.class
export const fromGetter: boolean = useIconMirror(() => 'undo').mirrored.value
export const fromValue: boolean = useIconMirror('undo', { dir: 'rtl', mirror: true }).mirrored.value
// @ts-expect-error The results are read-only.
bound.mirrored.value = true
// @ts-expect-error The direction option is a direction, a ref or a getter.
useIconMirror('undo', { dir: 'auto' })
// @ts-expect-error A name is required.
useIconMirror()

export const wrapped = h(RtlIcon, { name: 'arrow-left', dir: 'rtl', mirror: false }, () => h('svg'))
export const bare = h(RtlIcon, null, () => '→')
// @ts-expect-error The dir prop is "rtl" or "ltr".
h(RtlIcon, { name: 'arrow-left', dir: 'auto' })
// @ts-expect-error The mirror prop is a boolean.
h(RtlIcon, { name: 'arrow-left', mirror: 'yes' })
// @ts-expect-error The name prop is a string.
h(RtlIcon, { name: 24 })
