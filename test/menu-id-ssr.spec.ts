import { renderToString } from '@vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { MenuList } from '../src'

const items = [{ label: 'New' }, { label: 'More', children: [{ label: 'Sub' }] }]

async function render(count: number): Promise<string> {
  const app = createSSRApp({ render: () => h('div', Array.from({ length: count }, () => h(MenuList, { items }))) })
  return renderToString(app)
}

const ids = (html: string): string[] => [...html.matchAll(/\sid="(rtl-menu-[^"]*)"/g)].map(match => match[1]!)
const triggerIds = (html: string): string[] => [...html.matchAll(/aria-controls="(rtl-menu-[^"]*)"/g)].map(match => match[1]!)

describe('menu ids across apps (long-lived server)', () => {
  it('start from the same id in every app, so server and client markup match', async () => {
    const first = await render(3)
    const second = await render(3)
    const third = await render(1)
    const all = (html: string): string[] => [...ids(html), ...triggerIds(html)]
    expect(all(first).length).toBeGreaterThan(0)
    expect(all(second)).toEqual(all(first))
    expect(all(third).every(id => id.startsWith('rtl-menu-1'))).toBe(true)
  })
})
