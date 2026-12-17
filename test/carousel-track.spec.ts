import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { CarouselTrack } from '../src'

const slides = (...texts: string[]) => texts.map(text => h('div', { key: text }, text))

describe('CarouselTrack', () => {
  it('wraps every slide, describes the region and translates the track from slidePosition', async () => {
    const wrapper = mount(CarouselTrack, {
      props: { index: 1, perView: 2, slideSize: 100, gap: 10, 'aria-label': 'Featured' },
      slots: { default: () => slides('one', 'two', 'three', 'four') },
    })
    try {
      const root = wrapper.element as HTMLElement
      expect(root.className).toBe('rtl-carousel')
      expect(root.getAttribute('role')).toBe('group')
      expect(root.getAttribute('aria-roledescription')).toBe('carousel')
      expect(root.getAttribute('aria-label')).toBe('Featured')
      expect(root.getAttribute('dir')).toBe('ltr')
      expect(root.getAttribute('data-index')).toBe('1')
      expect(root.getAttribute('data-count')).toBe('4')

      const track = wrapper.get('.rtl-carousel-track').element as HTMLElement
      expect(track.style.transform).toBe('translateX(-110px)')

      const rendered = wrapper.findAll('.rtl-carousel-slide')
      expect(rendered).toHaveLength(4)
      expect(rendered.map(slide => slide.text())).toEqual(['one', 'two', 'three', 'four'])
      expect(rendered.map(slide => slide.attributes('aria-roledescription'))).toEqual(['slide', 'slide', 'slide', 'slide'])
      expect(rendered.map(slide => slide.attributes('role'))).toEqual(['group', 'group', 'group', 'group'])
      expect(rendered.map(slide => slide.attributes('aria-hidden'))).toEqual(['true', undefined, undefined, 'true'])
      expect(rendered.every(slide => slide.attributes('aria-label') === undefined)).toBe(true)

      await wrapper.setProps({ dir: 'rtl' })
      expect(root.getAttribute('dir')).toBe('rtl')
      expect((wrapper.get('.rtl-carousel-track').element as HTMLElement).style.transform).toBe('translateX(110px)')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('applies the gap prop as a real CSS column gap and leaves it unset otherwise', () => {
    const withGap = mount(CarouselTrack, {
      props: { slideSize: 100, gap: 16 },
      slots: { default: () => slides('a', 'b', 'c') },
    })
    const withoutGap = mount(CarouselTrack, {
      props: { slideSize: 100 },
      slots: { default: () => slides('a', 'b', 'c') },
    })
    try {
      expect((withGap.get('.rtl-carousel-track').element as HTMLElement).style.columnGap).toBe('16px')
      expect((withoutGap.get('.rtl-carousel-track').element as HTMLElement).style.columnGap).toBe('')
    }
    finally {
      withGap.unmount()
      withoutGap.unmount()
    }
  })

  it('clips the track in an overflow-hidden viewport so callers need no wrapper', () => {
    const wrapper = mount(CarouselTrack, {
      props: { slideSize: 100 },
      slots: { default: () => slides('a', 'b', 'c') },
    })
    try {
      const viewport = wrapper.get('.rtl-carousel-viewport').element as HTMLElement
      expect(viewport.style.overflow).toBe('hidden')
      expect(viewport.parentElement).toBe(wrapper.element)
      expect(viewport.firstElementChild).toBe(wrapper.get('.rtl-carousel-track').element)
      expect(wrapper.findAll('.rtl-carousel-slide')).toHaveLength(3)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders direction-correct controls that emit update:index and stop at the ends', async () => {
    const wrapper = mount(CarouselTrack, {
      props: { index: 0, slideSize: 50 },
      slots: { default: () => slides('a', 'b', 'c') },
    })
    try {
      const prev = wrapper.get<HTMLButtonElement>('button.rtl-carousel-prev')
      const next = wrapper.get<HTMLButtonElement>('button.rtl-carousel-next')
      expect(prev.attributes('aria-label')).toBe('Previous slide')
      expect(next.attributes('aria-label')).toBe('Next slide')
      expect(prev.element.disabled).toBe(true)
      expect(next.element.disabled).toBe(false)
      // "next" points toward the inline end, which is to the right in LTR.
      expect(prev.get('svg path').attributes('transform')).toBeUndefined()
      expect(next.get('svg path').attributes('transform')).toBe('translate(16 0) scale(-1 1)')

      await next.trigger('click')
      expect(wrapper.emitted('update:index')).toEqual([[1]])

      await wrapper.setProps({ index: 1 })
      await prev.trigger('click')
      expect(wrapper.emitted('update:index')).toEqual([[1], [0]])
      await next.trigger('click')
      expect(wrapper.emitted('update:index')).toEqual([[1], [0], [2]])

      await wrapper.setProps({ index: 2 })
      expect(next.element.disabled).toBe(true)
      expect(prev.element.disabled).toBe(false)
      await next.trigger('click')
      expect(wrapper.emitted('update:index')).toEqual([[1], [0], [2]])

      await wrapper.setProps({ dir: 'rtl' })
      // In RTL the arrows swap, the buttons keep their logical order.
      expect(prev.get('svg path').attributes('transform')).toBe('translate(16 0) scale(-1 1)')
      expect(next.get('svg path').attributes('transform')).toBeUndefined()
      expect(wrapper.findAll('button').map(button => button.attributes('class')))
        .toEqual(['rtl-carousel-prev', 'rtl-carousel-next'])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('wraps around with loop and keeps its own index when none is bound', async () => {
    const wrapper = mount(CarouselTrack, {
      props: { loop: true, slideSize: 50 },
      slots: { default: () => slides('a', 'b', 'c') },
    })
    try {
      const root = wrapper.element as HTMLElement
      expect(root.getAttribute('data-index')).toBe('0')
      await wrapper.get('button.rtl-carousel-next').trigger('click')
      expect(root.getAttribute('data-index')).toBe('1')
      await wrapper.get('button.rtl-carousel-next').trigger('click')
      expect(root.getAttribute('data-index')).toBe('2')
      await wrapper.get('button.rtl-carousel-next').trigger('click')
      expect(root.getAttribute('data-index')).toBe('0')
      await wrapper.get('button.rtl-carousel-prev').trigger('click')
      expect(root.getAttribute('data-index')).toBe('2')
      expect(wrapper.emitted('update:index')).toEqual([[1], [2], [0], [2]])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('answers arrow keys on the region, mirrored in RTL', async () => {
    const wrapper = mount(CarouselTrack, {
      props: { dir: 'rtl', slideSize: 50 },
      slots: { default: () => slides('a', 'b', 'c') },
    })
    try {
      const root = wrapper.element as HTMLElement
      const press = async (key: string): Promise<void> => {
        await wrapper.trigger('keydown', { key })
        await nextTick()
      }

      await press('ArrowRight')
      expect(root.getAttribute('data-index')).toBe('0')
      await press('ArrowLeft')
      expect(root.getAttribute('data-index')).toBe('1')
      await press('ArrowRight')
      expect(root.getAttribute('data-index')).toBe('0')
      await press('End')
      expect(root.getAttribute('data-index')).toBe('2')
      await press('Home')
      expect(root.getAttribute('data-index')).toBe('0')
      await press('ArrowUp')
      expect(wrapper.emitted('update:index')).toEqual([[1], [0], [2], [0]])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('pulls the index back into range when the slide count shrinks', async () => {
    const items = ref(['a', 'b', 'c', 'd'])
    const wrapper = mount(CarouselTrack, {
      props: { index: 3, slideSize: 50 },
      slots: { default: () => items.value.map(text => h('div', { key: text }, text)) },
    })
    try {
      expect(wrapper.element.getAttribute('data-count')).toBe('4')
      items.value = ['a', 'b']
      await nextTick()
      expect(wrapper.emitted('update:index')).toEqual([[1]])
      expect(wrapper.element.getAttribute('data-index')).toBe('1')
      expect(wrapper.findAll('.rtl-carousel-slide')).toHaveLength(2)
      expect((wrapper.get('.rtl-carousel-track').element as HTMLElement).style.transform).toBe('translateX(-50px)')

      items.value = []
      await nextTick()
      expect(wrapper.element.getAttribute('data-count')).toBe('0')
      expect(wrapper.element.getAttribute('data-index')).toBe('0')
      expect(wrapper.findAll('.rtl-carousel-slide')).toHaveLength(0)
      expect((wrapper.get('.rtl-carousel-track').element as HTMLElement).style.transform).toBe('translateX(0px)')
      expect(wrapper.get<HTMLButtonElement>('button.rtl-carousel-prev').element.disabled).toBe(true)
      expect(wrapper.get<HTMLButtonElement>('button.rtl-carousel-next').element.disabled).toBe(true)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('passes control slot props and never renders slide markup as HTML', async () => {
    const prevSlot = vi.fn(() => h('span', 'Back'))
    const nextSlot = vi.fn(() => h('span', 'Forward'))
    const wrapper = mount(CarouselTrack, {
      props: { index: 0, dir: 'rtl', prevLabel: 'السابق', nextLabel: 'التالي' },
      slots: {
        default: () => [h('div', '<img src="x" onerror="alert(1)">'), h('div', 'second')],
        prev: prevSlot,
        next: nextSlot,
      },
    })
    try {
      expect(prevSlot).toHaveBeenCalledWith({ disabled: true, dir: 'rtl', label: 'السابق' })
      expect(nextSlot).toHaveBeenCalledWith({ disabled: false, dir: 'rtl', label: 'التالي' })
      expect(wrapper.get('button.rtl-carousel-prev').attributes('aria-label')).toBe('السابق')
      expect(wrapper.get('button.rtl-carousel-next').attributes('aria-label')).toBe('التالي')
      expect(wrapper.find('img').exists()).toBe(false)
      expect(wrapper.get('.rtl-carousel-slide').text()).toBe('<img src="x" onerror="alert(1)">')
      expect(wrapper.find('svg').exists()).toBe(false)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders an empty region when the slot has no slides', () => {
    const wrapper = mount(CarouselTrack, { slots: { default: () => [] } })
    try {
      expect(wrapper.element.getAttribute('data-count')).toBe('0')
      expect(wrapper.findAll('.rtl-carousel-slide')).toHaveLength(0)
      expect(wrapper.findAll('button')).toHaveLength(2)
      expect(wrapper.emitted('update:index')).toBeUndefined()
    }
    finally {
      wrapper.unmount()
    }
  })
})
