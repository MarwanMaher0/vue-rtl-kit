// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, effectScope, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

afterEach(() => {
  vi.useRealTimers()
})

it('imports the occasion helpers and the composable with no DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const occasions = await import('../src/occasions')
  const { useOccasions } = await import('../src/composables/useOccasions')
  const entry = await import('../src')
  expect(entry.occasionsInYear).toBe(occasions.occasionsInYear)
  expect(entry.occasionOn).toBe(occasions.occasionOn)
  expect(entry.nextOccasion).toBe(occasions.nextOccasion)
  expect(entry.ramadanInfo).toBe(occasions.ramadanInfo)
  expect(entry.ISLAMIC_OCCASIONS).toBe(occasions.ISLAMIC_OCCASIONS)
  expect(entry.useOccasions).toBe(useOccasions)

  const { fromHijri } = await import('../src/hijri')
  const eid = fromHijri(1446, 10, 1)
  expect(occasions.occasionsInYear(eid.getFullYear(), { ids: ['eid-al-fitr'] })[0]!.start)
    .toEqual(new Date(eid.getFullYear(), eid.getMonth(), eid.getDate(), 12))
  expect(occasions.occasionOn(eid).map(item => item.id)).toEqual(['eid-al-fitr'])
  expect(occasions.ramadanInfo(eid)?.isEidWindow).toBe(true)
})

it('renders on the server and never starts the midnight timer', async () => {
  vi.useFakeTimers()
  const { useOccasions } = await import('../src/composables/useOccasions')
  const { fromHijri } = await import('../src/hijri')
  const requestDate = fromHijri(1446, 9, 27)

  const app = createSSRApp(defineComponent({
    setup() {
      const { today, next, ramadan } = useOccasions(() => requestDate)
      return () => h('p', {
        'dir': 'rtl',
        'lang': 'ar',
        'data-day': String(ramadan.value?.day),
        'data-next': next.value?.occasion.id,
      }, today.value.map(item => item.names.ar).join('، '))
    },
  }))
  const html = await renderToString(app)
  expect(html).toBe('<p dir="rtl" lang="ar" data-day="27" data-next="laylat-al-qadr">رمضان، ليلة القدر</p>')
  expect(vi.getTimerCount()).toBe(0)

  // A clock-driven call in a plain effect scope starts nothing on the server either.
  const scope = effectScope()
  const result = scope.run(() => useOccasions())!
  expect(Array.isArray(result.today.value)).toBe(true)
  expect(vi.getTimerCount()).toBe(0)
  scope.stop()
  expect(vi.getTimerCount()).toBe(0)
})
