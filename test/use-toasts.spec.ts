import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import type { Direction, ToastPosition, UseToastsOptions, UseToastsReturn } from '../src'
import { createRtl, RtlProvider, useToasts } from '../src'

const PHYSICAL = ['top', 'right', 'bottom', 'left', 'inset', 'marginLeft', 'marginRight']

interface Harness {
  wrapper: VueWrapper
  toasts: UseToastsReturn
}

/** Render a region with one element per toast, the way custom markup would. */
function harness(options: UseToastsOptions = {}, plugins: ReturnType<typeof createRtl>[] = []): Harness {
  let toasts!: UseToastsReturn
  const wrapper = mount(defineComponent({
    setup() {
      toasts = useToasts(options)
      return () => h('div', { id: 'region', ...toasts.regionProps.value }, toasts.toasts.value.map(toast =>
        h('div', { key: toast.id, id: toast.id, ...toasts.itemProps(toast.id) }, [
          toast.text,
          h('button', { type: 'button', class: 'action' }, 'Undo'),
        ]),
      ))
    },
  }), { attachTo: document.body, global: { plugins } })
  return { wrapper, toasts }
}

function texts(toasts: UseToastsReturn): string[] {
  return toasts.toasts.value.map(toast => toast.text)
}

function setHidden(hidden: boolean): void {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  document.dispatchEvent(new Event('visibilitychange'))
}

async function swipe(wrapper: VueWrapper, id: string, from: number, to: number): Promise<void> {
  const el = wrapper.get(`#${id}`)
  await el.trigger('pointerdown', { pointerId: 1, button: 0, clientX: from })
  await el.trigger('pointermove', { pointerId: 1, clientX: (from + to) / 2 })
  await el.trigger('pointerup', { pointerId: 1, clientX: to })
}

describe('useToasts', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, 'hidden')
    document.body.innerHTML = ''
  })

  it('pushes, merges, dismisses and clears', async () => {
    const { wrapper, toasts } = harness()
    try {
      expect(toasts.toasts.value).toEqual([])
      const saved = toasts.push('Saved')
      const failed = toasts.push({ text: 'Failed', kind: 'error' })
      expect(saved).toBe('toast-1')
      expect(toasts.push('Saved')).toBe(saved)
      expect(toasts.toasts.value.map(toast => [toast.id, toast.kind, toast.count])).toEqual([
        ['toast-1', 'info', 2],
        ['toast-2', 'error', 1],
      ])
      await nextTick()
      expect(wrapper.findAll('[data-toast-id]').map(item => item.attributes('data-toast-id'))).toEqual([saved, failed])

      toasts.dismiss(saved)
      toasts.dismiss('missing')
      expect(texts(toasts)).toEqual(['Failed'])
      toasts.push('One')
      toasts.clear()
      expect(toasts.toasts.value).toEqual([])
      expect(vi.getTimerCount()).toBe(0)
      // Ids keep counting after a clear, so a stale id never dismisses a newer toast.
      expect(toasts.push('Two')).toBe('toast-4')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('evicts past the limit and follows a reactive limit', async () => {
    const limit = ref<number | undefined>(2)
    const { wrapper, toasts } = harness({ limit, dedupe: false })
    try {
      toasts.push({ text: 'pinned', sticky: true })
      toasts.push('a')
      toasts.push('b')
      expect(texts(toasts)).toEqual(['pinned', 'b'])
      toasts.push('b')
      expect(texts(toasts)).toEqual(['pinned', 'b'])
      expect(toasts.toasts.value[1]!.id).toBe('toast-4')

      limit.value = 4
      await nextTick()
      toasts.push('c')
      toasts.push('d')
      expect(texts(toasts)).toEqual(['pinned', 'b', 'c', 'd'])
      limit.value = 1
      await nextTick()
      expect(texts(toasts)).toEqual(['pinned'])
      limit.value = undefined
      await nextTick()
      for (const text of ['e', 'f', 'g']) toasts.push(text)
      expect(texts(toasts)).toEqual(['pinned', 'f', 'g'])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('keeps one timer for the next expiry and re-arms it after each tick', () => {
    const setTimer = vi.spyOn(globalThis, 'setTimeout')
    const { wrapper, toasts } = harness()
    try {
      expect(vi.getTimerCount()).toBe(0)
      toasts.push({ text: 'slow', duration: 3000 })
      toasts.push({ text: 'fast', duration: 1000 })
      toasts.push({ text: 'mid', duration: 2000 })
      expect(vi.getTimerCount()).toBe(1)
      // The first push armed 3000 ms, the second moved it to 1000 ms, the third changed nothing.
      expect(setTimer.mock.calls.map(call => call[1])).toEqual([3000, 1000])

      vi.advanceTimersByTime(999)
      expect(texts(toasts)).toEqual(['slow', 'fast', 'mid'])
      vi.advanceTimersByTime(1)
      expect(texts(toasts)).toEqual(['slow', 'mid'])
      expect(vi.getTimerCount()).toBe(1)
      vi.advanceTimersByTime(1000)
      expect(texts(toasts)).toEqual(['slow'])
      vi.advanceTimersByTime(1000)
      expect(texts(toasts)).toEqual([])
      expect(vi.getTimerCount()).toBe(0)
      expect(setTimer.mock.calls.map(call => call[1])).toEqual([3000, 1000, 1000, 1000])

      toasts.push({ text: 'sticky', sticky: true })
      expect(vi.getTimerCount()).toBe(0)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('expires toasts that share a deadline in one tick and survives a very long duration', () => {
    const { wrapper, toasts } = harness({ limit: 5 })
    try {
      toasts.push({ text: 'a', duration: 500 })
      toasts.push({ text: 'b', duration: 500 })
      toasts.push({ text: 'year', duration: 365 * 24 * 60 * 60 * 1000 })
      vi.advanceTimersByTime(500)
      expect(texts(toasts)).toEqual(['year'])
      expect(vi.getTimerCount()).toBe(1)
      // The delay is capped at what a timer can hold; the early wake-up finds nothing and re-arms.
      vi.advanceTimersByTime(2 ** 31)
      expect(texts(toasts)).toEqual(['year'])
      expect(vi.getTimerCount()).toBe(1)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('clears the timer and the visibility listener on unmount', () => {
    const remove = vi.spyOn(document, 'removeEventListener')
    const { wrapper, toasts } = harness()
    toasts.push('a')
    expect(vi.getTimerCount()).toBe(1)
    wrapper.unmount()
    expect(vi.getTimerCount()).toBe(0)
    expect(remove.mock.calls.filter(call => call[0] === 'visibilitychange')).toHaveLength(1)

    // Late calls still update the state but never arm a timer again.
    toasts.push('b')
    expect(texts(toasts)).toEqual(['a', 'b'])
    expect(vi.getTimerCount()).toBe(0)
    setHidden(true)
    expect(toasts.toasts.value.every(toast => !toast.paused)).toBe(true)
  })

  it('stops with its effect scope outside a component', () => {
    const scope = effectScope()
    const toasts = scope.run(() => useToasts())!
    toasts.push({ text: 'a', duration: 100 })
    expect(vi.getTimerCount()).toBe(1)
    expect(toasts.regionProps.value).toMatchObject({ dir: 'ltr', 'aria-label': 'Notifications' })
    scope.stop()
    expect(vi.getTimerCount()).toBe(0)

    const loose = useToasts({ dir: 'rtl' })
    loose.push({ text: 'b', duration: 100 })
    vi.advanceTimersByTime(100)
    expect(loose.toasts.value).toEqual([])
    // An end position in RTL sits on the left, so it enters from the left.
    expect(loose.placement.value.enter).toEqual({ x: -1, y: 0 })
  })

  it('pauses while the tab is hidden and keeps the remaining time', () => {
    const { wrapper, toasts } = harness()
    try {
      toasts.push({ text: 'a', duration: 1000 })
      vi.advanceTimersByTime(400)
      setHidden(true)
      expect(vi.getTimerCount()).toBe(0)
      expect(toasts.toasts.value[0]).toMatchObject({ paused: true, remaining: 600 })

      // A toast pushed in the background waits with its full time.
      toasts.push({ text: 'b', duration: 300 })
      expect(toasts.toasts.value[1]).toMatchObject({ paused: true, remaining: 300 })
      vi.advanceTimersByTime(60_000)
      expect(texts(toasts)).toEqual(['a', 'b'])

      setHidden(false)
      expect(vi.getTimerCount()).toBe(1)
      vi.advanceTimersByTime(299)
      expect(texts(toasts)).toEqual(['a', 'b'])
      vi.advanceTimersByTime(1)
      expect(texts(toasts)).toEqual(['a'])
      vi.advanceTimersByTime(299)
      expect(texts(toasts)).toEqual(['a'])
      vi.advanceTimersByTime(1)
      expect(texts(toasts)).toEqual([])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('starts paused when it is created in a hidden tab', () => {
    setHidden(true)
    const { wrapper, toasts } = harness()
    try {
      toasts.push({ text: 'a', duration: 100 })
      expect(vi.getTimerCount()).toBe(0)
      setHidden(false)
      vi.advanceTimersByTime(100)
      expect(toasts.toasts.value).toEqual([])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('pauses and resumes every toast, including ones pushed while paused', () => {
    const { wrapper, toasts } = harness()
    try {
      toasts.push({ text: 'a', duration: 1000 })
      vi.advanceTimersByTime(250)
      toasts.pauseAll()
      toasts.pauseAll()
      toasts.push({ text: 'b', duration: 500 })
      expect(vi.getTimerCount()).toBe(0)
      vi.advanceTimersByTime(10_000)
      expect(toasts.toasts.value.map(toast => [toast.paused, toast.remaining])).toEqual([[true, 750], [true, 500]])

      toasts.resumeAll()
      toasts.resumeAll()
      vi.advanceTimersByTime(500)
      expect(texts(toasts)).toEqual(['a'])
      vi.advanceTimersByTime(250)
      expect(texts(toasts)).toEqual([])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('pauses one toast on hover and on focus, and resumes when both have ended', async () => {
    const { wrapper, toasts } = harness()
    try {
      const a = toasts.push({ text: 'a', duration: 1000 })
      toasts.push({ text: 'b', duration: 1000 })
      await nextTick()
      const item = wrapper.get(`#${a}`)
      expect(item.attributes('tabindex')).toBe('0')

      vi.advanceTimersByTime(300)
      await item.trigger('pointerenter')
      expect(toasts.toasts.value.map(toast => toast.paused)).toEqual([true, false])
      await item.trigger('focusin')
      await item.trigger('pointerleave')
      expect(toasts.toasts.value[0]).toMatchObject({ paused: true, remaining: 700 })

      vi.advanceTimersByTime(700)
      await nextTick()
      expect(texts(toasts)).toEqual(['a'])

      // Focus moving to a control inside the toast keeps it paused.
      await item.trigger('focusout', { relatedTarget: item.get('.action').element })
      expect(toasts.toasts.value[0]!.paused).toBe(true)
      await item.trigger('focusout', { relatedTarget: document.body })
      expect(toasts.toasts.value[0]).toMatchObject({ paused: false, remaining: 700 })
      vi.advanceTimersByTime(699)
      expect(texts(toasts)).toEqual(['a'])
      vi.advanceTimersByTime(1)
      expect(texts(toasts)).toEqual([])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('keeps a hovered toast paused through resumeAll and forgets holds of removed toasts', async () => {
    const { wrapper, toasts } = harness()
    try {
      const a = toasts.push({ text: 'a', duration: 1000 })
      await nextTick()
      await wrapper.get(`#${a}`).trigger('pointerenter')
      toasts.pauseAll()
      toasts.resumeAll()
      expect(toasts.toasts.value[0]!.paused).toBe(true)

      toasts.dismiss(a)
      // The same id comes back through an explicit id and must not inherit the hover.
      toasts.push({ id: a, text: 'again', duration: 200 })
      expect(toasts.toasts.value[0]!.paused).toBe(false)
      vi.advanceTimersByTime(200)
      expect(toasts.toasts.value).toEqual([])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('dismisses on Escape and claims the key', async () => {
    const { wrapper, toasts } = harness()
    try {
      const a = toasts.push('a')
      const b = toasts.push('b')
      const c = toasts.push('c')
      await nextTick()
      const el = (id: string): HTMLElement => wrapper.get<HTMLElement>(`#${id}`).element

      el(b).focus()
      const other = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      el(b).dispatchEvent(other)
      expect(other.defaultPrevented).toBe(false)
      expect(texts(toasts)).toEqual(['a', 'b', 'c'])

      const handled = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      handled.preventDefault()
      el(b).dispatchEvent(handled)
      expect(texts(toasts)).toEqual(['a', 'b', 'c'])

      const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      el(b).dispatchEvent(escape)
      expect(escape.defaultPrevented).toBe(true)
      expect(texts(toasts)).toEqual(['a', 'c'])
      await nextTick()

      // Escape from a control inside the toast dismisses it too.
      wrapper.get(`#${c} .action`).element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      expect(texts(toasts)).toEqual(['a'])
      await nextTick()
      el(a).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      expect(toasts.toasts.value).toEqual([])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('exposes logical region props and announces by kind', async () => {
    const position = ref<ToastPosition | undefined>(undefined)
    const label = ref<string | undefined>(undefined)
    const { wrapper, toasts } = harness({ position, label })
    try {
      expect(toasts.regionProps.value).toEqual({
        role: 'region',
        'aria-label': 'Notifications',
        dir: 'ltr',
        style: {
          position: 'fixed',
          insetBlock: '0 auto',
          insetInline: 'auto 0',
          display: 'grid',
          justifyItems: 'end',
          pointerEvents: 'none',
        },
      })

      const cases = [
        ['bottom-start', 'auto 0', '0 auto', 'start'],
        ['top-center', '0 auto', '0', 'center'],
        ['bottom-end', 'auto 0', 'auto 0', 'end'],
      ] as const
      for (const [value, insetBlock, insetInline, justifyItems] of cases) {
        position.value = value
        expect(toasts.regionProps.value.style).toMatchObject({ insetBlock, insetInline, justifyItems })
        for (const key of PHYSICAL) expect(toasts.regionProps.value.style).not.toHaveProperty(key)
      }
      label.value = 'Order updates'
      await nextTick()
      expect(wrapper.get('#region').attributes()).toMatchObject({ role: 'region', 'aria-label': 'Order updates', dir: 'ltr' })
      expect(wrapper.get('#region').attributes('style')).toContain('position: fixed')

      const info = toasts.push({ text: 'info' })
      const error = toasts.push({ text: 'error', kind: 'error' })
      await nextTick()
      expect(wrapper.get(`#${info}`).attributes()).toMatchObject({ role: 'status', 'aria-live': 'polite', 'data-kind': 'info' })
      expect(wrapper.get(`#${error}`).attributes()).toMatchObject({ role: 'alert', 'aria-live': 'assertive', 'data-kind': 'error' })
      expect(toasts.itemProps(info).style).toEqual({ pointerEvents: 'auto', touchAction: 'pan-y', transform: undefined, transition: undefined })
      expect(toasts.itemProps('missing')).toMatchObject({ role: 'status', 'data-toast-id': 'missing', 'data-kind': undefined })
    }
    finally {
      wrapper.unmount()
    }
  })

  it('takes the direction and the label language from the direction context', async () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar', syncDocument: false })
    const { wrapper, toasts } = harness({ position: 'bottom-end' }, [rtl])
    try {
      expect(toasts.regionProps.value).toMatchObject({ dir: 'rtl', 'aria-label': 'الإشعارات' })
      expect(toasts.placement.value).toMatchObject({ inline: 'end', enter: { x: -1, y: 0 } })
      // The insets stay logical; only the side a toast enters from moves.
      expect(toasts.regionProps.value.style).toMatchObject({ insetBlock: 'auto 0', insetInline: 'auto 0' })

      rtl.setLocale('en')
      await nextTick()
      expect(toasts.regionProps.value).toMatchObject({ dir: 'ltr', 'aria-label': 'Notifications' })
      expect(toasts.placement.value.enter.x).toBe(1)
      expect(toasts.regionProps.value.style).toMatchObject({ insetBlock: 'auto 0', insetInline: 'auto 0' })
      expect(wrapper.get('#region').attributes('dir')).toBe('ltr')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('prefers the nearest RtlProvider and an explicit dir over both', () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'en', syncDocument: false })
    const seen: Record<string, Direction> = {}
    const Probe = defineComponent({
      props: { name: { type: String, required: true }, dir: { type: String, default: undefined } },
      setup(props) {
        const toasts = useToasts({ dir: () => props.dir as Direction | undefined })
        return () => {
          seen[props.name] = toasts.regionProps.value.dir
          return h('i')
        }
      },
    })
    const wrapper = mount(defineComponent({
      render: () => [
        h(Probe, { name: 'app' }),
        h(RtlProvider, { dir: 'rtl' }, () => [h(Probe, { name: 'scope' }), h(Probe, { name: 'explicit', dir: 'ltr' })]),
      ],
    }), { global: { plugins: [rtl] } })
    try {
      expect(seen).toEqual({ app: 'ltr', scope: 'rtl', explicit: 'ltr' })
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('dismisses with a pointer swipe toward the edge and follows a direction change', async () => {
    const dir = ref<Direction>('ltr')
    const { wrapper, toasts } = harness({ dir, position: 'bottom-end', limit: 5 })
    try {
      const a = toasts.push({ text: 'a', sticky: true })
      const b = toasts.push({ text: 'b', sticky: true })
      const c = toasts.push({ text: 'c', sticky: true })
      await nextTick()

      // LTR: the end edge is on the right.
      await swipe(wrapper, a, 100, 20)
      expect(texts(toasts)).toEqual(['a', 'b', 'c'])
      await swipe(wrapper, a, 100, 159)
      expect(texts(toasts)).toEqual(['a', 'b', 'c'])
      await swipe(wrapper, a, 100, 160)
      expect(texts(toasts)).toEqual(['b', 'c'])

      // RTL: the same position now leaves to the left.
      dir.value = 'rtl'
      await nextTick()
      expect(wrapper.get('#region').attributes('dir')).toBe('rtl')
      await swipe(wrapper, b, 100, 180)
      expect(texts(toasts)).toEqual(['b', 'c'])
      await swipe(wrapper, b, 100, 40)
      expect(texts(toasts)).toEqual(['c'])
      expect(c).toBe('toast-3')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('draws the toast under the pointer only toward its edge and pauses it while dragged', async () => {
    const position = ref<ToastPosition>('top-end')
    const { wrapper, toasts } = harness({ dir: 'rtl', position, threshold: 100 })
    try {
      const id = toasts.push({ text: 'a', duration: 1000 })
      await nextTick()
      const item = wrapper.get<HTMLElement>(`#${id}`)
      await item.trigger('pointerdown', { pointerId: 7, button: 0, clientX: 200 })
      expect(toasts.toasts.value[0]!.paused).toBe(true)
      expect(item.element.style.transform).toBe('translateX(0px)')
      expect(item.element.style.transition).toBe('none')

      await item.trigger('pointermove', { pointerId: 7, clientX: 150 })
      expect(item.element.style.transform).toBe('translateX(-50px)')
      // Away from the edge the toast stays put, and another pointer is ignored.
      await item.trigger('pointermove', { pointerId: 7, clientX: 260 })
      expect(item.element.style.transform).toBe('translateX(0px)')
      await item.trigger('pointermove', { pointerId: 8, clientX: 0 })
      await item.trigger('pointerup', { pointerId: 8, clientX: 0 })
      expect(item.element.style.transform).toBe('translateX(0px)')

      // Short of the 100 px threshold: back in place, running again.
      await item.trigger('pointerup', { pointerId: 7, clientX: 101 })
      expect(item.element.style.transform).toBe('')
      // The inline `transition: none` goes with the drag, so a CSS transition animates the way back.
      expect(item.element.style.transition).toBe('')
      expect(toasts.toasts.value[0]).toMatchObject({ paused: false, remaining: 1000 })

      // A centered toast follows the pointer both ways.
      position.value = 'top-center'
      await nextTick()
      await item.trigger('pointerdown', { pointerId: 7, button: 0, clientX: 200 })
      await item.trigger('pointermove', { pointerId: 7, clientX: 230 })
      expect(item.element.style.transform).toBe('translateX(30px)')
      await item.trigger('pointercancel', { pointerId: 8 })
      expect(item.element.style.transform).toBe('translateX(30px)')
      await item.trigger('pointercancel', { pointerId: 7 })
      expect(item.element.style.transform).toBe('')
      expect(toasts.toasts.value[0]!.paused).toBe(false)
      await item.trigger('pointerup', { pointerId: 7, clientX: 900 })
      expect(texts(toasts)).toEqual(['a'])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('ignores secondary buttons and presses that start on a control', async () => {
    const { wrapper, toasts } = harness({ position: 'top-end' })
    try {
      const id = toasts.push({ text: 'a', sticky: true })
      await nextTick()
      const item = wrapper.get(`#${id}`)
      await item.trigger('pointerdown', { pointerId: 1, button: 2, clientX: 0 })
      await item.trigger('pointerup', { pointerId: 1, clientX: 500 })
      await item.get('.action').trigger('pointerdown', { pointerId: 1, button: 0, clientX: 0 })
      expect(wrapper.get<HTMLElement>(`#${id}`).element.style.transform).toBe('')
      await item.get('.action').trigger('pointerup', { pointerId: 1, clientX: 500 })
      expect(texts(toasts)).toEqual(['a'])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('judges a drag by the direction at release when the direction flips under it', async () => {
    const dir = ref<Direction>('ltr')
    const { wrapper, toasts } = harness({ dir, position: 'top-end', limit: 5 })
    try {
      const a = toasts.push({ text: 'a', duration: 1000 })
      const b = toasts.push({ text: 'b', duration: 1000 })
      await nextTick()
      const item = wrapper.get<HTMLElement>(`#${a}`)
      await item.trigger('pointerdown', { pointerId: 1, button: 0, clientX: 100 })
      await item.trigger('pointermove', { pointerId: 1, clientX: 150 })
      expect(item.element.style.transform).toBe('translateX(50px)')

      // The edge moved to the left: the toast no longer follows a pull to the right.
      dir.value = 'rtl'
      await nextTick()
      expect(item.element.style.transform).toBe('translateX(0px)')
      expect(toasts.toasts.value[0]!.paused).toBe(true)
      // The release that belonged to the old direction dismisses nothing.
      await item.trigger('pointerup', { pointerId: 1, clientX: 400 })
      expect(texts(toasts)).toEqual(['a', 'b'])
      expect(toasts.toasts.value[0]!.paused).toBe(false)
      expect(item.element.style.transform).toBe('')

      // A drag that starts before the flip and ends toward the new edge does dismiss.
      const other = wrapper.get<HTMLElement>(`#${b}`)
      dir.value = 'ltr'
      await nextTick()
      await other.trigger('pointerdown', { pointerId: 2, button: 0, clientX: 300 })
      dir.value = 'rtl'
      await nextTick()
      await other.trigger('pointermove', { pointerId: 2, clientX: 200 })
      expect(other.element.style.transform).toBe('translateX(-100px)')
      await other.trigger('pointerup', { pointerId: 2, clientX: 200 })
      expect(texts(toasts)).toEqual(['a'])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('captures the pointer for the drag and survives an engine that cannot', async () => {
    const { wrapper, toasts } = harness({ position: 'top-end' })
    try {
      const id = toasts.push({ text: 'a', sticky: true })
      await nextTick()
      const item = wrapper.get<HTMLElement>(`#${id}`)
      const capture = vi.fn()
      Object.assign(item.element, { setPointerCapture: capture })
      await swipe(wrapper, id, 100, 130)
      expect(capture).toHaveBeenCalledWith(1)
      expect(texts(toasts)).toEqual(['a'])

      capture.mockImplementation(() => {
        throw new DOMException('No active pointer', 'NotFoundError')
      })
      await swipe(wrapper, id, 100, 200)
      expect(capture).toHaveBeenCalledTimes(2)
      expect(toasts.toasts.value).toEqual([])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('ends a drag when its toast is removed under the pointer', async () => {
    const { wrapper, toasts } = harness({ position: 'top-end' })
    try {
      const a = toasts.push({ text: 'a', duration: 1000 })
      const b = toasts.push({ text: 'b', sticky: true })
      await nextTick()
      await wrapper.get(`#${a}`).trigger('pointerdown', { pointerId: 1, button: 0, clientX: 0 })
      toasts.dismiss(a)
      await nextTick()
      // The pointer that was dragging the removed toast is free for the next one.
      await swipe(wrapper, b, 0, 200)
      expect(toasts.toasts.value).toEqual([])
    }
    finally {
      wrapper.unmount()
    }
  })
})
