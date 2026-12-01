/**
 * useSlug: a slug that follows a title until it is edited by hand.
 *
 * Covers following a ref, a getter and a plain string, reactive options,
 * setManual() stopping the follow, reset() resuming it, isManual, manual
 * values going through slugify, and use inside and outside a component.
 */
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, effectScope, h, isReadonly, isRef, nextTick, reactive, ref, watch } from 'vue'
import { slugify, useSlug } from '../src'
import type { SlugOptions, UseSlugReturn } from '../src'

describe('useSlug following the source', () => {
  it('follows a ref', () => {
    const title = ref('مَرْحَبًا بِالْعَالَم')
    const { slug, isManual } = useSlug(title)
    expect(slug.value).toBe('مرحبا-بالعالم')
    expect(isManual.value).toBe(false)

    title.value = 'إصدار Vue 3.5 الجديد'
    expect(slug.value).toBe('اصدار-vue-3-5-الجديد')

    title.value = ''
    expect(slug.value).toBe('')
  })

  it('follows a getter and a computed ref', () => {
    const post = reactive({ title: 'أخبار ٢٠٢٤' })
    const fromGetter = useSlug(() => post.title)
    const fromComputed = useSlug(computed(() => post.title))
    expect(fromGetter.slug.value).toBe('اخبار-2024')
    expect(fromComputed.slug.value).toBe('اخبار-2024')

    post.title = 'أخبار ٢٠٢٥'
    expect(fromGetter.slug.value).toBe('اخبار-2025')
    expect(fromComputed.slug.value).toBe('اخبار-2025')
  })

  it('accepts a plain string', () => {
    expect(useSlug('القاهرة الجديدة').slug.value).toBe('القاهرة-الجديدة')
  })

  it('returns the fallback for a source that is null, undefined or not a string', () => {
    const title = ref<string | null | undefined>(null)
    const { slug } = useSlug(title, { fallback: 'untitled' })
    expect(slug.value).toBe('untitled')
    title.value = undefined
    expect(slug.value).toBe('untitled')
    title.value = 42 as unknown as string
    expect(slug.value).toBe('untitled')
    title.value = 'مرحبا'
    expect(slug.value).toBe('مرحبا')
  })

  it('passes the options to slugify', () => {
    const title = ref('القاهرة الجديدة ٢٠٢٤')
    expect(useSlug(title, { mode: 'ascii' }).slug.value).toBe('alqahra-aljdyda-2024')
    expect(useSlug(title, { separator: '_', digits: 'native' }).slug.value).toBe('القاهرة_الجديدة_٢٠٢٤')
    expect(useSlug(title, { maxLength: 8 }).slug.value).toBe('القاهرة')
  })

  it('follows reactive options from a ref and from a getter', () => {
    const title = ref('القاهرة الجديدة')
    const options = ref<SlugOptions | undefined>(undefined)
    const mode = ref<'unicode' | 'ascii'>('unicode')
    const fromRef = useSlug(title, options)
    const fromGetter = useSlug(title, () => ({ mode: mode.value }))
    expect(fromRef.slug.value).toBe('القاهرة-الجديدة')
    expect(fromGetter.slug.value).toBe('القاهرة-الجديدة')

    options.value = { mode: 'ascii', separator: '_' }
    mode.value = 'ascii'
    expect(fromRef.slug.value).toBe('alqahra_aljdyda')
    expect(fromGetter.slug.value).toBe('alqahra-aljdyda')
  })

  it('returns read-only computed refs', () => {
    const { slug, isManual } = useSlug(ref('مرحبا'))
    expect(isRef(slug)).toBe(true)
    expect(isRef(isManual)).toBe(true)
    expect(isReadonly(slug)).toBe(true)
    expect(isReadonly(isManual)).toBe(true)
  })

  it('triggers watchers when the slug changes and stays quiet when it does not', async () => {
    const title = ref('مرحبا')
    const { slug } = useSlug(title)
    const seen: string[] = []
    const stop = watch(slug, value => seen.push(value))

    title.value = 'مَرْحَبًا'
    await nextTick()
    expect(seen).toEqual([])

    title.value = 'مرحبا بالعالم'
    await nextTick()
    expect(seen).toEqual(['مرحبا-بالعالم'])
    stop()
  })
})

describe('useSlug manual value', () => {
  it('stops following the source after setManual()', () => {
    const title = ref('مرحبا بالعالم')
    const { slug, setManual, isManual } = useSlug(title)
    expect(slug.value).toBe('مرحبا-بالعالم')

    setManual('اهلا-بكم')
    expect(isManual.value).toBe(true)
    expect(slug.value).toBe('اهلا-بكم')

    title.value = 'عنوان جديد تمامًا'
    expect(slug.value).toBe('اهلا-بكم')
    title.value = ''
    expect(slug.value).toBe('اهلا-بكم')
  })

  it('does not read the source while a manual value is set', () => {
    const title = ref('مرحبا')
    const source = vi.fn(() => title.value)
    const { slug, setManual, reset } = useSlug(source)
    expect(slug.value).toBe('مرحبا')
    expect(source).toHaveBeenCalledTimes(1)

    setManual('يدوي')
    expect(slug.value).toBe('يدوي')
    title.value = 'عنوان آخر'
    expect(slug.value).toBe('يدوي')
    expect(source).toHaveBeenCalledTimes(1)

    reset()
    expect(slug.value).toBe('عنوان-اخر')
    expect(source).toHaveBeenCalledTimes(2)
  })

  it('runs the manual value through slugify with the same options', () => {
    const { slug, setManual } = useSlug(ref('مرحبا'), { mode: 'ascii', separator: '_' })
    setManual('  Vue 3.5: ما الجديد؟  ')
    expect(slug.value).toBe('vue_3_5_ma_aljdyd')
    expect(slug.value).toBe(slugify('  Vue 3.5: ما الجديد؟  ', { mode: 'ascii', separator: '_' }))

    setManual('مُحَمَّدٌ ٢٠٢٤')
    expect(slug.value).toBe('mhmd_2024')
  })

  it('keeps following the options while manual', () => {
    const options = ref<SlugOptions>({})
    const { slug, setManual } = useSlug(ref('مرحبا'), options)
    setManual('القاهرة الجديدة')
    expect(slug.value).toBe('القاهرة-الجديدة')
    options.value = { mode: 'ascii' }
    expect(slug.value).toBe('alqahra-aljdyda')
  })

  it('replaces one manual value with the next', () => {
    const { slug, setManual, isManual } = useSlug(ref('مرحبا'))
    setManual('اول')
    setManual('ثاني')
    expect(slug.value).toBe('ثاني')
    expect(isManual.value).toBe(true)
  })

  it('stays manual with an empty value and returns the fallback', () => {
    const title = ref('مرحبا')
    const { slug, setManual, isManual } = useSlug(title, { fallback: 'untitled' })
    setManual('')
    expect(isManual.value).toBe(true)
    expect(slug.value).toBe('untitled')
    title.value = 'عنوان آخر'
    expect(slug.value).toBe('untitled')

    setManual('؟؟؟')
    expect(slug.value).toBe('untitled')
  })

  it.each([undefined, null, 42, {}, ['a']])('treats a manual value that is not a string as empty: %j', (value) => {
    const title = ref('مرحبا')
    const { slug, setManual, isManual } = useSlug(title, { fallback: 'untitled' })
    expect(() => setManual(value as unknown as string)).not.toThrow()
    expect(isManual.value).toBe(true)
    expect(slug.value).toBe('untitled')
    title.value = 'عنوان آخر'
    expect(slug.value).toBe('untitled')
  })
})

describe('useSlug reset', () => {
  it('resumes following the source', () => {
    const title = ref('مرحبا بالعالم')
    const { slug, setManual, reset, isManual } = useSlug(title)
    setManual('يدوي')
    title.value = 'عنوان جديد'
    expect(slug.value).toBe('يدوي')

    reset()
    expect(isManual.value).toBe(false)
    expect(slug.value).toBe('عنوان-جديد')

    title.value = 'عنوان أحدث'
    expect(slug.value).toBe('عنوان-احدث')
  })

  it('does nothing while already following', () => {
    const title = ref('مرحبا')
    const { slug, reset, isManual } = useSlug(title)
    reset()
    reset()
    expect(isManual.value).toBe(false)
    expect(slug.value).toBe('مرحبا')
  })

  it('can switch between manual and following more than once', () => {
    const title = ref('الأول')
    const { slug, setManual, reset, isManual } = useSlug(title)
    const states: [string, boolean][] = []
    const record = (): number => states.push([slug.value, isManual.value])

    record()
    setManual('يدوي')
    record()
    reset()
    record()
    title.value = 'الثاني'
    record()
    setManual('يدوي مرة أخرى')
    record()
    reset()
    record()

    expect(states).toEqual([
      ['الاول', false],
      ['يدوي', true],
      ['الاول', false],
      ['الثاني', false],
      ['يدوي-مرة-اخري', true],
      ['الثاني', false],
    ])
  })

  it('keeps two instances on the same source independent', () => {
    const title = ref('مرحبا')
    const first = useSlug(title)
    const second = useSlug(title)
    first.setManual('يدوي')
    expect(first.isManual.value).toBe(true)
    expect(second.isManual.value).toBe(false)
    expect(second.slug.value).toBe('مرحبا')
  })
})

describe('useSlug in and out of components', () => {
  it('works outside setup() and an effect scope without a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const title = ref('مرحبا بالعالم')
    const { slug, setManual, reset } = useSlug(title)
    setManual('يدوي')
    reset()
    expect(slug.value).toBe('مرحبا-بالعالم')
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('works inside an effect scope and survives its disposal', () => {
    const scope = effectScope()
    const title = ref('مرحبا')
    const api = scope.run(() => useSlug(title)) as UseSlugReturn
    expect(api.slug.value).toBe('مرحبا')
    scope.stop()
    expect(() => api.setManual('يدوي')).not.toThrow()
  })

  it('drives a title field and a slug field in a mounted component', async () => {
    const Editor = defineComponent({
      setup() {
        const title = ref('مرحبا بالعالم')
        const { slug, setManual, reset, isManual } = useSlug(title, { fallback: 'untitled' })
        return () => h('form', [
          h('input', {
            class: 'title',
            value: title.value,
            onInput: (event: Event) => { title.value = (event.target as HTMLInputElement).value },
          }),
          h('input', {
            class: 'slug',
            value: slug.value,
            onChange: (event: Event) => setManual((event.target as HTMLInputElement).value),
          }),
          h('button', { type: 'button', class: 'reset', disabled: !isManual.value, onClick: reset }, 'اتبع العنوان'),
          h('output', slug.value),
        ])
      },
    })
    const wrapper = mount(Editor)
    const output = (): string => wrapper.get('output').text()
    const button = (): HTMLButtonElement => wrapper.get('.reset').element as HTMLButtonElement
    expect(output()).toBe('مرحبا-بالعالم')
    expect(button().disabled).toBe(true)

    await wrapper.get('.title').setValue('تعلّم Vue في ٣٠ يومًا')
    expect(output()).toBe('تعلم-vue-في-30-يوما')

    const slugField = wrapper.get('.slug')
    ;(slugField.element as HTMLInputElement).value = 'دليل Vue'
    await slugField.trigger('change')
    expect(output()).toBe('دليل-vue')
    expect((slugField.element as HTMLInputElement).value).toBe('دليل-vue')
    expect(button().disabled).toBe(false)

    await wrapper.get('.title').setValue('عنوان آخر')
    expect(output()).toBe('دليل-vue')

    await wrapper.get('.reset').trigger('click')
    expect(output()).toBe('عنوان-اخر')
    expect(button().disabled).toBe(true)
    wrapper.unmount()
  })
})
