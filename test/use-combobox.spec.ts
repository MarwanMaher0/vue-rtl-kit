import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { RtlProvider, useCombobox } from '../src'
import type { UseComboboxReturn } from '../src'

const names = ['أَحْمَد', 'إبراهيم', 'خالد', 'فَاطِمَة']

function mountCombobox(options: Parameters<typeof useCombobox<string>>[0]) {
  let combobox!: UseComboboxReturn<string>
  const wrapper = mount(defineComponent({
    setup() {
      combobox = useCombobox<string>(options)
      return () => h('div', [
        h('input', combobox.inputProps.value),
        combobox.open.value && h('div', combobox.listboxProps.value, combobox.filtered.value.map((entry, index) =>
          h('div', { key: entry.index, ...combobox.optionProps(index) }, entry.item))),
        h('span', { role: 'status' }, combobox.announcement.value),
      ])
    },
  }), { attachTo: document.body })
  return { combobox, wrapper }
}

describe('useCombobox', () => {
  it('filters with Arabic folding and opens on input', async () => {
    const query = ref('')
    const { combobox, wrapper } = mountCombobox({ items: names, query })
    try {
      expect(combobox.open.value).toBe(false)
      expect(combobox.filtered.value).toHaveLength(4)
      expect(combobox.inputProps.value.role).toBe('combobox')
      expect(combobox.inputProps.value['aria-expanded']).toBe('false')
      expect(combobox.inputProps.value.dir).toBe('ltr')
      expect(combobox.announcement.value).toBe('')

      const input = wrapper.get('input')
      await input.setValue('احمد')
      expect(query.value).toBe('احمد')
      expect(combobox.open.value).toBe(true)
      expect(combobox.filtered.value).toEqual([{ item: 'أَحْمَد', index: 0 }])
      expect(combobox.inputProps.value['aria-expanded']).toBe('true')
      expect(wrapper.get('[role="listbox"]').attributes('id')).toBe(combobox.inputProps.value['aria-controls'])
      expect(combobox.announcement.value).toBe('\u20681\u2069 result')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('drives the popup from the keyboard and commits through onSelect', async () => {
    const query = ref('')
    const onSelect = vi.fn()
    const { combobox, wrapper } = mountCombobox({ items: names, query, onSelect })
    try {
      const input = wrapper.get('input')
      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(combobox.open.value).toBe(true)
      expect(combobox.active.value).toBeNull()

      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(combobox.active.value).toBe(0)
      expect(combobox.inputProps.value['aria-activedescendant']).toBe(`${combobox.inputProps.value.id}-option-0`)

      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(combobox.active.value).toBe(1)
      await input.trigger('keydown', { key: 'End' })
      expect(combobox.active.value).toBe(3)
      await input.trigger('keydown', { key: 'Home' })
      expect(combobox.active.value).toBe(0)
      await input.trigger('keydown', { key: 'ArrowUp' })
      expect(combobox.active.value).toBe(3)

      await input.trigger('keydown', { key: 'Enter' })
      expect(onSelect).toHaveBeenCalledWith('فَاطِمَة', 3)
      expect(combobox.open.value).toBe(false)
      expect(combobox.active.value).toBeNull()

      // Escape closes first, then clears; horizontal arrows stay with the caret.
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'ArrowDown' })
      const before = combobox.active.value
      for (const key of ['ArrowLeft', 'ArrowRight']) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
        input.element.dispatchEvent(event)
        expect(event.defaultPrevented).toBe(false)
      }
      expect(combobox.active.value).toBe(before)
      await input.trigger('keydown', { key: 'Escape' })
      expect(combobox.open.value).toBe(false)
      expect(combobox.active.value).toBe(before)
      await input.trigger('keydown', { key: 'Escape' })
      expect(combobox.active.value).toBeNull()
    }
    finally {
      wrapper.unmount()
    }
  })

  it('never cancels ArrowLeft or ArrowRight and ignores IME composition', async () => {
    const query = ref('احمد')
    const { combobox, wrapper } = mountCombobox({ items: names, query })
    try {
      const input = wrapper.get('input')
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(combobox.active.value).toBe(0)
      for (const key of ['ArrowLeft', 'ArrowRight']) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
        input.element.dispatchEvent(event)
        expect(event.defaultPrevented).toBe(false)
      }
      const composing = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
      Object.defineProperty(composing, 'isComposing', { value: true })
      input.element.dispatchEvent(composing)
      expect(composing.defaultPrevented).toBe(false)
      expect(combobox.active.value).toBe(0)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('resets an out-of-range active option when items change while open', async () => {
    const items = ref([...names])
    const query = ref('')
    const { combobox, wrapper } = mountCombobox({ items, query })
    try {
      const input = wrapper.get('input')
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'End' })
      expect(combobox.active.value).toBe(3)
      items.value = ['أَحْمَد']
      await nextTick()
      expect(combobox.filtered.value).toHaveLength(1)
      expect(combobox.active.value).toBeNull()
      expect(combobox.open.value).toBe(true)
      // Typing again resets the active option and refilters.
      await input.setValue('خالد')
      expect(combobox.active.value).toBeNull()
      expect(combobox.filtered.value).toEqual([])
      expect(combobox.announcement.value).toBe('No results')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('scrolls the active option into view and selects on click', async () => {
    const scrollIntoView = vi.fn()
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = scrollIntoView
    const onSelect = vi.fn()
    const query = ref('')
    const value = ref<string | null>(null)
    const { combobox, wrapper } = mountCombobox({ items: names, query, value, onSelect, id: 'scroll-test' })
    try {
      const input = wrapper.get('input')
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'ArrowDown' })
      await nextTick()
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
      expect(document.getElementById('scroll-test-option-0')).not.toBeNull()

      const option = wrapper.get('#scroll-test-option-1')
      expect(option.attributes('aria-selected')).toBe('false')
      await option.trigger('mouseenter')
      expect(combobox.active.value).toBe(1)
      const mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      option.element.dispatchEvent(mousedown)
      expect(mousedown.defaultPrevented).toBe(true)
      await option.trigger('click')
      expect(onSelect).toHaveBeenCalledWith('إبراهيم', 1)
      expect(combobox.open.value).toBe(false)

      value.value = 'إبراهيم'
      await input.trigger('keydown', { key: 'ArrowDown' })
      await nextTick()
      expect(wrapper.get('#scroll-test-option-1').attributes('aria-selected')).toBe('true')
    }
    finally {
      Element.prototype.scrollIntoView = original
      wrapper.unmount()
    }
  })

  it('follows the direction scope and announces in its locale', async () => {
    const query = ref('')
    let combobox!: UseComboboxReturn<string>
    const scoped = mount(defineComponent({
      setup() {
        return () => h(RtlProvider, { dir: 'rtl', locale: 'ar' }, () => h(defineComponent({
          setup() {
            combobox = useCombobox<string>({ items: names, query })
            return () => h('input', combobox.inputProps.value)
          },
        })))
      },
    }), { attachTo: document.body })
    try {
      expect(combobox.inputProps.value.dir).toBe('rtl')
      await scoped.get('input').trigger('keydown', { key: 'ArrowDown' })
      expect(combobox.announcement.value).toBe('\u2068٤\u2069 نتائج')
      // An explicit dir option wins over the scope.
      const explicit = mountCombobox({ items: names, query, dir: 'ltr' })
      expect(explicit.combobox.inputProps.value.dir).toBe('ltr')
      explicit.wrapper.unmount()
    }
    finally {
      scoped.unmount()
    }
  })

  it('reads a getter query without writing it and cleans up on scope dispose', async () => {
    const query = ref('احمد')
    const onSelect = vi.fn()
    const scope = effectScope()
    let combobox!: UseComboboxReturn<string>
    scope.run(() => {
      combobox = useCombobox<string>({ items: names, query: () => query.value, onSelect, mode: () => 'prefix' })
    })
    expect(combobox.filtered.value).toEqual([{ item: 'أَحْمَد', index: 0 }])
    const target = document.createElement('input')
    target.value = 'خالد'
    combobox.inputProps.value.onInput({ target } as unknown as Event)
    // A getter is read-only: the composable opens but does not rewrite it.
    expect(query.value).toBe('احمد')
    expect(combobox.open.value).toBe(true)
    scope.stop()
    // After disposal the handlers are inert.
    combobox.inputProps.value.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    combobox.optionProps(0).onClick()
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('works outside a component with plain refs', () => {
    const scope = effectScope()
    scope.run(() => {
      const combobox = useCombobox<string>({ items: names, query: '' })
      expect(combobox.filtered.value).toHaveLength(4)
      expect(combobox.listboxProps.value.role).toBe('listbox')
      expect(combobox.optionProps(0).role).toBe('option')
    })
    scope.stop()
  })

  describe('IME composition', () => {
    it('updates the query and opens the list when the composition commits', async () => {
      const query = ref('')
      const { combobox, wrapper } = mountCombobox({ items: names, query })
      try {
        const input = wrapper.get('input')
        const element = input.element as HTMLInputElement
        element.value = 'احم'
        const composing = new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText', isComposing: true })
        element.dispatchEvent(composing)
        // Still composing: nothing is committed yet.
        expect(query.value).toBe('')
        expect(combobox.open.value).toBe(false)

        element.value = 'احمد'
        await input.trigger('compositionend')
        expect(query.value).toBe('احمد')
        expect(combobox.open.value).toBe(true)
        expect(combobox.filtered.value).toEqual([{ item: 'أَحْمَد', index: 0 }])
        expect(combobox.active.value).toBeNull()
        expect(wrapper.findAll('[role="option"]')).toHaveLength(1)
      }
      finally {
        wrapper.unmount()
      }
    })

    it('treats keyCode 229 as composing for every key the combobox handles', async () => {
      const onSelect = vi.fn()
      const { combobox, wrapper } = mountCombobox({ items: names, query: ref(''), onSelect })
      try {
        const input = wrapper.get('input')
        for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', 'Escape']) {
          const event = new KeyboardEvent('keydown', { key, keyCode: 229, bubbles: true, cancelable: true })
          expect(event.keyCode).toBe(229)
          input.element.dispatchEvent(event)
          expect(event.defaultPrevented, key).toBe(false)
        }
        expect(combobox.open.value).toBe(false)
        expect(combobox.active.value).toBeNull()
        expect(onSelect).not.toHaveBeenCalled()
      }
      finally {
        wrapper.unmount()
      }
    })
  })

  describe('items change while open', () => {
    async function openOn(index: number) {
      const items = ref([...names])
      const { combobox, wrapper } = mountCombobox({ items, query: ref('') })
      const input = wrapper.get('input')
      await input.trigger('keydown', { key: 'ArrowDown' })
      for (let i = 0; i <= index; i++) await input.trigger('keydown', { key: 'ArrowDown' })
      expect(combobox.active.value).toBe(index)
      return { items, combobox, wrapper }
    }

    it('keeps the highlight on the same item when entries are added before it', async () => {
      const { items, combobox, wrapper } = await openOn(1)
      try {
        expect(combobox.filtered.value[1]!.item).toBe('إبراهيم')
        items.value = ['زينب', ...names]
        await nextTick()
        expect(combobox.active.value).toBe(2)
        expect(combobox.filtered.value[combobox.active.value!]!.item).toBe('إبراهيم')
        expect(wrapper.get('input').attributes('aria-activedescendant')).toBe(`${wrapper.get('input').attributes('id')}-option-2`)
      }
      finally {
        wrapper.unmount()
      }
    })

    it('keeps the highlight on the same item when entries are removed before it', async () => {
      const { items, combobox, wrapper } = await openOn(2)
      try {
        items.value = names.filter(name => name !== 'أَحْمَد')
        await nextTick()
        expect(combobox.active.value).toBe(1)
        expect(combobox.filtered.value[1]!.item).toBe('خالد')
      }
      finally {
        wrapper.unmount()
      }
    })

    it('clears the highlight when the highlighted item is gone', async () => {
      const { items, combobox, wrapper } = await openOn(1)
      try {
        items.value = names.filter(name => name !== 'إبراهيم')
        await nextTick()
        expect(combobox.active.value).toBeNull()
        expect(wrapper.get('input').attributes('aria-activedescendant')).toBeUndefined()
        // Enter must not commit some other item.
        await wrapper.get('input').trigger('keydown', { key: 'Enter' })
        expect(combobox.open.value).toBe(true)
      }
      finally {
        wrapper.unmount()
      }
    })
  })

  describe('closing', () => {
    async function openList() {
      const onSelect = vi.fn()
      const query = ref('')
      const { combobox, wrapper } = mountCombobox({ items: names, query, onSelect })
      const input = wrapper.get('input')
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(combobox.open.value).toBe(true)
      expect(combobox.active.value).toBe(0)
      return { combobox, wrapper, input, onSelect }
    }

    it('closes on blur and clears the active option', async () => {
      const { combobox, wrapper, input } = await openList()
      try {
        await input.trigger('blur')
        expect(combobox.open.value).toBe(false)
        expect(combobox.active.value).toBeNull()
        expect(input.attributes('aria-expanded')).toBe('false')
        expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
      }
      finally {
        wrapper.unmount()
      }
    })

    it('closes on Tab without trapping the focus move', async () => {
      const { combobox, wrapper, input } = await openList()
      try {
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
        input.element.dispatchEvent(tab)
        expect(tab.defaultPrevented).toBe(false)
        await nextTick()
        expect(combobox.open.value).toBe(false)
        expect(combobox.active.value).toBeNull()
      }
      finally {
        wrapper.unmount()
      }
    })

    it('closes on a press outside, but not inside the input or the listbox', async () => {
      const { combobox, wrapper, input } = await openList()
      try {
        const press = (target: Element) => target.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }))
        press(input.element)
        press(wrapper.get('[role="listbox"]').element)
        press(wrapper.findAll('[role="option"]')[1]!.element)
        expect(combobox.open.value).toBe(true)
        press(document.body)
        await nextTick()
        expect(combobox.open.value).toBe(false)
        expect(combobox.active.value).toBeNull()
      }
      finally {
        wrapper.unmount()
      }
    })

    it('still commits an option click: mousedown keeps focus and the list open', async () => {
      const { combobox, wrapper, onSelect } = await openList()
      try {
        const option = wrapper.findAll('[role="option"]')[2]!
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
        option.element.dispatchEvent(down)
        expect(down.defaultPrevented).toBe(true)
        expect(combobox.open.value).toBe(true)
        await option.trigger('click')
        expect(onSelect).toHaveBeenCalledWith('خالد', 2)
        expect(combobox.open.value).toBe(false)
      }
      finally {
        wrapper.unmount()
      }
    })

    it('stops listening for outside presses after unmount', async () => {
      const { combobox, wrapper } = await openList()
      wrapper.unmount()
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      expect(combobox.open.value).toBe(true)
    })
  })

  it('announces when the query matches nothing, and stays silent while closed', async () => {
    const query = ref('')
    const { combobox, wrapper } = mountCombobox({ items: names, query })
    try {
      expect(combobox.announcement.value).toBe('')
      await wrapper.get('input').setValue('zzz')
      expect(combobox.filtered.value).toHaveLength(0)
      expect(combobox.open.value).toBe(true)
      expect(combobox.announcement.value).toBe('No results')
      expect(wrapper.get('[role="status"]').text()).toBe('No results')
      await wrapper.get('input').trigger('blur')
      expect(wrapper.get('[role="status"]').text()).toBe('')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('announces in the locale option, which wins over the direction scope', async () => {
    const locale = ref('ar')
    const { combobox, wrapper } = mountCombobox({ items: names, query: ref(''), locale })
    try {
      await wrapper.get('input').setValue('خالد')
      expect(combobox.announcement.value).toBe('نتيجة واحدة')
      locale.value = 'en'
      expect(combobox.announcement.value).toBe('\u20681\u2069 result')
    }
    finally {
      wrapper.unmount()
    }
  })
})