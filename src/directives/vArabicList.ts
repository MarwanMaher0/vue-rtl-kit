import type { ObjectDirective } from 'vue'
import type { ListMarkerOptions, ListMarkerStyle, ListMarkerSuffix } from '../listmarkers'
import { counterStyleCss, listMarker } from '../listmarkers'

/** A style name, `{ style, suffix }` options, or nothing for abjad with a hyphen. */
export type ArabicListDirectiveValue = ListMarkerStyle | ListMarkerOptions | undefined

/** Room reserved for the marker: at least two characters, plus the gap before the text. */
const INDENT = '2.5em'
/** Marks the `<span>` that stands in for the marker in browsers without `@counter-style`. */
const MARKER_ATTRIBUTE = 'data-arabic-list-marker'
const STYLE_ATTRIBUTE = 'data-vue-rtl-kit-list-markers'

interface ResolvedOptions {
  style: ListMarkerStyle
  suffix: ListMarkerSuffix
}

interface SheetState {
  sheet: HTMLStyleElement
  names: Set<string>
}

// One stylesheet per document holds every rule the directive has needed.
const sheets = new WeakMap<Document, SheetState>()

function resolve(value: ArabicListDirectiveValue): ResolvedOptions {
  const options = typeof value === 'string' ? { style: value } : value ?? {}
  return { style: options.style ?? 'abjad', suffix: options.suffix ?? '-' }
}

/** Counter style names are reserved: pair `counterStyleCss(name, style, suffix)` with them for SSR. */
function counterStyleName(style: ListMarkerStyle, suffix: ListMarkerSuffix): string {
  const mark = suffix === ')' ? '-paren' : suffix === '.' ? '-period' : suffix === 'none' ? '-none' : ''
  return `vue-rtl-kit-${style}${mark}`
}

function ensureRule(document: Document, style: ListMarkerStyle, suffix: ListMarkerSuffix): string {
  const name = counterStyleName(style, suffix)
  let state = sheets.get(document)
  if (!state) {
    state = { sheet: document.createElement('style'), names: new Set() }
    state.sheet.setAttribute(STYLE_ATTRIBUTE, '')
    sheets.set(document, state)
  }
  if (!state.sheet.isConnected) document.head.appendChild(state.sheet)
  if (!state.names.has(name)) {
    state.sheet.textContent += `${state.names.size ? '\n' : ''}${counterStyleCss(name, style, suffix)}`
    state.names.add(name)
  }
  return name
}

/** The first `start` value; a reversed list without one counts from its length. */
function firstValue(el: HTMLElement, count: number): number {
  const attribute = el.getAttribute('start')
  const start = attribute === null || attribute.trim() === '' ? Number.NaN : Number(attribute)
  if (Number.isInteger(start)) return start
  return el.hasAttribute('reversed') ? count : 1
}

function setMarker(item: HTMLElement, text: string): void {
  const existing = item.firstElementChild
  let marker = existing instanceof HTMLElement && existing.hasAttribute(MARKER_ATTRIBUTE) ? existing : null
  if (!marker) {
    marker = item.ownerDocument.createElement('span')
    marker.setAttribute(MARKER_ATTRIBUTE, '')
    // Hang the marker in the padding, its text against the list item's text.
    marker.style.cssText = 'display: inline-block; min-width: 2em; text-align: end; margin-inline-end: 0.5em; text-indent: 0;'
    item.style.paddingInlineStart = INDENT
    item.style.textIndent = `-${INDENT}`
    item.prepend(marker)
  }
  if (marker.textContent !== text) marker.textContent = text
}

function apply(el: HTMLElement, value: ArabicListDirectiveValue): void {
  if (el.tagName !== 'OL') return
  const { style, suffix } = resolve(value)
  if (typeof CSSCounterStyleRule === 'function') {
    el.style.listStyleType = ensureRule(el.ownerDocument, style, suffix)
    // Markers are drawn in the list's inline-start padding. A reset such as
    // `ol { padding: 0 }` leaves none, which pushes them outside the list.
    if (Number.parseFloat(getComputedStyle(el).paddingInlineStart) === 0) el.style.paddingInlineStart = INDENT
    return
  }

  el.style.listStyleType = 'none'
  const items = [...el.children].filter((child): child is HTMLElement => child.tagName === 'LI')
  const reversed = el.hasAttribute('reversed')
  let counter = firstValue(el, items.length)
  for (const item of items) {
    setMarker(item, listMarker(counter, style, suffix))
    counter += reversed ? -1 : 1
  }
}

/**
 * Number an `<ol>` with Arabic markers: abjad numerals (default), hijai
 * letters, Arabic-Indic or Latin digits, each followed by a hyphen, bracket,
 * dot or nothing. The list keeps its `start` and `reversed` attributes.
 *
 * Browsers with `@counter-style` get a rule and keep native markers. Older
 * Safari gets an explicit marker before each item's text, on the same side.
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
  getSSRProps({ value }) {
    const { style, suffix } = resolve(value)
    return { style: { listStyleType: counterStyleName(style, suffix) } }
  },
}

/** Alias for `app.directive('arabic-list', vArabicList)`. */
export const arabicListDirective: ObjectDirective<HTMLElement, ArabicListDirectiveValue> = vArabicList
