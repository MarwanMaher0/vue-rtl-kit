import type { ObjectDirective } from 'vue'
import type { ListMarkerOptions, ListMarkerStyle, ListMarkerSuffix } from '../listmarkers'
import { counterStyleCss, listMarker } from '../listmarkers'

/** A style name, `{ style, suffix }` options, or nothing for abjad with a hyphen. */
export type ArabicListDirectiveValue = ListMarkerStyle | ListMarkerOptions | undefined

/** Room reserved for the marker: at least two characters, plus the gap before the text. */
const INDENT = '2.5em'
/**
 * Marks an item whose marker the directive draws itself. The marker text is
 * the attribute's value and a stylesheet rule renders it, so it is not part
 * of the item's text content and stays out of copy, paste and find.
 */
const MARKER_ATTRIBUTE = 'data-arabic-list-marker'
const STYLE_ATTRIBUTE = 'data-vue-rtl-kit-list-markers'
/** The marker hangs in the item's indent, its text against the item's text. */
const FALLBACK_RULE = `li[${MARKER_ATTRIBUTE}]::before {
  content: attr(${MARKER_ATTRIBUTE});
  display: inline-block;
  min-width: 2em;
  text-align: end;
  text-indent: 0;
  margin-inline-end: 0.5em;
}
`

interface ResolvedOptions {
  style: ListMarkerStyle
  suffix: ListMarkerSuffix
}

interface SheetState {
  sheet: HTMLStyleElement
  /** Counter style names and the fallback rule already written to the sheet. */
  written: Set<string>
}

/** An element's inline styles as they were before the directive touched them. */
interface InlineState {
  /** The style attribute as it was, or `null` when the element had none. */
  style: string | null
  /** The values of the properties the directive changes. */
  values: string[]
}

type Changed = ['listStyleType', 'paddingInlineStart'] | ['paddingInlineStart', 'textIndent']

/** Reads the properties the directive is about to change. */
function readInline(element: HTMLElement, properties: Changed): InlineState {
  return { style: element.getAttribute('style'), values: properties.map(property => element.style[property]) }
}

// One stylesheet per document holds every rule the directive has needed.
const sheets = new WeakMap<Document, SheetState>()
/** Each list and item keeps its own earlier inline styles until the directive is unbound. */
const lists = new WeakMap<HTMLElement, InlineState>()
const items = new WeakMap<HTMLElement, InlineState>()

function resolve(value: ArabicListDirectiveValue): ResolvedOptions {
  const options = typeof value === 'string' ? { style: value } : value ?? {}
  return { style: options.style ?? 'abjad', suffix: options.suffix ?? '-' }
}

/** Counter style names are reserved: pair `counterStyleCss(name, style, suffix)` with them for SSR. */
function counterStyleName(style: ListMarkerStyle, suffix: ListMarkerSuffix): string {
  const mark = suffix === ')' ? '-paren' : suffix === '.' ? '-period' : suffix === 'none' ? '-none' : ''
  return `vue-rtl-kit-${style}${mark}`
}

/** Writes a rule to the document's sheet unless it is already there. */
function writeRule(document: Document, name: string, css: () => string): void {
  let state = sheets.get(document)
  if (!state) {
    state = { sheet: document.createElement('style'), written: new Set() }
    state.sheet.setAttribute(STYLE_ATTRIBUTE, '')
    sheets.set(document, state)
  }
  if (!state.sheet.isConnected) document.head.appendChild(state.sheet)
  if (!state.written.has(name)) {
    state.sheet.textContent += `${state.written.size ? '\n' : ''}${css()}`
    state.written.add(name)
  }
}

/** The first `start` value; a reversed list without one counts from its length. */
function firstValue(el: HTMLElement, count: number): number {
  const attribute = el.getAttribute('start')
  const start = attribute === null || attribute.trim() === '' ? Number.NaN : Number(attribute)
  if (Number.isInteger(start)) return start
  return el.hasAttribute('reversed') ? count : 1
}

function applyFallback(el: HTMLElement, style: ListMarkerStyle, suffix: ListMarkerSuffix): void {
  writeRule(el.ownerDocument, MARKER_ATTRIBUTE, () => FALLBACK_RULE)
  el.style.listStyleType = 'none'
  const elements = [...el.children].filter((child): child is HTMLElement => child.tagName === 'LI')
  const reversed = el.hasAttribute('reversed')
  let counter = firstValue(el, elements.length)
  for (const item of elements) {
    if (!items.has(item)) items.set(item, readInline(item, ['paddingInlineStart', 'textIndent']))
    // Hang the marker in the padding, its text against the list item's text.
    item.style.paddingInlineStart = INDENT
    item.style.textIndent = `-${INDENT}`
    const text = listMarker(counter, style, suffix)
    if (item.getAttribute(MARKER_ATTRIBUTE) !== text) item.setAttribute(MARKER_ATTRIBUTE, text)
    counter += reversed ? -1 : 1
  }
}

function apply(el: HTMLElement, value: ArabicListDirectiveValue): void {
  if (el.tagName !== 'OL') return
  const { style, suffix } = resolve(value)
  if (!lists.has(el)) lists.set(el, readInline(el, ['listStyleType', 'paddingInlineStart']))
  if (typeof CSSCounterStyleRule === 'function') {
    const name = counterStyleName(style, suffix)
    writeRule(el.ownerDocument, name, () => counterStyleCss(name, style, suffix))
    el.style.listStyleType = name
    // Markers are drawn in the list's inline-start padding. A reset such as
    // `ol { padding: 0 }` leaves none, which pushes them outside the list.
    if (Number.parseFloat(getComputedStyle(el).paddingInlineStart) === 0) el.style.paddingInlineStart = INDENT
    return
  }
  applyFallback(el, style, suffix)
}

/** Puts back the properties the directive changed; other inline styles set since stay. */
function restoreInline(element: HTMLElement, state: InlineState, properties: Changed): void {
  properties.forEach((property, index) => {
    element.style[property] = state.values[index]!
  })
  // The element had no style attribute before, so it is left without one when nothing else remains.
  if (state.style === null && element.style.length === 0) element.removeAttribute('style')
}

/** Puts back what the directive changed on a list and on its items. */
function restore(el: HTMLElement): void {
  if (el.tagName !== 'OL') return
  const state = lists.get(el)
  if (!state) return
  restoreInline(el, state, ['listStyleType', 'paddingInlineStart'])
  lists.delete(el)
  const marked = [...el.children].filter((child): child is HTMLElement => child.tagName === 'LI' && child.hasAttribute(MARKER_ATTRIBUTE))
  for (const item of marked) {
    item.removeAttribute(MARKER_ATTRIBUTE)
    const inline = items.get(item)
    if (!inline) continue
    restoreInline(item, inline, ['paddingInlineStart', 'textIndent'])
    items.delete(item)
  }
}

/**
 * Number an `<ol>` with Arabic markers: abjad numerals (default), hijai
 * letters, Arabic-Indic or Latin digits, each followed by a hyphen, bracket,
 * dot or nothing. The list keeps its `start` and `reversed` attributes.
 *
 * Browsers with `@counter-style` get a rule and keep native markers. Older
 * browsers get a marker drawn before each item's text through a stylesheet
 * rule, on the same side and outside the item's text content.
 * When the list is removed, the styles and markers it set are removed too.
 * During SSR the directive only names the counter style; add the matching
 * `counterStyleCss()` rule to your styles for markers in server HTML.
 */
export const vArabicList: ObjectDirective<HTMLElement, ArabicListDirectiveValue> = {
  mounted(el, { value }) {
    apply(el, value)
  },
  // Runs after the children are patched, so new and reordered items are marked too.
  updated(el, { value }) {
    apply(el, value)
  },
  // Puts back the list's own styles and leaves no marker behind on its items.
  unmounted: restore,
  // Vue 3 calls this hook for element directives, and `unmounted` only for
  // some of them, so the restore runs here first; the second call finds nothing left.
  beforeUnmount: restore,
  getSSRProps({ value }) {
    const { style, suffix } = resolve(value)
    return { style: { listStyleType: counterStyleName(style, suffix) } }
  },
}

/** Alias for `app.directive('arabic-list', vArabicList)`. */
export const arabicListDirective: ObjectDirective<HTMLElement, ArabicListDirectiveValue> = vArabicList
