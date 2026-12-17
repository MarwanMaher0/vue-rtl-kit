/**
 * RtlIcon: a decorative wrapper that flips its slot in RTL when the icon
 * name points along the reading direction.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { createRtl, registerMirrorRule, RtlIcon, RtlProvider } from '../src'

const svg = () => h('svg', { viewBox: '0 0 24 24', width: 24, height: 24 }, [h('path', { d: 'M15 6l-6 6 6 6' })])

const FLIPPED = 'display: inline-flex; transform: scaleX(-1);'
const PLAIN = 'display: inline-flex;'

describe('RtlIcon', () => {
  it('renders a hidden span around the slot and flips a directional icon in RTL', () => {
    const wrapper = mount(RtlIcon, { props: { name: 'arrow-left', dir: 'rtl' }, slots: { default: svg } })
    expect(wrapper.element.tagName).toBe('SPAN')
    expect(wrapper.attributes()).toEqual({ 'aria-hidden': 'true', style: FLIPPED })
    expect(wrapper.html()).toBe(
      `<span aria-hidden="true" style="${FLIPPED}"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M15 6l-6 6 6 6"></path></svg></span>`,
    )
  })

  it('leaves the same icon alone in LTR', () => {
    const wrapper = mount(RtlIcon, { props: { name: 'arrow-left', dir: 'ltr' }, slots: { default: svg } })
    expect(wrapper.attributes()).toEqual({ 'aria-hidden': 'true', style: PLAIN })
    expect(wrapper.find('svg').exists()).toBe(true)
  })

  it('never flips a neutral or unknown icon', () => {
    for (const name of ['clock', 'play', 'logo-github', 'check', 'number-1', 'copyright', 'home', '']) {
      for (const dir of ['rtl', 'ltr'] as const) {
        const wrapper = mount(RtlIcon, { props: { name, dir }, slots: { default: svg } })
        expect({ name, dir, style: wrapper.attributes('style') }).toEqual({ name, dir, style: PLAIN })
      }
    }
  })

  it('follows prop changes', async () => {
    const wrapper = mount(RtlIcon, { props: { name: 'chevron-right', dir: 'rtl' }, slots: { default: svg } })
    expect(wrapper.attributes('style')).toBe(FLIPPED)
    await wrapper.setProps({ dir: 'ltr' })
    expect(wrapper.attributes('style')).toBe(PLAIN)
    await wrapper.setProps({ dir: 'rtl', name: 'clock' })
    expect(wrapper.attributes('style')).toBe(PLAIN)
    await wrapper.setProps({ name: 'mdi:chevron-left' })
    expect(wrapper.attributes('style')).toBe(FLIPPED)
  })

  it('applies the mirror prop as an explicit override', async () => {
    const wrapper = mount(RtlIcon, { props: { name: 'clock', dir: 'rtl', mirror: true }, slots: { default: svg } })
    expect(wrapper.attributes('style')).toBe(FLIPPED)
    await wrapper.setProps({ mirror: false })
    expect(wrapper.attributes('style')).toBe(PLAIN)
    await wrapper.setProps({ mirror: undefined, name: 'arrow-left' })
    expect(wrapper.attributes('style')).toBe(FLIPPED)
    await wrapper.setProps({ mirror: false })
    expect(wrapper.attributes('style')).toBe(PLAIN)
    // The override marks the icon as directional; it does not flip it in LTR.
    await wrapper.setProps({ mirror: true, dir: 'ltr' })
    expect(wrapper.attributes('style')).toBe(PLAIN)
  })

  it('treats a bare mirror attribute as true and an omitted one as "look the name up"', () => {
    const Host = defineComponent({
      components: { RtlIcon },
      template: '<RtlIcon dir="rtl" mirror data-id="bare">x</RtlIcon><RtlIcon dir="rtl" name="clock" data-id="omitted">x</RtlIcon><RtlIcon dir="rtl" name="arrow-left" :mirror="false" data-id="off">x</RtlIcon>',
    })
    const wrapper = mount(Host)
    expect(wrapper.get('[data-id="bare"]').attributes('style')).toBe(FLIPPED)
    expect(wrapper.get('[data-id="omitted"]').attributes('style')).toBe(PLAIN)
    expect(wrapper.get('[data-id="off"]').attributes('style')).toBe(PLAIN)
  })

  it('reads the direction from createRtl() when dir is omitted, and follows it', async () => {
    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar', syncDocument: false })
    const wrapper = mount(RtlIcon, { props: { name: 'arrow-left' }, slots: { default: svg }, global: { plugins: [rtl] } })
    try {
      expect(wrapper.attributes('style')).toBe(FLIPPED)
      rtl.setLocale('en')
      await nextTick()
      expect(wrapper.attributes('style')).toBe(PLAIN)
      await wrapper.setProps({ dir: 'rtl' })
      expect(wrapper.attributes('style')).toBe(FLIPPED)
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('reads the nearest <RtlProvider>, and is left-to-right without any scope', () => {
    const rtl = createRtl({ defaultLocale: 'ar', syncDocument: false })
    const Host = defineComponent({
      render: () => [
        h(RtlIcon, { name: 'reply', 'data-id': 'page' }, svg),
        h(RtlProvider, { dir: 'ltr' }, () => h(RtlIcon, { name: 'reply', 'data-id': 'island' }, svg)),
      ],
    })
    const wrapper = mount(Host, { global: { plugins: [rtl] } })
    const detached = mount(RtlIcon, { props: { name: 'reply' }, slots: { default: svg } })
    try {
      expect(wrapper.get('[data-id="page"]').attributes('style')).toBe(FLIPPED)
      expect(wrapper.get('[data-id="island"]').attributes('style')).toBe(PLAIN)
      expect(detached.attributes('style')).toBe(PLAIN)
    }
    finally {
      wrapper.unmount()
      detached.unmount()
      rtl.dispose()
    }
  })

  it('renders an empty span without a slot and passes any slot content through', () => {
    expect(mount(RtlIcon, { props: { name: 'undo', dir: 'rtl' } }).html()).toBe(`<span aria-hidden="true" style="${FLIPPED}"></span>`)
    const wrapper = mount(RtlIcon, {
      props: { name: 'undo', dir: 'rtl' },
      slots: { default: () => [h('i', { class: 'mdi mdi-undo' }), h('b', 'x')] },
    })
    expect(wrapper.element.children).toHaveLength(2)
    expect(wrapper.get('i').classes()).toEqual(['mdi', 'mdi-undo'])
  })

  it('renders slot strings as text, never as HTML', async () => {
    const wrapper = mount(RtlIcon, { props: { name: '<img src=x onerror=alert(1)>', dir: 'rtl' }, slots: { default: () => '<b>bold</b>' } })
    expect(wrapper.element.children).toHaveLength(0)
    expect(wrapper.text()).toBe('<b>bold</b>')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.html()).not.toContain('onerror')
    const source = await readFile(resolve(process.cwd(), 'src/components/RtlIcon.ts'), 'utf8')
    expect(source).not.toMatch(/v-html|innerHTML|outerHTML|insertAdjacentHTML/)
  })

  it('merges fallthrough attributes onto the span', () => {
    const wrapper = mount(RtlIcon, {
      props: { name: 'arrow-left', dir: 'rtl' },
      attrs: { class: 'icon', style: 'color: red;', 'data-test': 'back', title: 'Back' },
      slots: { default: svg },
    })
    expect(wrapper.classes()).toEqual(['icon'])
    expect(wrapper.attributes('data-test')).toBe('back')
    expect(wrapper.attributes('title')).toBe('Back')
    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(wrapper.attributes('dir')).toBeUndefined()
    expect(wrapper.attributes('style')).toBe(`${FLIPPED} color: red;`)
  })

  it('follows a registered rule', () => {
    const dispose = registerMirrorRule('app-bike', true)
    try {
      expect(mount(RtlIcon, { props: { name: 'app-bike', dir: 'rtl' } }).attributes('style')).toBe(FLIPPED)
    }
    finally {
      dispose()
    }
    expect(mount(RtlIcon, { props: { name: 'app-bike', dir: 'rtl' } }).attributes('style')).toBe(PLAIN)
  })

  it('warns about a dir that is not rtl or ltr and does not flip', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const wrapper = mount(RtlIcon, { props: { name: 'arrow-left', dir: 'auto' as 'ltr' } })
      expect(wrapper.attributes('style')).toBe(PLAIN)
      expect(warn).toHaveBeenCalled()
      expect(String(warn.mock.calls[0]?.[0])).toContain('Invalid prop')
    }
    finally {
      warn.mockRestore()
    }
  })
})
