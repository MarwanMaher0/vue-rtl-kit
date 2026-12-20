import { cdp, userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { ColumnResizer, useTableColumns } from '../../src'
import type { PinnedColumns } from '../../src'
import { attachHost, removeHosts } from './hosts'

/**
 * A fixed-layout table wider than its scrolling box. Header cells are
 * positioned (`relative`, or `sticky` for pins) so each handle sits on the
 * inline-end edge of its column, the way the guide sets it up.
 */
function mountColumns(
  dir: 'ltr' | 'rtl',
  pinned: PinnedColumns,
  widths: number[],
  boxSize: number,
) {
  const style = document.createElement('style')
  style.textContent = '.cols { table-layout: fixed; width: max-content; border-collapse: separate; border-spacing: 0; white-space: nowrap; } .cols th, .cols td { padding: 0; margin: 0; } .cols th { position: relative; block-size: 32px; background: #eee; } .handle { position: absolute; inset-block: 0; inset-inline-end: 0; inline-size: 6px; background: #000; }'
  const host = attachHost(document.createElement('div'))
  host.dir = dir
  host.style.cssText = `inline-size: ${boxSize}px; block-size: 120px; overflow: auto; border: 0;`
  host.append(style)
  const model = ref(widths)
  const wrapper = mount(defineComponent({
    setup() {
      const { styles, handleProps } = useTableColumns({ widths: model, dir, pinned, min: 48, max: 400 })
      return () => h('table', { class: 'cols' }, [
        h('thead', [h('tr', model.value.map((_, index) => h('th', {
          'data-col': index,
          style: styles(index, 'header'),
        }, [
          `عمود ${index + 1}`,
          h('span', { ...handleProps(index), class: 'handle' }),
        ])))]),
        h('tbody', [h('tr', model.value.map((_, index) => h('td', { 'data-cell': index, style: styles(index) }, `خانة ${index + 1}`)))]),
      ])
    },
  }), { attachTo: host })
  return { host, widths: model, wrapper }
}

function rect(element: Element): DOMRect {
  return element.getBoundingClientRect()
}

/** Drag with the real Chromium mouse through CDP input events, relative to the test iframe. */
async function dragMouse(from: { x: number, y: number }, to: { x: number, y: number }): Promise<void> {
  const frame = window.frameElement?.getBoundingClientRect()
  const ox = frame?.left ?? 0
  const oy = frame?.top ?? 0
  const session = cdp()
  await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ox + from.x, y: oy + from.y })
  await session.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: ox + from.x,
    y: oy + from.y,
    button: 'left',
    buttons: 1,
    clickCount: 1,
  })
  const steps = 4
  for (let step = 1; step <= steps; step++) {
    await session.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: ox + from.x + ((to.x - from.x) * step) / steps,
      y: oy + from.y + ((to.y - from.y) * step) / steps,
      button: 'left',
      buttons: 1,
    })
  }
  await session.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: ox + to.x,
    y: oy + to.y,
    button: 'left',
    buttons: 0,
    clickCount: 1,
  })
}

function center(element: Element): { x: number, y: number } {
  const box = rect(element)
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

describe('useTableColumns in real Chromium', () => {
  afterEach(removeHosts)

  for (const dir of ['ltr', 'rtl'] as const) {
    it(`keeps a start pin on the inline start edge after scrolling in dir=${dir}`, async () => {
      const { host, wrapper } = mountColumns(dir, { start: [0, 1] }, [160, 120, 100, 100], 320)
      try {
        await nextTick()
        const box = rect(host)
        expect(getComputedStyle(wrapper.get('table').element).direction).toBe(dir)
        expect(host.scrollWidth).toBe(480)
        const first = wrapper.get('[data-col="0"]').element
        const second = wrapper.get('[data-col="1"]').element
        const cell = wrapper.get('[data-cell="3"]').element

        // Column order follows the direction: the first DOM column sits at the
        // inline start, which is the right edge in RTL.
        if (dir === 'rtl') {
          expect(rect(first).left).toBeGreaterThan(rect(wrapper.get('[data-col="3"]').element).left)
          expect(rect(first).right).toBeCloseTo(box.right, 0)
        }
        else {
          expect(rect(first).left).toBeLessThan(rect(wrapper.get('[data-col="3"]').element).left)
          expect(rect(first).left).toBeCloseTo(box.left, 0)
        }

        // Scroll all the way to the inline end: the pins stay where they are
        // while the unpinned content moves under them.
        const before = rect(cell).left
        host.scrollLeft = dir === 'rtl' ? -host.scrollWidth : host.scrollWidth
        await nextTick()
        expect(Math.abs(host.scrollLeft)).toBe(160)
        expect(Math.abs(rect(cell).left - before)).toBeCloseTo(160, 0)
        if (dir === 'rtl') {
          // The start pin sticks to the right edge of the scroll box, and the
          // second one stacks 160 px in from it.
          expect(rect(first).right).toBeCloseTo(box.right, 0)
          expect(rect(second).right).toBeCloseTo(box.right - 160, 0)
        }
        else {
          expect(rect(first).left).toBeCloseTo(box.left, 0)
          expect(rect(second).left).toBeCloseTo(box.left + 160, 0)
        }
      }
      finally {
        wrapper.unmount()
      }
    })

    it(`keeps both start pins above a scrolling relative header and body in dir=${dir}`, async () => {
      // Header cells are `position: relative` (they host the handles), like the guide says. Without a
      // z-index on the pins, the later relative cells paint over the second pin while it scrolls.
      const { host, wrapper } = mountColumns(dir, { start: [0, 1] }, [100, 100, 100, 100, 100], 400)
      try {
        await nextTick()
        const box = rect(host)
        expect(host.scrollWidth).toBe(500)
        host.scrollLeft = dir === 'rtl' ? -100 : 100
        await nextTick()
        expect(Math.abs(host.scrollLeft)).toBe(100)

        for (const column of [0, 1]) {
          const header = wrapper.get(`[data-col="${String(column)}"]`).element
          const body = wrapper.get(`[data-cell="${String(column)}"]`).element
          for (const [cell, attribute] of [[header, 'data-col'], [body, 'data-cell']] as const) {
            const at = center(cell)
            // Column 1 is stacked 100 px in from the start edge, over the scrolled columns.
            const edge = dir === 'rtl' ? box.right - 100 * column - 50 : box.left + 100 * column + 50
            expect(at.x).toBeCloseTo(edge, 0)
            const hit = document.elementFromPoint(at.x, at.y)
            expect(hit?.closest(`[${attribute}]`)?.getAttribute(attribute), `${attribute} ${String(column)}`).toBe(String(column))
          }
        }
      }
      finally {
        wrapper.unmount()
      }
    })

    it(`grows a column when dragging its handle toward the inline end in dir=${dir}`, async () => {
      const { widths, wrapper } = mountColumns(dir, { start: [0] }, [80, 80, 80, 80], 300)
      try {
        await nextTick()
        // Column 2 is unpinned; its handle sits on its inline-end edge, in view.
        const handle = wrapper.findAll('.handle')[2]!.element
        const from = center(handle)
        expect(from.x).toBeGreaterThan(0)
        expect(from.x).toBeLessThan(300)
        // Drag 40px toward the inline end: right in LTR, left in RTL.
        const delta = dir === 'rtl' ? -40 : 40
        await dragMouse(from, { x: from.x + delta, y: from.y })
        await nextTick()
        expect(widths.value).toEqual([80, 80, 120, 80])

        // Dragging back by the same physical distance restores the width.
        const back = center(wrapper.findAll('.handle')[2]!.element)
        await dragMouse(back, { x: back.x - delta, y: back.y })
        await nextTick()
        expect(widths.value).toEqual([80, 80, 80, 80])
      }
      finally {
        wrapper.unmount()
      }
    })
  }

  it('mirrors arrow keys on a focused handle in RTL', async () => {
    const { widths, wrapper } = mountColumns('rtl', { start: [0] }, [80, 80, 80, 80], 300)
    try {
      const handle = wrapper.findAll('.handle')[1]!.element as HTMLElement
      handle.focus()
      expect(document.activeElement).toBe(handle)
      await userEvent.keyboard('{ArrowLeft}')
      await nextTick()
      expect(widths.value).toEqual([80, 88, 80, 80])
      await userEvent.keyboard('{ArrowRight}')
      await nextTick()
      expect(widths.value).toEqual([80, 80, 80, 80])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('resizes through the ColumnResizer component in RTL with a real drag', async () => {
    const host = attachHost(document.createElement('div'))
    host.dir = 'rtl'
    host.style.cssText = 'inline-size: 400px;'
    const style = document.createElement('style')
    style.textContent = '.names th { position: relative; inline-size: 160px; block-size: 32px; }'
    host.append(style)
    const widths = ref([160, 160])
    const wrapper = mount(defineComponent({
      setup() {
        return () => h('table', { class: 'names' }, [
          h('tr', widths.value.map((width, index) => h('th', [
            `العمود ${index + 1}`,
            h(ColumnResizer, {
              modelValue: width,
              dir: 'rtl',
              'onUpdate:modelValue': (next: number) => { widths.value = widths.value.map((at, i) => (i === index ? next : at)) },
            }),
          ]))),
        ])
      },
    }), { attachTo: host })
    try {
      await nextTick()
      const handle = wrapper.get('.rtl-col-resizer').element as HTMLElement
      expect(handle.getAttribute('aria-valuenow')).toBe('160')
      const from = center(handle)
      // The handle straddles the inline-end (left) edge of an RTL header cell.
      const cell = rect(wrapper.get('th').element)
      expect(from.x).toBeLessThan(cell.left + 8)
      await dragMouse(from, { x: from.x - 30, y: from.y })
      await nextTick()
      expect(widths.value).toEqual([190, 160])
      expect(handle.getAttribute('aria-valuenow')).toBe('190')
      handle.focus()
      await userEvent.keyboard('{ArrowLeft}')
      await nextTick()
      expect(widths.value).toEqual([198, 160])
    }
    finally {
      wrapper.unmount()
    }
  })
})
