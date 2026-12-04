// @vitest-environment node
/**
 * The initials helpers must run during SSR: the avatar of a server-rendered
 * list is computed before any browser exists. These tests run with no
 * `window` and no `document`, so anything that reached for the DOM at import
 * time or while computing would fail here.
 */
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports the initials module on the server with no DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const module = await import('../src/initials')
  expect(Object.keys(module).sort()).toEqual([
    'INITIALS_COLOR_BUCKETS',
    'INITIALS_SKIP_WORDS',
    'getInitials',
    'initialsColor',
  ])

  expect(module.getInitials('عبد الرحمن')).toEqual({ text: 'ع\u200Cر', letters: ['ع', 'ر'], dir: 'rtl' })
  expect(module.getInitials('محمد بن سلمان').letters).toEqual(['م', 'س'])
  expect(module.getInitials('Jane Doe')).toEqual({ text: 'JD', letters: ['J', 'D'], dir: 'ltr' })
  expect(module.getInitials('')).toEqual({ text: '', letters: [], dir: 'ltr' })
  expect(module.initialsColor('مُحَمَّد')).toBe(module.initialsColor('محمد'))
  const palette = ['#a', '#b', '#c', '#d']
  expect(module.initialsColor('محمد', palette)).toBe(palette[module.initialsColor('محمد') % palette.length])
})

it('computes useInitials on the server with no window or document', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { useInitials } = await import('../src')

  const { initials, dir, color } = useInitials(ref('فاطمة الزهراء'), { palette: ['#111111', '#222222'] })
  expect(initials.value).toEqual({ text: 'ف\u200Cز', letters: ['ف', 'ز'], dir: 'rtl' })
  expect(dir.value).toBe('rtl')
  expect(['#111111', '#222222']).toContain(color.value)
})

it('renders initials, their direction and their colour into server HTML', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { getInitials, initialsColor, useInitials } = await import('../src')

  const app = createSSRApp(
    defineComponent({
      setup() {
        const name = ref('محمد بن سلمان')
        const { initials, dir, color } = useInitials(name)
        return () => h('span', {
          'class': 'avatar',
          'dir': dir.value,
          'data-color': String(color.value),
        }, initials.value.text)
      },
    }),
  )

  const html = await renderToString(app)
  expect(html).toBe(`<span class="avatar" dir="rtl" data-color="${initialsColor('محمد بن سلمان')}">م\u200Cس</span>`)
  // The same pure call gives the same bytes outside the component.
  expect(getInitials('محمد بن سلمان').text).toBe('م\u200Cس')
})