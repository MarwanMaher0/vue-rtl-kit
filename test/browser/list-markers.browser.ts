import { afterEach, expect, it, vi } from 'vitest'
import { h, withDirectives } from 'vue'
import { mount } from '@vue/test-utils'
import { cdp } from '@vitest/browser/context'
import type { ArabicListDirectiveValue } from '../../src'
import { counterStyleCss, listMarker, toAbjad, vArabicList } from '../../src'
import { attachHost, removeHosts } from './hosts'

/**
 * The DevTools protocol reads this file's layout: the box of an element or
 * its `::marker` or `::before`, the text of native markers and a screenshot of the glyphs.
 */
interface CdpNode {
  nodeName: string
  nodeId: number
  backendNodeId: number
  children?: CdpNode[]
  contentDocument?: CdpNode
  pseudoElements?: { pseudoType: string, backendNodeId: number }[]
}

interface Box { left: number, right: number, top: number, bottom: number }

interface InkCluster { left: number, right: number, top: number, bottom: number }

interface CdpSession {
  send(method: 'DOM.getDocument', params: object): Promise<{ root: CdpNode }>
  send(method: 'DOM.querySelector', params: object): Promise<{ nodeId: number }>
  send(method: 'DOM.describeNode', params: object): Promise<{ node: CdpNode }>
  send(method: 'DOM.getBoxModel', params: object): Promise<{ model: { content: number[] } }>
  send(method: 'Accessibility.queryAXTree', params: object): Promise<{ nodes: { role: { value: string }, name?: { value: string } }[] }>
  send(method: 'Page.captureScreenshot', params: object): Promise<{ data: string }>
}

const RLI = '\u2067'
const PDI = '\u2069'
const MARKER = '[data-arabic-list-marker]'
const SHEET = 'style[data-vue-rtl-kit-list-markers]'
let probeId = 0

function session(): CdpSession {
  return cdp() as unknown as CdpSession
}

function host(dir: 'rtl' | 'ltr') {
  const element = attachHost(document.createElement('section'))
  element.dir = dir
  element.style.cssText = 'inline-size: 320px; margin: 0; padding: 0; border: 0; background: #fff; color: #000; font: 20px/1.4 sans-serif;'
  return element
}

/** An `<ol v-arabic-list="value">` as a render function. */
function list(value: ArabicListDirectiveValue, attrs: Record<string, unknown>, items: string[]) {
  return withDirectives(h('ol', attrs, items.map(text => h('li', text))), [[vArabicList, value]])
}

async function settle(): Promise<void> {
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
}

/** The protocol node of an element inside the test frame. */
async function describe(element: Element): Promise<CdpNode> {
  const attribute = `data-probe-${++probeId}`
  element.setAttribute(attribute, '')
  const cdp = session()
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true })
  const frameDocument = (node: CdpNode): CdpNode | undefined =>
    node.nodeName === 'IFRAME' ? node.contentDocument : node.children?.map(frameDocument).find(Boolean)
  const frame = frameDocument(root)
  expect(frame?.nodeName).toBe('#document')
  try {
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: frame!.nodeId, selector: `[${attribute}]` })
    return (await cdp.send('DOM.describeNode', { nodeId, depth: 0, pierce: true })).node
  }
  finally {
    element.removeAttribute(attribute)
  }
}

function toBox(model: { content: number[] }): Box {
  const [left, top, , , right, bottom] = model.content
  return { left: left!, top: top!, right: right!, bottom: bottom! }
}

/** Content box of an element, or of a pseudo-element the browser draws for it. */
async function box(element: Element, pseudo?: 'marker' | 'before'): Promise<Box> {
  const node = await describe(element)
  const target = pseudo ? node.pseudoElements?.find(candidate => candidate.pseudoType === pseudo) : node
  expect(target).toBeDefined()
  return toBox((await session().send('DOM.getBoxModel', { backendNodeId: target!.backendNodeId })).model)
}

/** The text of every native marker the browser draws for a list, in list order. */
async function markerTexts(list: HTMLElement): Promise<string[]> {
  const node = await describe(list)
  const { nodes } = await session().send('Accessibility.queryAXTree', { backendNodeId: node.backendNodeId })
  return nodes.filter(candidate => candidate.role.value === 'ListMarker').map(candidate => candidate.name?.value ?? '')
}

/** Glyphs drawn inside a box: ink columns joined into clusters, from left to right. */
async function ink(area: Box): Promise<InkCluster[]> {
  const frame = window.frameElement?.getBoundingClientRect() ?? { left: 0, top: 0 }
  const left = frame.left + area.left
  const top = frame.top + area.top
  const { data } = await session().send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: left, y: top, width: area.right - area.left, height: area.bottom - area.top, scale: 1 },
  })
  const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d')!
  context.drawImage(bitmap, 0, 0)
  const { data: pixels, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
  const clusters: InkCluster[] = []
  for (let x = 0; x < width; x++) {
    let min = -1
    let max = -1
    for (let y = 0; y < height; y++) {
      if (pixels[(y * width + x) * 4]! < 128) {
        if (min === -1) min = y
        max = y
      }
    }
    if (min === -1) continue
    const last = clusters.at(-1)
    if (last && last.right === x - 1) {
      last.right = x
      last.top = Math.min(last.top, min)
      last.bottom = Math.max(last.bottom, max)
    }
    else {
      clusters.push({ left: x, right: x, top: min, bottom: max })
    }
  }
  bitmap.close()
  return clusters
}

const height = (cluster: InkCluster) => cluster.bottom - cluster.top + 1

afterEach(() => {
  vi.unstubAllGlobals()
  removeHosts()
})

it('renders native abjad markers on the right of an RTL list with the counter style', async () => {
  const wrapper = mount({
    render: () => list(undefined, { style: 'margin: 0; padding: 0' }, ['البند الأول', 'البند الثاني', 'البند الثالث']),
  }, { attachTo: host('rtl') })
  await settle()
  try {
    const listElement = wrapper.get('ol').element
    // The injected rule is parsed by the browser as a counter style rule.
    const rule = (document.querySelector(SHEET) as HTMLStyleElement).sheet!.cssRules[0]!
    expect(rule).toBeInstanceOf(CSSCounterStyleRule)
    expect((rule as CSSCounterStyleRule).system).toBe('additive')
    expect((rule as CSSCounterStyleRule).additiveSymbols).toContain('1000 "غ"')
    expect(getComputedStyle(listElement).listStyleType).toBe('vue-rtl-kit-abjad')
    // Markers are drawn in the inline-start padding, which the list had not reserved.
    expect(getComputedStyle(listElement).paddingInlineStart).toBe('50px')

    expect(await markerTexts(listElement)).toEqual([`${toAbjad(1)}- `, `${toAbjad(2)}- `, `${toAbjad(3)}- `])
    for (const item of wrapper.findAll('li')) {
      const marker = await box(item.element, 'marker')
      const content = await box(item.element)
      // Right of the item, next to its right edge, where RTL list markers go.
      expect(marker.left).toBeGreaterThanOrEqual(content.right - 0.5)
      expect(marker.right).toBeLessThanOrEqual(content.right + 50)
      expect(marker.top).toBeGreaterThanOrEqual(content.top)
      expect(marker.bottom).toBeLessThanOrEqual(content.bottom)
      // Read right to left: the letter, then the hyphen on its left.
      const glyphs = await ink(marker)
      expect(glyphs).toHaveLength(2)
      expect(height(glyphs[0]!)).toBeLessThan(6)
      expect(height(glyphs[1]!)).toBeGreaterThan(6)
      expect(glyphs[0]!.right).toBeLessThan(glyphs[1]!.left)
    }
    expect(wrapper.find(MARKER).exists()).toBe(false)
  }
  finally {
    wrapper.unmount()
  }
})

it('puts the marker on the left of an LTR list, as the browser does for Latin digits', async () => {
  const wrapper = mount({
    render: () => list(undefined, { style: 'margin: 0; padding-inline-start: 40px' }, ['بند']),
  }, { attachTo: host('ltr') })
  await settle()
  try {
    expect(await markerTexts(wrapper.get('ol').element)).toEqual([`${toAbjad(1)}- `])
    const item = wrapper.get('li').element
    const marker = await box(item, 'marker')
    const content = await box(item)
    expect(marker.right).toBeLessThanOrEqual(content.left + 0.5)
  }
  finally {
    wrapper.unmount()
  }
})

it('uses a rule from counterStyleCss on a plain list, with two hijai letters after 28 and a fallback after 1999', async () => {
  const css = document.createElement('style')
  css.textContent = `${counterStyleCss('plain-hijai', 'hijai', ')')}\n${counterStyleCss('plain-abjad', 'abjad')}`
  document.head.appendChild(css)
  const wrapper = mount({
    render: () => h('div', [
      h('ol', { style: 'margin: 0; padding-inline-start: 3em; list-style-type: plain-hijai' },
        Array.from({ length: 30 }, (_, index) => h('li', `البند ${index + 1}`))),
      h('ol', { start: '1998', style: 'margin: 0; padding-inline-start: 3em; list-style-type: plain-abjad' },
        [1, 2, 3].map(n => h('li', `البند ${n}`))),
    ]),
  }, { attachTo: host('rtl') })
  await settle()
  try {
    const [hijai, abjad] = wrapper.findAll('ol').map(listElement => listElement.element as HTMLElement) as [HTMLElement, HTMLElement]
    const letters = await markerTexts(hijai)
    expect(letters.slice(0, 3)).toEqual(['ا) ', 'ب) ', 'ت) '])
    expect(letters).toHaveLength(30)
    // As in spreadsheets, the 29th marker has two letters.
    expect(letters.slice(27)).toEqual(['ي) ', 'اا) ', 'اب) '])
    // 1998 and 1999 are abjad numerals; 2000 falls back to Arabic-Indic digits.
    // The accessibility name lists a digit marker's weak characters in display order.
    expect((await markerTexts(abjad)).map(name => name.replace(/[\s-]/g, ''))).toEqual([toAbjad(1998), toAbjad(1999), '٢٠٠٠'])
    expect((await markerTexts(abjad))[2]).toContain('-')
  }
  finally {
    wrapper.unmount()
    css.remove()
  }
})

it('draws its own markers outside the item text where @counter-style is unsupported', async () => {
  // Safari 16 and older have no CSSCounterStyleRule.
  vi.stubGlobal('CSSCounterStyleRule', undefined)
  const wrapper = mount({
    render: () => list(undefined, { reversed: '', start: '4', style: 'margin: 0; padding: 0' }, ['أ', 'ب', 'ث']),
  }, { attachTo: host('rtl') })
  await settle()
  try {
    const listElement = wrapper.get('ol').element
    expect(getComputedStyle(listElement).listStyleType).toBe('none')
    const range = document.createRange()
    const items = wrapper.findAll('li').map(item => item.element)
    for (const [index, item] of items.entries()) {
      expect(item.children).toHaveLength(0)
      expect(item.textContent).toBe('أبث'[index])
      expect(item.getAttribute('data-arabic-list-marker')).toBe(listMarker(4 - index, 'abjad'))
      expect(item.getAttribute('data-arabic-list-marker')).toBe(`${RLI}${toAbjad(4 - index)}-${PDI}`)
      // The marker is generated content: it has a box of its own and is not in the item.
      const marker = await box(item, 'before')
      range.selectNodeContents(item)
      const text = range.getBoundingClientRect()
      // The marker hangs in the padding at the inline start: right of the text,
      // on the same line, with the item's text pushed left to make room.
      expect(getComputedStyle(item).direction).toBe('rtl')
      expect(marker.left).toBeGreaterThanOrEqual(text.right - 0.5)
      expect(marker.right).toBeGreaterThan(text.right)
      expect(marker.top).toBeLessThan(text.bottom)
      expect(marker.bottom).toBeGreaterThan(text.top)
      // Read right to left: the letter, then the hyphen on its left.
      const glyphs = await ink(marker)
      expect(height(glyphs.at(-1)!)).toBeGreaterThan(6)
      expect(height(glyphs.at(-2)!)).toBeLessThan(6)
    }
  }
  finally {
    wrapper.unmount()
  }
})

it('keeps the punctuation of a Latin digit marker on its left in RTL, apart from digits in the text', async () => {
  vi.stubGlobal('CSSCounterStyleRule', undefined)
  const wrapper = mount({
    render: () => list('latin', { style: 'margin: 0; padding: 0' }, ['2024 تقرير']),
  }, { attachTo: host('rtl') })
  await settle()
  try {
    const item = wrapper.get('li').element
    expect(item.getAttribute('data-arabic-list-marker')).toBe(`${RLI}1-${PDI}`)
    // The item holds its own text only; the marker is generated content.
    expect(item.childNodes).toHaveLength(1)
    expect(item.textContent).toBe('2024 تقرير')
    const marker = await box(item, 'before')
    // The digits in the text stay on the left of the marker with a gap.
    const range = document.createRange()
    range.setStart(item.firstChild!, 0)
    range.setEnd(item.firstChild!, 4)
    expect(range.getBoundingClientRect().right).toBeLessThanOrEqual(marker.left - 4)
    // Inside the marker: the hyphen is left of the digit, the first glyph read.
    const glyphs = await ink(marker)
    expect(glyphs).toHaveLength(2)
    expect(height(glyphs[0]!)).toBeLessThan(6)
    expect(height(glyphs[1]!)).toBeGreaterThan(6)
  }
  finally {
    wrapper.unmount()
  }
})
