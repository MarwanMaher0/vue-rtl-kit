/**
 * useFuzzyMatch: reactive fuzzy ranking of a list against a query.
 *
 * Covers following refs, getters and plain values for items, query and
 * options, read-only results, laziness, and use inside and outside a
 * component.
 */
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { computed, defineComponent, effectScope, h, isReadonly, isRef, nextTick, reactive, ref } from 'vue'
import type { FuzzyMatchOptions, FuzzyMatchResult } from '../src'
import { fuzzyMatch, useFuzzyMatch } from '../src'

interface Person {
  name: string
}

const PEOPLE: Person[] = [
  { name: 'محمد علي' },
  { name: 'محمود سالم' },
  { name: 'خالد العتيبي' },
]

const getText = (person: Person): string => person.name

describe('useFuzzyMatch', () => {
  it('ranks a plain array against a plain query', () => {
    const results = useFuzzyMatch(PEOPLE, 'محمد', { getText })
    expect(isRef(results)).toBe(true)
    expect(results.value.map(result => result.item)).toEqual([PEOPLE[0], PEOPLE[1]])
    expect(results.value).toEqual(fuzzyMatch('محمد', PEOPLE, { getText }))
  })

  it('follows a query ref', () => {
    const query = ref('محمد')
    const results = useFuzzyMatch(PEOPLE, query, { getText })
    expect(results.value[0]!.item).toBe(PEOPLE[0])

    query.value = 'خالد'
    expect(results.value.map(result => result.item)).toEqual([PEOPLE[2]])

    query.value = ''
    expect(results.value).toEqual([])
  })

  it('follows an items ref and an items getter', () => {
    const items = ref<Person[]>(PEOPLE)
    const fromRef = useFuzzyMatch(items, 'خالد', { getText })
    expect(fromRef.value.map(result => result.item)).toEqual([PEOPLE[2]])

    items.value = [{ name: 'خالد العتيبي' }, { name: 'محمد علي' }]
    expect(fromRef.value.map(result => result.index)).toEqual([0])

    const state = reactive({ people: PEOPLE })
    const fromGetter = useFuzzyMatch(() => state.people, () => 'محمد', () => ({ getText, limit: 1 }))
    expect(fromGetter.value).toHaveLength(1)
    state.people = [...PEOPLE].reverse()
    expect(fromGetter.value[0]!.item.name).toBe('محمد علي')
    expect(fromGetter.value[0]!.index).toBe(2)
  })

  it('follows reactive options', () => {
    const options = ref<FuzzyMatchOptions<Person>>({ getText, threshold: 0.9 })
    const results = useFuzzyMatch(PEOPLE, 'محمد', options)
    expect(results.value.map(result => result.item)).toEqual([PEOPLE[0]])

    options.value = { getText, threshold: 0.6 }
    expect(results.value).toHaveLength(2)

    options.value = { getText, limit: 1 }
    expect(results.value).toHaveLength(1)
  })

  it('accepts a computed query and an undefined options value', () => {
    const state = reactive({ q: 'محمد' })
    const query = computed(() => state.q)
    const results = useFuzzyMatch(PEOPLE, query, undefined)
    expect(results.value.length).toBeGreaterThan(0)
    state.q = 'خالد'
    expect(results.value[0]!.item).toBe(PEOPLE[2])
  })

  it('handles null and non-array items without throwing', () => {
    const items = ref<Person[] | null | undefined>(null)
    const results = useFuzzyMatch(items, 'محمد', { getText })
    expect(results.value).toEqual([])
    items.value = PEOPLE
    expect(results.value).toHaveLength(2)
    items.value = undefined
    expect(results.value).toEqual([])
    expect(useFuzzyMatch(42 as unknown as Person[], 'محمد').value).toEqual([])
  })

  it('returns a read-only computed ref that only recomputes when a dependency changes', () => {
    const query = ref('محمد')
    const results = useFuzzyMatch(PEOPLE, query, { getText })
    expect(isReadonly(results)).toBe(true)

    const first = results.value
    expect(results.value).toBe(first)
    query.value = 'خالد'
    expect(results.value).not.toBe(first)
  })

  it('works inside a component and inside an effect scope', async () => {
    const query = ref('محمد')
    const component = defineComponent({
      setup() {
        const results = useFuzzyMatch(PEOPLE, query, { getText })
        return () => h('ul', results.value.map((result: FuzzyMatchResult<Person>) => h('li', `${result.item.name}:${result.index}`)))
      },
    })
    const wrapper = mount(component)
    expect(wrapper.findAll('li').map(li => li.text())).toEqual(['محمد علي:0', 'محمود سالم:1'])

    query.value = 'خالد'
    await nextTick()
    expect(wrapper.findAll('li').map(li => li.text())).toEqual(['خالد العتيبي:2'])
    wrapper.unmount()

    const scope = effectScope()
    const scoped = scope.run(() => useFuzzyMatch(PEOPLE, 'خالد', { getText }))!
    expect(scoped.value[0]!.item).toBe(PEOPLE[2])
    scope.stop()
  })

  it('exposes highlight ranges in the offsets of the original text', () => {
    const results = useFuzzyMatch(['مرحبا مُحَمَّدٌ!'], 'محمد')
    const [match] = results.value
    expect(match!.ranges).toEqual([{ start: 6, end: 15 }])
    expect('مرحبا مُحَمَّدٌ!'.slice(match!.ranges[0]!.start, match!.ranges[0]!.end)).toBe('مُحَمَّدٌ')
  })
})
