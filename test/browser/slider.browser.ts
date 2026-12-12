import type {} from '@vitest/browser/providers/playwright'
import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, mergeProps, nextTick, ref } from 'vue'
import { useRangeSlider } from '../../src'
import { attachHost, removeHosts } from './hosts'

function mountSlider() {
  const modelValue = ref(25)
  const dir = ref<'rtl' | 'ltr'>('rtl')
  const wrapper = mount(defineComponent({
    setup() {
      const { trackRef, trackProps, thumbs, fillStyle, thumbStyle } = useRangeSlider({
        modelValue,
        min: 0,
        max: 100,
        step: 5,
        dir,
      })

      return () => h('div', { style: 'position: fixed; top: 24px; left: 24px; user-select: none;' }, [
        h('div', mergeProps({ ...trackProps.value, ref: trackRef }, {
          class: 'track',
          style: 'position: relative; inline-size: 240px; block-size: 24px; background: #ddd;',
        }), [
          h('div', {
            class: 'fill',
            'aria-hidden': 'true',
            style: [
              { position: 'absolute', insetBlockStart: '8px', blockSize: '8px', background: 'blue', pointerEvents: 'none' },
              fillStyle.value,
            ],
          }),
          ...thumbs.value.map((thumb, index) => h('div', {
            ...thumb,
            key: index,
            'aria-label': 'Volume',
            style: [
              {
                position: 'absolute', insetBlockStart: '4px', inlineSize: '16px', blockSize: '16px',
                marginInlineStart: '-8px', background: 'black',
              },
              thumbStyle(index),
            ],
          })),
        ]),
        // Its center is one quarter of the way from the physical left, well below the track.
        h('div', { class: 'outside', style: 'position: absolute; left: 48px; top: 56px; width: 24px; height: 24px;' }),
      ])
    },
  }), { attachTo: attachHost(document.createElement('div')) })

  return {
    modelValue,
    dir,
    wrapper,
    track: wrapper.get('.track').element,
    fill: wrapper.get('.fill').element,
    thumb: wrapper.get('[role="slider"]').element as HTMLElement,
    outside: wrapper.get('.outside').element,
  }
}

function expectGeometry(track: Element, fill: Element, thumb: Element, ratio: number, dir: 'rtl' | 'ltr') {
  const trackRect = track.getBoundingClientRect()
  const fillRect = fill.getBoundingClientRect()
  const thumbRect = thumb.getBoundingClientRect()
  const start = dir === 'rtl' ? 'right' : 'left'
  const end = dir === 'rtl' ? 'left' : 'right'
  expect(trackRect.width).toBeGreaterThan(0)
  expect(fillRect.width).toBeCloseTo(trackRect.width * ratio, 0)
  expect(fillRect[start]).toBeCloseTo(trackRect[start], 0)
  expect(thumbRect.left + thumbRect.width / 2).toBeCloseTo(fillRect[end], 0)
}

describe('useRangeSlider in real Chromium', () => {
  afterEach(removeHosts)

  it('anchors the fill at the physical right and reverses geometry and ArrowLeft behavior on an LTR flip', async () => {
    const { modelValue, dir, wrapper, track, fill, thumb } = mountSlider()
    try {
      await nextTick()
      expect(getComputedStyle(track).direction).toBe('rtl')
      expect(thumb.getAttribute('aria-valuenow')).toBe('25')
      expectGeometry(track, fill, thumb, 0.25, 'rtl')

      thumb.focus()
      expect(document.activeElement).toBe(thumb)
      await userEvent.keyboard('{ArrowLeft}')
      await nextTick()

      expect(modelValue.value).toBe(30)
      expect(thumb.getAttribute('aria-valuenow')).toBe('30')
      expectGeometry(track, fill, thumb, 0.30, 'rtl')

      dir.value = 'ltr'
      await nextTick()
      expect(getComputedStyle(track).direction).toBe('ltr')
      expect(document.activeElement).toBe(thumb)
      expectGeometry(track, fill, thumb, 0.30, 'ltr')

      await userEvent.keyboard('{ArrowLeft}')
      await nextTick()
      expect(modelValue.value).toBe(25)
      expect(thumb.getAttribute('aria-valuenow')).toBe('25')
      expectGeometry(track, fill, thumb, 0.25, 'ltr')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('continues a mouse drag off the track and stops updating after release', async () => {
    const { modelValue, wrapper, track, fill, thumb, outside } = mountSlider()
    const listener = new AbortController()
    try {
      await nextTick()
      const trackBottom = track.getBoundingClientRect().bottom
      expect(outside.getBoundingClientRect().top).toBeGreaterThan(trackBottom)
      let release: { value: number, trusted: boolean, y: number } | undefined
      document.addEventListener('pointerup', (event) => {
        release = { value: modelValue.value, trusted: event.isTrusted, y: event.clientY }
      }, { capture: true, once: true, signal: listener.signal })

      // Vitest delegates to Playwright, so pointer capture and release are native.
      await userEvent.dragAndDrop(thumb, outside, { timeout: 5_000 })
      await nextTick()

      expect(release).toMatchObject({ value: 75, trusted: true })
      expect(release?.y).toBeGreaterThan(trackBottom)
      expect(modelValue.value).toBe(75)
      expect(document.activeElement).toBe(thumb)
      expect(thumb.getAttribute('aria-valuenow')).toBe('75')
      expectGeometry(track, fill, thumb, 0.75, 'rtl')

      await userEvent.hover(track)
      expect(modelValue.value).toBe(75)
    }
    finally {
      listener.abort()
      wrapper.unmount()
    }
  })
})
