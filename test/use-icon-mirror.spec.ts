/**
 * useIconMirror: the mirrored state, style and class of an icon that follow
 * its name and the direction around it.
 *
 * Covers a ref, a getter and a plain name, the direction from createRtl(),
 * from <RtlProvider> and from the dir option, the explicit override, rules,
 * strict mode and use outside a component.
 */
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { computed, defineComponent, effectScope, h, isReadonly, isRef, nextTick, ref, watch } from 'vue'
import { createRtl, registerMirrorRule, RtlProvider, UnknownIconError, useDirection, useIconMirror } from '../src'
import type { Direction, UseIconMirrorOptions, UseIconMirrorReturn } from '../src'
import { resetDetachedDirection } from '../src/composables/useDirection'

afterEach(resetDetachedDirection)

/** Run the composable inside a component, optionally under the plugin or a provider. */
function setupIn(
  run: () => UseIconMirrorReturn,
  wrap: { plugin?: ReturnType<typeof createRtl>, provider?: Direction } = {},
) {
  let result!: UseIconMirrorReturn
  const Child = defineComponent({
    setup() {
      result = run()
      return () => h('i', { style: result.style.value, class: result.class.value })
    },
  })
  const Root = defineComponent({
    render: () => (wrap.provider ? h(RtlProvider, { dir: wrap.provider }, () => h(Child)) : h(Child)),
  })
  const wrapper = mount(Root, { global: { plugins: wrap.plugin ? [wrap.plugin] : [] } })
  return { wrapper, result }
}

describe('useIconMirror following the name', () => {
  it('returns read-only computed refs', () => {
    const { mirrored, style, class: mirrorClass } = useIconMirror('arrow-left', { dir: 'rtl' })
    for (const value of [mirrored, style, mirrorClass]) {
      expect(isRef(value)).toBe(true)
      expect(isReadonly(value)).toBe(true)
    }
    expect(mirrored.value).toBe(true)
    expect(style.value).toEqual({ transform: 'scaleX(-1)' })
    expect(mirrorClass.value).toBe('rtl-flip')
  })

  it('follows a ref', () => {
    const name = ref<string | null>('arrow-left')
    const { mirrored, style, class: mirrorClass } = useIconMirror(name, { dir: 'rtl' })
    expect(mirrored.value).toBe(true)

    name.value = 'clock'
    expect(mirrored.value).toBe(false)
    expect(style.value).toEqual({})
    expect(mirrorClass.value).toBe('')

    name.value = 'mdi:chevron-right'
    expect(mirrored.value).toBe(true)
    expect(style.value).toEqual({ transform: 'scaleX(-1)' })
    expect(mirrorClass.value).toBe('rtl-flip')

    name.value = null
    expect(mirrored.value).toBe(false)
    name.value = ''
    expect(mirrored.value).toBe(false)
  })

  it('follows a getter and a computed ref', () => {
    const icon = ref({ name: 'undo' })
    const fromGetter = useIconMirror(() => icon.value.name, { dir: 'rtl' })
    const fromComputed = useIconMirror(computed(() => icon.value.name), { dir: 'rtl' })
    expect(fromGetter.mirrored.value).toBe(true)
    expect(fromComputed.mirrored.value).toBe(true)

    icon.value = { name: 'pause' }
    expect(fromGetter.mirrored.value).toBe(false)
    expect(fromComputed.mirrored.value).toBe(false)
  })

  it('triggers watchers once per change', async () => {
    const name = ref('arrow-left')
    const scope = effectScope()
    const seen: boolean[] = []
    scope.run(() => {
      const { mirrored } = useIconMirror(name, { dir: 'rtl' })
      watch(mirrored, value => seen.push(value))
    })
    name.value = 'arrow-right'
    await nextTick()
    expect(seen).toEqual([])
    name.value = 'check'
    await nextTick()
    name.value = 'reply'
    await nextTick()
    expect(seen).toEqual([false, true])
    scope.stop()
  })
})

describe('useIconMirror direction', () => {
  it('uses the detached left-to-right fallback outside a component', () => {
    expect(useIconMirror('arrow-left').mirrored.value).toBe(false)
    expect(useIconMirror('arrow-left').style.value).toEqual({})
    expect(useIconMirror('arrow-left', { dir: 'rtl' }).mirrored.value).toBe(true)
  })

  it('reads the direction from createRtl() and follows it', async () => {
    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar', syncDocument: false })
    const { wrapper, result } = setupIn(() => useIconMirror('arrow-left'), { plugin: rtl })
    try {
      expect(result.mirrored.value).toBe(true)
      expect(wrapper.get('i').attributes('style')).toBe('transform: scaleX(-1);')
      expect(wrapper.get('i').classes()).toEqual(['rtl-flip'])

      rtl.setLocale('en')
      await nextTick()
      expect(result.mirrored.value).toBe(false)
      expect(wrapper.get('i').attributes('style') ?? '').toBe('')
      expect(wrapper.get('i').classes()).toEqual([])

      rtl.toggleDirection()
      await nextTick()
      expect(result.mirrored.value).toBe(true)
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('reads the nearest <RtlProvider> before the app direction', () => {
    const rtl = createRtl({ defaultLocale: 'ar', syncDocument: false })
    const inLtrIsland = setupIn(() => useIconMirror('arrow-left'), { plugin: rtl, provider: 'ltr' })
    const inRtlIsland = setupIn(() => useIconMirror('arrow-left'), { provider: 'rtl' })
    try {
      expect(inLtrIsland.result.mirrored.value).toBe(false)
      expect(inRtlIsland.result.mirrored.value).toBe(true)
    }
    finally {
      inLtrIsland.wrapper.unmount()
      inRtlIsland.wrapper.unmount()
      rtl.dispose()
    }
  })

  it('follows the scope when it is flipped from inside', async () => {
    let toggle!: () => Direction
    const { wrapper, result } = setupIn(() => {
      toggle = useDirection().toggleDirection
      return useIconMirror('chevron-right')
    }, { provider: 'ltr' })
    try {
      expect(result.mirrored.value).toBe(false)
      expect(toggle()).toBe('rtl')
      await nextTick()
      expect(result.mirrored.value).toBe(true)
      expect(wrapper.get('i').attributes('style')).toBe('transform: scaleX(-1);')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('prefers the dir option, as a value, a ref or a getter, and falls back when it is empty', () => {
    const rtl = createRtl({ defaultLocale: 'ar', syncDocument: false })
    const dir = ref<Direction | undefined>('ltr')
    const props: { dir?: Direction | null } = { dir: 'ltr' }
    let fromRef!: UseIconMirrorReturn
    let fromValue!: UseIconMirrorReturn
    const { wrapper, result } = setupIn(() => {
      fromRef = useIconMirror('arrow-left', { dir })
      fromValue = useIconMirror('arrow-left', { dir: 'ltr' })
      return useIconMirror('arrow-left', { dir: () => props.dir })
    }, { plugin: rtl })
    try {
      expect(fromValue.mirrored.value).toBe(false)
      expect(fromRef.mirrored.value).toBe(false)
      expect(result.mirrored.value).toBe(false)

      dir.value = undefined
      expect(fromRef.mirrored.value).toBe(true)
      dir.value = 'rtl'
      rtl.setDirection('ltr')
      expect(fromRef.mirrored.value).toBe(true)
      expect(fromValue.mirrored.value).toBe(false)
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
    expect(useIconMirror('arrow-left', { dir: () => null }).mirrored.value).toBe(false)
  })
})

describe('useIconMirror options', () => {
  it('applies an explicit override and returns to the name when it is cleared', () => {
    const mirror = ref<boolean | null | undefined>(undefined)
    const forced = useIconMirror('clock', { dir: 'rtl', mirror })
    const pinned = useIconMirror('arrow-left', { dir: 'rtl', mirror: () => mirror.value === true ? false : undefined })
    expect(forced.mirrored.value).toBe(false)
    expect(pinned.mirrored.value).toBe(true)

    mirror.value = true
    expect(forced.mirrored.value).toBe(true)
    expect(forced.style.value).toEqual({ transform: 'scaleX(-1)' })
    expect(pinned.mirrored.value).toBe(false)

    mirror.value = null
    expect(forced.mirrored.value).toBe(false)
    expect(useIconMirror('arrow-left', { dir: 'rtl', mirror: false }).class.value).toBe('')
    expect(useIconMirror('clock', { dir: 'ltr', mirror: true }).mirrored.value).toBe(false)
  })

  it('follows reactive rules', () => {
    const rules = ref<Record<string, boolean> | undefined>(undefined)
    const { mirrored } = useIconMirror('app-bike', { dir: 'rtl', rules })
    expect(mirrored.value).toBe(false)
    rules.value = { 'app-bike': true }
    expect(mirrored.value).toBe(true)
    rules.value = { 'app-bike': false }
    expect(mirrored.value).toBe(false)
    expect(useIconMirror('arrow-left', { dir: 'rtl', rules: () => [{ pattern: /^arrow/, mirror: false }] }).mirrored.value).toBe(false)
  })

  it('sees a rule registered before the value is read', () => {
    const dispose = registerMirrorRule('app-bike', true)
    try {
      expect(useIconMirror('app-bike', { dir: 'rtl' }).mirrored.value).toBe(true)
    }
    finally {
      dispose()
    }
    expect(useIconMirror('app-bike', { dir: 'rtl' }).mirrored.value).toBe(false)
  })

  it('throws for an unknown name in strict mode when the value is read', () => {
    const strict = ref(false)
    const options: UseIconMirrorOptions = { dir: 'rtl', strict }
    const { mirrored } = useIconMirror('zzz', options)
    expect(mirrored.value).toBe(false)
    strict.value = true
    expect(() => mirrored.value).toThrow(UnknownIconError)
    expect(() => useIconMirror('zzz', options).style.value).toThrow(UnknownIconError)
    expect(() => useIconMirror(() => '', { strict: true }).class.value).toThrow(UnknownIconError)
    expect(useIconMirror('arrow-left', { dir: 'rtl', strict: () => true }).mirrored.value).toBe(true)
  })
})
