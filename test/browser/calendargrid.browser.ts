import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { fromHijri, hijriMonthLength, toHijri, useCalendarGrid } from '../../src'
import type { UseCalendarGridReturn } from '../../src'
import { attachHost, removeHosts } from './hosts'

const iso = (date: Date): string =>
  [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')

describe('calendar grid in real Chromium', () => {
  afterEach(removeHosts)

  it('drives a Hijri month table with real key presses, right to left from its locale alone', async () => {
    // The page around the grid is left-to-right: the direction comes from the grid itself.
    const page = attachHost(document.createElement('section'))
    page.dir = 'ltr'

    const model = ref<Date | null>(null)
    let grid!: UseCalendarGridReturn
    const wrapper = mount(defineComponent({
      setup() {
        // No `dir` option and no direction scope: `ar-SA` makes the grid right-to-left.
        grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', today: '2025-03-10', fixedWeeks: true, modelValue: model })
        return () => h('div', [
          h('button', { type: 'button', id: 'before' }, 'قبل'),
          h('table', { ...grid.gridAttrs.value, onKeydown: grid.onKeydown, style: 'border-collapse: collapse' }, [
            h('caption', grid.title.value),
            h('thead', h('tr', grid.weekdayNames.value.map(name =>
              h('th', { key: name.day, scope: 'col', abbr: name.long }, name.narrow)))),
            h('tbody', grid.weeks.value.map(week => h('tr', { key: week[0]!.key }, week.map(cell =>
              h('td', {
                ...cell.attrs,
                key: cell.key,
                style: 'width: 40px; height: 40px; text-align: center',
                onClick: () => grid.select(cell.date),
              }, String(cell.hijri!.d)))))),
          ]),
          h('button', { type: 'button', id: 'after' }, 'بعد'),
        ])
      },
    }), { attachTo: page })

    const table = wrapper.get('table').element
    const cell = (date: string): HTMLElement => table.querySelector<HTMLElement>(`td[data-date="${date}"]`)!
    const active = (): string | null => document.activeElement && document.activeElement.getAttribute('data-date')
    const stops = (): string[] => [...table.querySelectorAll('td[tabindex="0"]')].map(el => el.getAttribute('data-date')!)
    const left = (date: string): number => cell(date).getBoundingClientRect().left
    const top = (date: string): number => cell(date).getBoundingClientRect().top
    const press = async (keys: string): Promise<void> => {
      await userEvent.keyboard(keys)
      await nextTick()
      await nextTick()
    }

    try {
      await nextTick()
      expect(getComputedStyle(page).direction).toBe('ltr')
      expect(table.getAttribute('dir')).toBe('rtl')
      expect(table.getAttribute('lang')).toBe('ar-SA')
      expect(getComputedStyle(table).direction).toBe('rtl')
      expect(table.getAttribute('role')).toBe('grid')
      expect(table.getAttribute('aria-label')).toContain('رمضان')
      expect(wrapper.get('caption').text()).toContain('رمضان')
      expect(table.querySelectorAll('tbody tr')).toHaveLength(6)
      expect(table.querySelectorAll('td')).toHaveLength(42)
      expect(table.querySelectorAll('th[scope="col"]')).toHaveLength(7)

      // The grid is one tab stop: Tab enters on today and the next Tab leaves the table.
      expect(stops()).toEqual(['2025-03-10'])
      wrapper.get<HTMLElement>('#before').element.focus()
      await userEvent.tab()
      expect(active()).toBe('2025-03-10')
      expect(document.activeElement!.getAttribute('aria-current')).toBe('date')
      await userEvent.tab()
      expect(document.activeElement).toBe(wrapper.get('#after').element)
      await userEvent.tab({ shift: true })
      expect(active()).toBe('2025-03-10')

      // In RTL the columns run from right to left: Sunday is the rightmost one.
      expect(left('2025-03-09')).toBeGreaterThan(left('2025-03-10'))
      expect(left('2025-03-10')).toBeGreaterThan(left('2025-03-11'))

      // ArrowLeft moves to the next day, which is the cell to the left.
      await press('{ArrowLeft}')
      expect(active()).toBe('2025-03-11')
      expect(stops()).toEqual(['2025-03-11'])
      expect(left('2025-03-11')).toBeLessThan(left('2025-03-10'))
      expect(top('2025-03-11')).toBe(top('2025-03-10'))

      // ArrowRight moves to the previous day, which is the cell to the right.
      await press('{ArrowRight}{ArrowRight}')
      expect(active()).toBe('2025-03-09')
      expect(left('2025-03-09')).toBeGreaterThan(left('2025-03-10'))

      // Up and Down move a week, in the same column.
      await press('{ArrowDown}')
      expect(active()).toBe('2025-03-16')
      expect(left('2025-03-16')).toBe(left('2025-03-09'))
      expect(top('2025-03-16')).toBeGreaterThan(top('2025-03-09'))
      await press('{ArrowUp}')
      expect(active()).toBe('2025-03-09')

      // End is the last day of the Saudi week, the leftmost cell of the row; Home is the rightmost.
      await press('{End}')
      expect(active()).toBe('2025-03-15')
      const row = [...cell('2025-03-15').parentElement!.children].map(el => el.getBoundingClientRect().left)
      expect(left('2025-03-15')).toBe(Math.min(...row))
      await press('{Home}')
      expect(active()).toBe('2025-03-09')
      expect(left('2025-03-09')).toBe(Math.max(...row))

      // Past the right edge of the first column the previous week's last day takes focus.
      await press('{ArrowRight}')
      expect(active()).toBe('2025-03-08')
      expect(top('2025-03-08')).toBeLessThan(top('2025-03-09'))
      await press('{ArrowLeft}')
      expect(active()).toBe('2025-03-09')

      // Nothing is selected by moving.
      expect(model.value).toBeNull()
      expect(table.querySelector('td[aria-selected="true"]')).toBeNull()

      // Enter selects the focused day.
      await press('{ArrowLeft}{ArrowLeft}{ArrowLeft}{Enter}')
      expect(active()).toBe('2025-03-12')
      expect(iso(model.value!)).toBe('2025-03-12')
      expect(cell('2025-03-12').getAttribute('aria-selected')).toBe('true')
      expect(toHijri(model.value!)).toMatchObject({ year: 1446, month: 9, day: 12 })

      // PageDown shows the next Hijri month and focus follows the day into it.
      await press('{PageDown}')
      expect(active()).toBe(iso(fromHijri(1446, 10, 12)))
      expect(wrapper.get('caption').text()).toContain('شوال')
      expect(table.getAttribute('aria-label')).toContain('شوال')
      expect(stops()).toEqual([iso(fromHijri(1446, 10, 12))])
      expect(document.activeElement!.textContent).toBe('12')
      // The selection stays where it was, in the month now out of view.
      expect(iso(model.value!)).toBe('2025-03-12')

      // Shift+PageDown moves a Hijri year, Shift+PageUp and PageUp come back.
      await press('{Shift>}{PageDown}{/Shift}')
      expect(active()).toBe(iso(fromHijri(1447, 10, 12)))
      await press('{Shift>}{PageUp}{/Shift}')
      await press('{PageUp}')
      expect(active()).toBe('2025-03-12')
      expect(wrapper.get('caption').text()).toContain('رمضان')

      // The 29th is the last day of Ramadan 1446: the next day is the first of Shawwal.
      expect(hijriMonthLength(1446, 9)).toBe(29)
      grid.focused.value = fromHijri(1446, 9, 29)
      await nextTick()
      cell(iso(fromHijri(1446, 9, 29))).focus()
      await press('{ArrowLeft}')
      expect(active()).toBe(iso(fromHijri(1446, 10, 1)))
      expect(wrapper.get('caption').text()).toContain('شوال')
      await press('{ArrowRight}')
      expect(active()).toBe(iso(fromHijri(1446, 9, 29)))
      expect(wrapper.get('caption').text()).toContain('رمضان')

      // Space selects too, and does not scroll the page.
      await press(' ')
      expect(iso(model.value!)).toBe(iso(fromHijri(1446, 9, 29)))
      expect(table.querySelectorAll('td[aria-selected="true"]')).toHaveLength(1)

      // A click on a day of the next month, shown in the sixth week, selects it and shows its month.
      const shawwal = iso(fromHijri(1446, 10, 3))
      expect(cell(shawwal)).not.toBeNull()
      await userEvent.click(cell(shawwal))
      await nextTick()
      await nextTick()
      expect(iso(model.value!)).toBe(shawwal)
      expect(wrapper.get('caption').text()).toContain('شوال')
      expect(active()).toBe(shawwal)
      expect(stops()).toEqual([shawwal])

      // The page turning right-to-left as well changes nothing: the grid already was.
      page.dir = 'rtl'
      await press('{ArrowLeft}')
      expect(active()).toBe(iso(fromHijri(1446, 10, 4)))
      expect(left(iso(fromHijri(1446, 10, 4)))).toBeLessThan(left(shawwal))
    }
    finally {
      wrapper.unmount()
    }
  })

  it('follows the direction it is rendered in when it has no locale, dir or scope, through a flip at runtime', async () => {
    const page = attachHost(document.createElement('section'))
    page.dir = 'rtl'

    const wrapper = mount(defineComponent({
      setup() {
        const grid = useCalendarGrid({ calendar: 'gregory', today: '2025-03-10', modelValue: ref(null) })
        return () => h('table', { ...grid.gridAttrs.value, onKeydown: grid.onKeydown }, [
          h('caption', grid.title.value),
          h('tbody', grid.weeks.value.map((week, index) => h('tr', { key: index }, week.map(cell =>
            h('td', { ...cell.attrs, key: cell.key, style: 'width: 40px; height: 40px' }, String(cell.gregorian.d)))))),
        ])
      },
    }), { attachTo: page })

    const table = wrapper.get('table').element
    const active = (): string | null => document.activeElement && document.activeElement.getAttribute('data-date')
    const left = (date: string): number => table.querySelector(`td[data-date="${date}"]`)!.getBoundingClientRect().left
    const press = async (keys: string): Promise<void> => {
      await userEvent.keyboard(keys)
      await nextTick()
      await nextTick()
    }

    try {
      await nextTick()
      // Nothing says which way the grid runs, so it carries no `dir` and inherits the page's.
      expect(table.hasAttribute('dir')).toBe(false)
      expect(table.getAttribute('lang')).toBe('en')
      expect(getComputedStyle(table).direction).toBe('rtl')

      table.querySelector<HTMLElement>('td[tabindex="0"]')!.focus()
      await press('{ArrowLeft}')
      expect(active()).toBe('2025-03-11')
      expect(left('2025-03-11')).toBeLessThan(left('2025-03-10'))

      // The page flips to LTR without a remount: ArrowRight is now the next day, to the right.
      page.dir = 'ltr'
      expect(getComputedStyle(table).direction).toBe('ltr')
      await press('{ArrowRight}')
      expect(active()).toBe('2025-03-12')
      expect(left('2025-03-12')).toBeGreaterThan(left('2025-03-11'))
      await press('{ArrowLeft}{ArrowLeft}')
      expect(active()).toBe('2025-03-10')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('keeps focus in the grid when nextMonth() and prevMonth() take the focused day out of the visible month', async () => {
    const page = attachHost(document.createElement('section'))

    // The parent owns the selection: the grid reads it through a getter and reports choices to `onSelect`.
    const parent = ref<Date | null>(null)
    const chosen: string[] = []
    let grid!: UseCalendarGridReturn
    const wrapper = mount(defineComponent({
      setup() {
        grid = useCalendarGrid({
          calendar: 'hijri',
          locale: 'ar-SA',
          today: '2025-03-10',
          modelValue: () => parent.value,
          onSelect: date => chosen.push(iso(date)),
        })
        // A shortcut of the application: , and . change the month while a day has focus.
        const onKeydown = (event: KeyboardEvent): void => {
          if (event.key === '.') grid.nextMonth()
          else if (event.key === ',') grid.prevMonth()
          else grid.onKeydown(event)
        }
        return () => h('div', [
          h('button', { type: 'button', id: 'prev', onClick: grid.prevMonth }, 'السابق'),
          h('button', { type: 'button', id: 'next', onClick: grid.nextMonth }, 'التالي'),
          h('table', { ...grid.gridAttrs.value, onKeydown }, [
            h('caption', grid.title.value),
            h('tbody', grid.weeks.value.map((week, index) => h('tr', { key: index }, week.map(cell =>
              h('td', { ...cell.attrs, key: cell.key, onClick: () => grid.select(cell.date) }, String(cell.hijri!.d)))))),
          ]),
        ])
      },
    }), { attachTo: page })

    const table = wrapper.get('table').element
    const prev = wrapper.get<HTMLElement>('#prev').element
    const next = wrapper.get<HTMLElement>('#next').element
    const caption = (): string => wrapper.get('caption').text()
    const active = (): string | null => document.activeElement && document.activeElement.getAttribute('data-date')
    const stops = (): string[] => [...table.querySelectorAll('td[tabindex="0"]')].map(el => el.getAttribute('data-date')!)
    const tenth = (month: number): string => iso(fromHijri(1446, month, 10))
    const press = async (keys: string): Promise<void> => {
      await userEvent.keyboard(keys)
      await nextTick()
      await nextTick()
    }
    /** DOM focus is on the one cell that holds the tab stop, in the table as it is rendered now. */
    const expectFocusOn = (date: string): void => {
      expect(active()).toBe(date)
      expect(stops()).toEqual([date])
      expect(table.contains(document.activeElement)).toBe(true)
      expect(document.activeElement!.isConnected).toBe(true)
      expect((document.activeElement as HTMLElement).tabIndex).toBe(0)
    }

    try {
      await nextTick()
      expect(caption()).toContain('رمضان')
      prev.focus()
      await userEvent.tab()
      expect(document.activeElement).toBe(next)
      await userEvent.tab()
      expectFocusOn(tenth(9))

      // Back on the button, Enter shows the next month. Focus stays on the button the visitor is
      // pressing, and the tab stop waits on the same day of the new month.
      await userEvent.tab({ shift: true })
      expect(document.activeElement).toBe(next)
      await press('{Enter}')
      expect(caption()).toContain('شوال')
      expect(document.activeElement).toBe(next)
      expect(stops()).toEqual([tenth(10)])
      expect(table.querySelector(`td[data-date="${tenth(9)}"]`)).toBeNull()
      await userEvent.tab()
      expectFocusOn(tenth(10))

      // With a day focused, the month changes under it: every cell is replaced, and focus goes to
      // the new cell of the focused day instead of falling out of the grid.
      const before = document.activeElement
      await press('.')
      expect(caption()).toContain('ذو القعدة')
      expect(before!.isConnected).toBe(false)
      expectFocusOn(tenth(11))
      await press(',')
      expect(caption()).toContain('شوال')
      expectFocusOn(tenth(10))
      await press(',,')
      expect(caption()).toContain('شعبان')
      expectFocusOn(tenth(8))

      // The arrow keys carry on from there, and leave the visible month the same way.
      const eighth = fromHijri(1446, 8, 10)
      const earlier = iso(new Date(eighth.getFullYear(), eighth.getMonth(), eighth.getDate() - 14))
      await press('{ArrowUp}{ArrowUp}')
      expect(toHijri(grid.focused.value)).toMatchObject({ year: 1446, month: 7 })
      expect(caption()).toContain('رجب')
      expectFocusOn(earlier)
      await press('{PageDown}{PageDown}')
      expect(caption()).toContain('رمضان')
      expect(table.contains(document.activeElement)).toBe(true)
      expect(stops()).toEqual([active()])

      // Space reports the focused day. The getter is not written, so nothing is selected until the parent says so.
      const day = active()!
      await press(' ')
      expect(chosen).toEqual([day])
      expect(parent.value).toBeNull()
      expect(table.querySelector('td[aria-selected="true"]')).toBeNull()
      expectFocusOn(day)
      parent.value = grid.focused.value
      await nextTick()
      expect(table.querySelector('td[aria-selected="true"]')!.getAttribute('data-date')).toBe(day)

      // A pointer on the previous-month button takes focus with it; Tab finds the tab stop again.
      await userEvent.click(prev)
      await nextTick()
      await nextTick()
      expect(caption()).toContain('شعبان')
      expect(document.activeElement).toBe(prev)
      expect(stops()).toHaveLength(1)
      await userEvent.tab()
      await userEvent.tab()
      expectFocusOn(stops()[0]!)
      expect(toHijri(grid.focused.value)).toMatchObject({ year: 1446, month: 8 })
    }
    finally {
      wrapper.unmount()
    }
  })

  it('keeps focus inside min and max and marks the other days disabled', async () => {
    const page = attachHost(document.createElement('section'))
    page.dir = 'rtl'
    page.lang = 'ar'

    const model = ref<Date | null>(null)
    const wrapper = mount(defineComponent({
      setup() {
        const grid = useCalendarGrid({
          calendar: 'gregory',
          locale: 'ar-EG',
          today: '2025-03-10',
          min: '2025-03-09',
          max: '2025-03-12',
          modelValue: model,
        })
        return () => h('table', { ...grid.gridAttrs.value, onKeydown: grid.onKeydown }, [
          h('caption', grid.title.value),
          h('tbody', grid.weeks.value.map(week => h('tr', { key: week[0]!.key }, week.map(cell =>
            h('td', { ...cell.attrs, key: cell.key, onClick: () => grid.select(cell.date) }, String(cell.gregorian.d)))))),
        ])
      },
    }), { attachTo: page })

    const table = wrapper.get('table').element
    const active = (): string | null => document.activeElement && document.activeElement.getAttribute('data-date')
    const press = async (keys: string): Promise<void> => {
      await userEvent.keyboard(keys)
      await nextTick()
      await nextTick()
    }

    try {
      await nextTick()
      // Egyptian weeks start on Saturday.
      expect(table.querySelector('td')!.getAttribute('data-date')).toBe('2025-03-01')
      expect(table.querySelectorAll('td[aria-disabled="true"]')).toHaveLength(table.querySelectorAll('td').length - 4)

      table.querySelector<HTMLElement>('td[tabindex="0"]')!.focus()
      expect(active()).toBe('2025-03-10')
      await press('{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}')
      expect(active()).toBe('2025-03-12')
      await press('{PageDown}')
      expect(active()).toBe('2025-03-12')
      await press('{Home}')
      expect(active()).toBe('2025-03-09')
      await press('{ArrowUp}')
      expect(active()).toBe('2025-03-09')

      // A click on a disabled day selects nothing. Playwright will not click an
      // aria-disabled element unless forced, which a visitor's pointer is not bound by.
      await userEvent.click(table.querySelector<HTMLElement>('td[data-date="2025-03-20"]')!, { force: true })
      expect(model.value).toBeNull()
      expect(table.querySelector('td[aria-selected="true"]')).toBeNull()
      await userEvent.click(table.querySelector<HTMLElement>('td[data-date="2025-03-11"]')!)
      expect(iso(model.value!)).toBe('2025-03-11')
    }
    finally {
      wrapper.unmount()
    }
  })
})
