// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  CarouselTrack,
  carouselAria,
  carouselKeyboard,
  carouselNext,
  createRtl,
  slidePosition,
  useCarousel,
} from '../src'

it('imports the carousel helpers and renders useCarousel on the server with no DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  expect(carouselNext({ index: 0, count: 5, perView: 2, loop: true })).toEqual({ index: 1, pageCount: 3 })
  expect(carouselKeyboard('ArrowLeft', { index: 0, count: 5, dir: 'rtl' })).toBe(1)
  expect(slidePosition(1, { dir: 'rtl', slideSize: 120, gap: 8 })).toBe(-128)
  expect(carouselAria({ index: 0, count: 2, label: 'Featured' }).slide(0)).toEqual({
    role: 'group',
    'aria-roledescription': 'slide',
  })

  const interval = vi.spyOn(globalThis, 'setInterval')
  let playing: boolean | undefined
  const app = createSSRApp(defineComponent({
    setup() {
      const index = ref(0)
      const carousel = useCarousel({
        index,
        count: () => 3,
        loop: true,
        autoplay: { interval: 1000 },
        slideSize: () => 100,
      })
      playing = carousel.isPlaying.value
      carousel.next()
      return () => h('div', { ...carousel.rootProps, 'data-index': carousel.index.value }, [
        h('span', String(carousel.offset.value)),
      ])
    },
  }))
  const html = await renderToString(app)

  expect(playing).toBe(false)
  expect(interval).not.toHaveBeenCalled()
  expect(html).toContain('role="group"')
  expect(html).toContain('aria-roledescription="carousel"')
  expect(html).toContain('data-index="1"')
  expect(html).toContain('100')
  interval.mockRestore()
})

it('renders CarouselTrack from the root export without a window or document', async () => {
  const app = createSSRApp({
    render: () => h(CarouselTrack, { index: 1, perView: 2, slideSize: 100, gap: 10, 'aria-label': 'Featured' }, {
      default: () => [h('div', 'one'), h('div', 'two'), h('div', 'three')],
    }),
  })
  const html = await renderToString(app)

  expect(html).toContain('aria-roledescription="carousel"')
  expect(html).toContain('aria-label="Featured"')
  expect(html).toContain('data-count="3"')
  expect(html).toContain('data-index="1"')
  expect(html).toContain('translateX(-110px)')
  expect(html.match(/aria-roledescription="slide"/g)).toHaveLength(3)
  expect(html).toContain('aria-label="Previous slide"')
  expect(html).toContain('aria-label="Next slide"')
  expect(html).toContain('one')
  expect(html).toContain('three')
})

it('renders CarouselTrack in the direction of the installed store', async () => {
  const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
  const app = createSSRApp(defineComponent({
    render: () => h(CarouselTrack, { index: 1, slideSize: 100 }, {
      default: () => [h('div', 'one'), h('div', 'two')],
    }),
  }))
  app.use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('translateX(100px)')
  }
  finally {
    rtl.dispose()
  }
})
