/**
 * useArabicName: parsed, formatted and sortKey computed refs that follow a
 * full-name field and its options.
 */
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, effectScope, h, isReadonly, isRef, nextTick, ref, watch } from 'vue'
import { formatArabicName, nameSortKey, parseArabicName, useArabicName } from '../src'
import type { UseArabicNameOptions, UseArabicNameReturn } from '../src'

describe('useArabicName following the name', () => {
  it('follows a ref', () => {
    const full = ref('محمد بن سلمان آل سعود')
    const { parsed, formatted, sortKey } = useArabicName(full)
    expect(parsed.value.given).toBe('محمد')
    expect(parsed.value.family).toBe('آل سعود')
    expect(formatted.value).toBe('محمد بن سلمان آل سعود')
    expect(sortKey.value).toBe('0سعود محمد سلمان')

    full.value = 'John Smith'
    expect(parsed.value.family).toBe('Smith')
    expect(formatted.value).toBe('John Smith')
    expect(sortKey.value).toBe('1smith john')

    full.value = ''
    expect(parsed.value.confidence).toBe(0)
    expect(formatted.value).toBe('')
    expect(sortKey.value).toBe('')
  })

  it('follows a getter, a computed ref, a plain string and a nullish name', () => {
    const first = ref('عبد الرحمن')
    expect(useArabicName(() => `${first.value} العتيبي`).parsed.value.given).toBe('عبد الرحمن')
    expect(useArabicName(computed(() => first.value)).formatted.value).toBe('عبد الرحمن')
    expect(useArabicName('Omar Al Khatib').parsed.value.family).toBe('Al Khatib')
    const nullable = ref<string | null | undefined>(null)
    const { parsed } = useArabicName(nullable)
    expect(parsed.value.parts).toEqual([])
    nullable.value = 'سارة'
    expect(parsed.value.given).toBe('سارة')
  })

  it('passes style, order, short, initials and locale through, reactively', () => {
    const full = ref('يوسف بن علي')
    const options = ref<UseArabicNameOptions | undefined>(undefined)
    const { parsed, formatted, sortKey } = useArabicName(full, options)
    expect(parsed.value.family).toBe('')
    expect(sortKey.value).toBe('0يوسف علي')

    options.value = { style: 'maghreb', order: 'family-given' }
    expect(parsed.value.family).toBe('بن علي')
    expect(formatted.value).toBe('بن علي، يوسف')

    full.value = 'أبو فهد محمد بن سلمان آل سعود'
    options.value = { short: true }
    expect(formatted.value).toBe('محمد آل سعود')
    options.value = { initials: true }
    expect(formatted.value).toBe('م. س. آل سعود')
    options.value = { order: 'full', locale: 'en' }
    expect(formatted.value).toBe('أبو فهد محمد بن سلمان آل سعود')
    expect(sortKey.value.startsWith('1')).toBe(true)

    const short = ref(false)
    const fromGetter = useArabicName(full, () => ({ short: short.value }))
    expect(fromGetter.formatted.value).toBe('محمد بن سلمان آل سعود')
    short.value = true
    expect(fromGetter.formatted.value).toBe('محمد آل سعود')
  })

  it('matches the pure functions for the same input', () => {
    for (const full of ['عبد الله بن ناصر العتيبي', 'Mohamed Ben Ali', 'محمد Ali الحربي', '']) {
      const options: UseArabicNameOptions = { style: 'levant', order: 'family-given', initials: true, locale: 'en' }
      const { parsed, formatted, sortKey } = useArabicName(full, options)
      const expected = parseArabicName(full, options)
      expect(parsed.value, full).toEqual(expected)
      expect(formatted.value, full).toBe(formatArabicName(expected, options))
      expect(sortKey.value, full).toBe(nameSortKey(expected, options))
    }
  })
})

describe('useArabicName as a Vue composable', () => {
  it('returns read-only computed refs', () => {
    const api = useArabicName(ref('محمد'))
    for (const value of [api.parsed, api.formatted, api.sortKey]) {
      expect(isRef(value)).toBe(true)
      expect(isReadonly(value)).toBe(true)
    }
  })

  it('stays quiet when an edit does not change the formatted name', async () => {
    const full = ref('محمد العلي')
    const { formatted } = useArabicName(full, { short: true })
    const seen: string[] = []
    const stop = watch(formatted, value => seen.push(value))
    full.value = 'محمد  أحمد العلي'
    await nextTick()
    expect(seen).toEqual([])
    full.value = 'محمد الخطيب'
    await nextTick()
    expect(seen).toEqual(['محمد الخطيب'])
    stop()
  })

  it('works outside setup() and after its effect scope stops', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const scope = effectScope()
    const full = ref('محمد')
    const api = scope.run(() => useArabicName(full)) as UseArabicNameReturn
    expect(api.parsed.value.given).toBe('محمد')
    scope.stop()
    full.value = 'Sara Haddad'
    expect(api.formatted.value).toBe('Sara Haddad')
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('drives a sorted list in a mounted component', async () => {
    const List = defineComponent({
      props: { names: { type: Array as () => string[], required: true } },
      setup(props) {
        const rows = computed(() => props.names
          .map(full => useArabicName(full, { order: 'family-given' }))
          .sort((a, b) => (a.sortKey.value < b.sortKey.value ? -1 : 1)))
        return () => h('ul', rows.value.map(row => h('li', row.formatted.value)))
      },
    })
    const wrapper = mount(List, { props: { names: ['سارة الزهراني', 'أحمد الحربي', 'خالد بدر'] } })
    try {
      expect(wrapper.findAll('li').map(node => node.text())).toEqual(['بدر، خالد', 'الحربي، أحمد', 'الزهراني، سارة'])
      await wrapper.setProps({ names: ['John Smith', 'عمر آل سعود'] })
      expect(wrapper.findAll('li').map(node => node.text())).toEqual(['آل سعود، عمر', 'Smith, John'])
    }
    finally {
      wrapper.unmount()
    }
  })
})
