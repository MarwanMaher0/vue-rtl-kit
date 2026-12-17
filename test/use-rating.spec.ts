import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { useRating } from '../src'
import type { Direction, UseRatingReturn } from '../src'

describe('useRating', () => {
  it('previews on the whole track, commits only changes and stops handling events on unmount', () => {
    const value = ref(2)
    const readonly = ref(false)
    const dir = ref<Direction>('rtl')
    const onChange = vi.fn()
    let rating!: UseRatingReturn
    const wrapper = mount(defineComponent({
      setup() {
        rating = useRating({ value, step: 0.5, readonly, dir, onChange })
        return () => h('div', { ...rating.rootProps.value }, [h('span', rating.starProps(0))])
      },
    }))
    const track = wrapper.element
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 0, 100, 20))
    const icon = wrapper.get('span').element
    const point = (type: string) => icon.dispatchEvent(new MouseEvent(type, { clientX: 105, bubbles: true }))
    const press = (key: string, options: KeyboardEventInit = {}) =>
      track.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true, ...options }))

    point('pointermove')
    expect(rating.hover.value).toBe(0.5)
    expect(rating.preview.value).toBe(0.5)
    expect(rating.starProps(0)).toEqual({
      'aria-hidden': 'true', 'data-fill': 0.5, style: { clipPath: 'inset(0 0 0 50%)' },
    })
    expect(rating.rootProps.value['aria-valuenow']).toBe(2)
    expect(value.value).toBe(2)
    track.dispatchEvent(new Event('pointerleave'))
    expect(rating.hover.value).toBeNull()
    expect(rating.preview.value).toBe(2)

    point('click')
    point('click')
    expect(value.value).toBe(0.5)
    expect(press('ArrowLeft')).toBe(false)
    expect(value.value).toBe(1)
    expect(press('ArrowLeft', { ctrlKey: true })).toBe(true)
    expect(press('Enter')).toBe(true)
    point('pointermove')
    dir.value = 'ltr'
    expect(rating.hover.value).toBeNull()
    point('pointermove')
    expect(rating.preview.value).toBe(5)
    press('ArrowLeft')
    expect(rating.preview.value).toBe(0.5)
    point('pointermove')
    readonly.value = true
    expect(rating.hover.value).toBeNull()
    expect(rating.rootProps.value.role).toBe('img')
    point('pointermove')
    point('click')
    expect(press('End')).toBe(true)
    expect(rating.preview.value).toBe(0.5)

    readonly.value = false
    point('pointermove')
    wrapper.unmount()
    point('pointermove')
    point('click')
    expect(press('Home')).toBe(true)
    expect(rating.hover.value).toBeNull()
    expect(value.value).toBe(0.5)
    expect(onChange.mock.calls).toEqual([[0.5], [1], [0.5]])
  })

  it('reads getters and clamps a large external value without mutating the model on setup', () => {
    const value = ref(10)
    const max = ref(1)
    const dir = ref<Direction>('rtl')
    const { preview, rootProps } = useRating({ value, max, dir: () => dir.value })
    expect(preview.value).toBe(1)
    expect(value.value).toBe(10)
    expect(rootProps.value['aria-valuenow']).toBe(1)
    max.value = 4
    dir.value = 'ltr'
    expect(preview.value).toBe(4)
    rootProps.value.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    expect(value.value).toBe(3)
  })
})
