import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { CarouselTrack } from '../../src'
import { attachHost, removeHosts } from './hosts'

const SLIDE_WIDTH = 200
// Real clicks go through Playwright's actionability checks, which are slower
// than the default 1s budget on a loaded machine.
const CLICK_TIMEOUT = 5000
const texts = ['one', 'two', 'three', 'four']

describe('CarouselTrack in real Chromium', () => {
  afterEach(removeHosts)

  it('advances toward the inline end with arrow keys and the next button in both directions', async () => {
    const host = attachHost(document.createElement('section'))
    host.dir = 'ltr'
    const dir = ref<'ltr' | 'rtl'>('ltr')
    const index = ref(0)
    const changed: number[] = []

    const wrapper = mount(defineComponent({
      setup() {
        return () => h(CarouselTrack, {
          'index': index.value,
          'dir': dir.value,
          'slideSize': SLIDE_WIDTH,
          'gap': 0,
          'label': 'Featured',
          'tabindex': 0,
          'style': { width: `${SLIDE_WIDTH}px`, overflow: 'hidden' },
          'onUpdate:index': (value: number) => {
            changed.push(value)
            index.value = value
          },
        }, {
          default: () => texts.map(text => h('div', {
            key: text,
            style: { width: `${SLIDE_WIDTH}px`, height: '40px' },
          }, text)),
        })
      },
    }), { attachTo: host })

    const root = wrapper.get('.rtl-carousel').element as HTMLElement
    const prevButton = wrapper.get<HTMLButtonElement>('button.rtl-carousel-prev').element
    const nextButton = wrapper.get<HTMLButtonElement>('button.rtl-carousel-next').element

    const visible = (): Array<string | null> => [...root.querySelectorAll('.rtl-carousel-slide')]
      .filter((slide) => {
        const rect = slide.getBoundingClientRect()
        const bounds = root.getBoundingClientRect()
        return rect.right > bounds.left + 1 && rect.left < bounds.right - 1
      })
      .map(slide => slide.textContent)

    const press = async (keys: string): Promise<void> => {
      // A control that becomes disabled drops focus, so the region takes it back.
      root.focus()
      await userEvent.keyboard(keys)
      await nextTick()
      await nextTick()
    }

    try {
      root.focus()
      expect(getComputedStyle(root).direction).toBe('ltr')
      expect(visible()).toEqual(['one'])
      expect(nextButton.getBoundingClientRect().left).toBeGreaterThan(prevButton.getBoundingClientRect().left)

      await press('{ArrowRight}')
      expect(index.value).toBe(1)
      expect(visible()).toEqual(['two'])

      await press('{ArrowLeft}')
      expect(index.value).toBe(0)
      expect(visible()).toEqual(['one'])

      await userEvent.click(nextButton, { timeout: CLICK_TIMEOUT })
      await nextTick()
      await nextTick()
      expect(index.value).toBe(1)
      expect(visible()).toEqual(['two'])

      await press('{End}')
      expect(visible()).toEqual(['four'])
      await press('{ArrowRight}')
      expect(visible()).toEqual(['four'])
      await press('{Home}')
      expect(index.value).toBe(0)
      expect(visible()).toEqual(['one'])

      // Flip the direction at runtime: the same index stays visible and the
      // arrows swap, because the track is mirrored rather than re-ordered.
      dir.value = 'rtl'
      await nextTick()
      await nextTick()
      expect(getComputedStyle(root).direction).toBe('rtl')
      expect(visible()).toEqual(['one'])
      expect(nextButton.getBoundingClientRect().left).toBeLessThan(prevButton.getBoundingClientRect().left)

      await press('{ArrowLeft}')
      expect(index.value).toBe(1)
      expect(visible()).toEqual(['two'])

      await press('{ArrowRight}')
      expect(index.value).toBe(0)
      expect(visible()).toEqual(['one'])

      await userEvent.click(nextButton, { timeout: CLICK_TIMEOUT })
      await nextTick()
      await nextTick()
      expect(index.value).toBe(1)
      expect(visible()).toEqual(['two'])

      await userEvent.click(prevButton, { timeout: CLICK_TIMEOUT })
      await nextTick()
      await nextTick()
      expect(index.value).toBe(0)
      expect(visible()).toEqual(['one'])

      expect(changed).toEqual([1, 0, 1, 3, 0, 1, 0, 1, 0])
    }
    finally {
      wrapper.unmount()
    }
  })
})
