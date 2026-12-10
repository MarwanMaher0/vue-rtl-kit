// @vitest-environment node
/**
 * The swipe module must import and run with no `window` and no `document`:
 * a Nuxt or plain SSR app renders the markup first and only attaches gesture
 * listeners after hydration.
 */
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { classifySwipe, edgeSwipe, useSwipe } from '../src/swipe'

describe('swipe on the server', () => {
  it('has no DOM', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
  })

  it('classifies gestures without a DOM', () => {
    expect(classifySwipe([{ x: 200, y: 40, t: 0 }, { x: 100, y: 44, t: 100 }], { dir: 'rtl' }))
      .toEqual({ axis: 'x', physical: 'left', logical: 'prev', distance: 100, velocity: 1 })
    expect(classifySwipe([{ x: 200, y: 40, t: 0 }, { x: 100, y: 44, t: 100 }], { dir: 'ltr' }))
      .toMatchObject({ logical: 'next' })
    expect(edgeSwipe([{ x: 8, y: 40, t: 0 }, { x: 160, y: 44, t: 150 }], { dir: 'ltr', edge: 'start', width: 400 }))
      .toMatchObject({ edge: 'start', physical: 'right', logical: 'start' })
  })

  it('refuses to guess an edge swipe width on the server', () => {
    // Without `width` the viewport locates the inline-end edge, and there is
    // no viewport here: the samples are never used to guess one, so an edge
    // swipe that would need a width is rejected instead of invented.
    const pull = [{ x: 392, y: 40, t: 0 }, { x: 240, y: 44, t: 150 }]
    expect(edgeSwipe(pull, { dir: 'ltr', edge: 'end' })).toBeNull()
    expect(edgeSwipe(pull, { dir: 'rtl', edge: 'start' })).toBeNull()
    expect(edgeSwipe([{ x: 8, y: 40, t: 0 }, { x: 160, y: 44, t: 150 }], { dir: 'ltr', edge: 'start' })).toBeNull()

    // An explicit width still works, because nothing has to be measured.
    expect(edgeSwipe(pull, { dir: 'ltr', edge: 'end', width: 400 })).toMatchObject({ edge: 'end', physical: 'left' })
  })

  it('returns idle refs and never reads the target', () => {
    const target = vi.fn(() => {
      throw new Error('unexpected target read')
    })

    const swipe = useSwipe(target as unknown as () => HTMLElement | null)

    expect(target).not.toHaveBeenCalled()
    expect(swipe.swiping.value).toBe(false)
    expect(swipe.direction.value).toBeNull()
    expect(swipe.logical.value).toBeNull()
    expect(swipe.deltaX.value).toBe(0)
    expect(swipe.deltaY.value).toBe(0)
    expect(swipe.lastSwipe.value).toBeNull()
  })

  it('renders a component that uses the composable', async () => {
    const app = createSSRApp(defineComponent({
      setup() {
        const track = ref<HTMLElement | null>(null)
        const { swiping, logical } = useSwipe(track, { dir: 'rtl' })
        return () => h('div', { ref: track, 'data-swiping': String(swiping.value) }, logical.value ?? 'none')
      },
    }))

    expect(await renderToString(app)).toBe('<div data-swiping="false">none</div>')
  })
})
