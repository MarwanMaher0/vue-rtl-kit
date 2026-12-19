// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  createRtl,
  marqueeAria,
  marqueeDirection,
  marqueeDuration,
  marqueeKeyframes,
  marqueeLoop,
  marqueeStyle,
  MarqueeTrack,
  useMarquee,
} from '../src'

it('runs all marquee helpers and useMarquee on the server with no DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  expect(marqueeDirection('end', 'rtl')).toBe('left')
  expect(marqueeDirection('end', 'ltr')).toBe('right')
  expect(marqueeLoop({ contentWidth: 200, containerWidth: 400 })).toEqual({
    copies: 3,
    distance: 224,
    shift: 100 / 3,
  })
  expect(marqueeDuration({ distance: 600, speed: 60 })).toBe(10)
  expect(marqueeKeyframes('ssr-ticker', { direction: 'left', distance: 224 })).toContain('translate3d(-224px, 0, 0)')
  expect(marqueeStyle({ direction: 'left', duration: 10, reducedMotion: true })).toEqual({ animation: 'none' })
  expect(marqueeAria({ label: 'Headlines' }).copy(1)).toEqual({ 'aria-hidden': true, inert: '' })

  let copiesOnServer = 0
  let pausedOnServer = false
  let animationOnServer: string | undefined

  const app = createSSRApp(defineComponent({
    setup() {
      const marquee = useMarquee({ dir: () => 'rtl', speed: 80 })
      marquee.measure({ offsetWidth: 200 }, { offsetWidth: 500 })
      copiesOnServer = marquee.copies.value
      pausedOnServer = marquee.paused.value
      animationOnServer = marquee.style.value.animation
      return () => h('div', { style: marquee.style.value }, 'SSR')
    },
  }))

  const html = await renderToString(app)
  expect(copiesOnServer).toBe(1)
  expect(pausedOnServer).toBe(true)
  expect(animationOnServer).toBe('none')
  expect(html).toContain('animation:none')
})

it('renders MarqueeTrack on the server in the direction of the installed store', async () => {
  const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
  const app = createSSRApp(defineComponent({
    render: () => h(MarqueeTrack, { label: 'آخر الأخبار', speed: 60 }, {
      default: () => [h('span', 'خبر عاجل')],
    }),
  }))
  app.use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toContain('role="marquee"')
    expect(html).toContain('aria-live="off"')
    expect(html).toContain('aria-label="آخر الأخبار"')
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('data-direction="left"')
    expect(html).toContain('animation:none')
    expect(html).toContain('خبر عاجل')
    expect(html.match(/rtl-marquee-copy/g)).toHaveLength(1)
  }
  finally {
    rtl.dispose()
  }
})
