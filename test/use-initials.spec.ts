/**
 * useInitials: initials, dir and color that follow a name field.
 *
 * Covers following a ref, a getter and a plain string, reactive options
 * (max and palette), the palette value versus the bucket index, read-only
 * computed refs, watchers, and use inside and outside a component.
 */
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, effectScope, h, isReadonly, isRef, nextTick, ref, watch } from 'vue'
import { getInitials, initialsColor, useInitials } from '../src'
import type { UseInitialsOptions, UseInitialsReturn } from '../src'

describe('useInitials following the name', () => {
  it('follows a ref', () => {
    const name = ref('عبد الرحمن')
    const { initials, dir } = useInitials(name)
    expect(initials.value).toEqual({ text: 'ع\u200Cر', letters: ['ع', 'ر'], dir: 'rtl' })
    expect(dir.value).toBe('rtl')

    name.value = 'Jane Doe'
    expect(initials.value).toEqual({ text: 'JD', letters: ['J', 'D'], dir: 'ltr' })
    expect(dir.value).toBe('ltr')

    name.value = ''
    expect(initials.value).toEqual({ text: '', letters: [], dir: 'ltr' })
  })

  it('follows a getter and a computed ref', () => {
    const person = ref('محمد بن سلمان')
    const fromGetter = useInitials(() => person.value)
    const fromComputed = useInitials(computed(() => person.value))
    expect(fromGetter.initials.value.letters).toEqual(['م', 'س'])
    expect(fromComputed.initials.value.letters).toEqual(['م', 'س'])

    person.value = 'فاطمة الزهراء'
    expect(fromGetter.initials.value.letters).toEqual(['ف', 'ز'])
    expect(fromComputed.initials.value.letters).toEqual(['ف', 'ز'])
  })

  it('accepts a plain string and a nullish name', () => {
    expect(useInitials('نور').initials.value).toEqual({ text: 'ن', letters: ['ن'], dir: 'rtl' })
    const name = ref<string | null | undefined>(null)
    const { initials } = useInitials(name)
    expect(initials.value).toEqual({ text: '', letters: [], dir: 'ltr' })
    name.value = undefined
    expect(initials.value.letters).toEqual([])
    name.value = 'أحمد'
    expect(initials.value.letters).toEqual(['أ'])
    name.value = 42 as unknown as string
    expect(initials.value.letters).toEqual([])
  })

  it('passes the options through to getInitials', () => {
    const name = ref('أحمد علي محمود')
    expect(useInitials(name, { max: 1 }).initials.value.letters).toEqual(['أ'])
    expect(useInitials(name, { max: 3 }).initials.value.letters).toEqual(['أ', 'ع', 'م'])
    expect(useInitials(name, { max: 3, separator: ' ' }).initials.value.text).toBe('أ ع م')
    expect(useInitials(ref('سيدي محمد'), { skipWords: new Set(['سيدي']) }).initials.value.letters).toEqual(['م'])
  })

  it('follows reactive options from a ref and from a getter', () => {
    const name = ref('أحمد علي محمود')
    const options = ref<UseInitialsOptions<never> | undefined>(undefined)
    const max = ref(1)
    const fromRef = useInitials(name, options)
    const fromGetter = useInitials(name, () => ({ max: max.value }))
    expect(fromRef.initials.value.letters).toEqual(['أ', 'م'])
    expect(fromGetter.initials.value.letters).toEqual(['أ'])

    options.value = { max: 3 }
    max.value = 3
    expect(fromRef.initials.value.letters).toEqual(['أ', 'ع', 'م'])
    expect(fromGetter.initials.value.letters).toEqual(['أ', 'ع', 'م'])
  })
})

describe('useInitials color', () => {
  it('answers the bucket index without a palette', () => {
    const name = ref('محمد')
    const { color } = useInitials(name)
    expect(color.value).toBe(initialsColor('محمد'))
    expect(color.value).toBeGreaterThanOrEqual(0)
    expect(color.value).toBeLessThan(8)

    name.value = 'مُحَمَّد'
    expect(color.value).toBe(initialsColor('محمد'))
  })

  it('answers a palette entry with a palette', () => {
    const palette = ['#336699', '#993366']
    const name = ref('عبد الرحمن')
    const { color } = useInitials(name, { palette })
    expect(color.value).toBe(palette[initialsColor('عبد الرحمن') % palette.length])
    expect(color.value).toBe('#993366')

    name.value = 'مُحَمَّد'
    expect(color.value).toBe(initialsColor('محمد', palette))
  })

  it('falls back to the bucket index for an empty palette', () => {
    const { color } = useInitials('محمد', { palette: [] as readonly string[] })
    expect(color.value).toBe(initialsColor('محمد'))
  })

  it('follows a reactive palette', () => {
    const name = ref('محمد')
    const palette = ref<readonly string[] | undefined>(['#111111', '#222222'])
    const { color } = useInitials(name, () => ({ palette: palette.value }))
    expect(color.value).toBe('#222222')
    palette.value = undefined
    expect(color.value).toBe(initialsColor('محمد'))
  })
})

describe('useInitials as a Vue composable', () => {
  it('returns read-only computed refs', () => {
    const { initials, dir, color } = useInitials(ref('أحمد'))
    expect(isRef(initials)).toBe(true)
    expect(isRef(dir)).toBe(true)
    expect(isRef(color)).toBe(true)
    expect(isReadonly(initials)).toBe(true)
    expect(isReadonly(dir)).toBe(true)
    expect(isReadonly(color)).toBe(true)
  })

  it('triggers watchers when the initials change and stays quiet when they do not', async () => {
    const name = ref('محمد')
    const { initials, dir } = useInitials(name)
    const texts: string[] = []
    const directions: string[] = []
    const stopText = watch(() => initials.value.text, value => texts.push(value))
    const stopDir = watch(dir, value => directions.push(value))

    // Same letters, so the text and the direction both stay quiet.
    name.value = 'مُحَمَّد'
    await nextTick()
    expect(texts).toEqual([])
    expect(directions).toEqual([])

    name.value = 'فاطمة الزهراء'
    await nextTick()
    expect(texts).toEqual(['ف\u200Cز'])
    expect(directions).toEqual([])

    name.value = 'Jane Doe'
    await nextTick()
    expect(texts).toEqual(['ف\u200Cز', 'JD'])
    expect(directions).toEqual(['ltr'])
    stopText()
    stopDir()
  })

  it('works outside setup() and survives an effect scope', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const scope = effectScope()
    const name = ref('عبد الرحمن')
    const api = scope.run(() => useInitials(name)) as UseInitialsReturn<never>
    expect(api.initials.value.text).toBe('ع\u200Cر')
    scope.stop()
    name.value = 'Jane Doe'
    expect(api.initials.value.text).toBe('JD')
    expect(api.dir.value).toBe('ltr')
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('drives an avatar list in a mounted component', async () => {
    const Person = defineComponent({
      props: { name: { type: String, required: true } },
      setup(props) {
        const { initials, dir, color } = useInitials(() => props.name, { palette: ['#336699', '#993366'] })
        return () => h('span', { class: 'avatar', dir: dir.value, 'data-color': String(color.value) }, initials.value.text)
      },
    })
    const List = defineComponent({
      setup() {
        const people = ref(['عبد الرحمن', 'فاطمة الزهراء', 'Jane Doe'])
        return () => h('ul', people.value.map(name => h('li', { key: name }, h(Person, { name }))))
      },
    })
    const wrapper = mount(List)
    try {
      const avatars = () => wrapper.findAll('.avatar')
      expect(avatars()).toHaveLength(3)
      expect(avatars().map(node => node.text())).toEqual(['ع\u200Cر', 'ف\u200Cز', 'JD'])
      expect(avatars().map(node => node.attributes('dir'))).toEqual(['rtl', 'rtl', 'ltr'])
      for (const avatar of avatars()) {
        expect(['#336699', '#993366']).toContain(avatar.attributes('data-color'))
      }
      expect(() => wrapper.unmount()).not.toThrow()
    }
    finally {
      wrapper.unmount()
    }
  })

  it('matches getInitials and initialsColor for the same input', () => {
    for (const name of ['عبد الرحمن', 'محمد بن سلمان', 'Jane Doe', '']) {
      const { initials, dir, color } = useInitials(name)
      expect(initials.value, name).toEqual(getInitials(name))
      expect(dir.value, name).toBe(getInitials(name).dir)
      expect(color.value, name).toBe(initialsColor(name))
    }
  })
})