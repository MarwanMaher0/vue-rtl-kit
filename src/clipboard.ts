import { detectDirection, FSI, PDI, stripBidiControls } from './bidi'

export type CopyMode = 'strip' | 'keep' | 'isolate'

export interface CopyTextOptions {
  /** Remove display-only bidi controls by default. */
  mode?: CopyMode
  /** Include a direction-tagged text/html representation alongside text/plain. */
  html?: boolean
}

function prepareText(text: string, mode?: CopyMode): string {
  if (mode === 'keep') return text
  if (mode === 'isolate') return FSI + text + PDI
  return stripBidiControls(text)
}

const plainType = 'text/plain'
const htmlType = 'text/html'
type Flavours = { [plainType]: string, [htmlType]?: string }

/** Save range endpoints (including backwards selections), or all ranges in a multiselection. */
function saveSelection(selection: Selection | null): (() => void) | undefined {
  if (!selection) return
  const ranges = Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange())
  const first = ranges[0]
  if (ranges.length === 1 && first && selection.extend
    && selection.anchorNode === first.endContainer && selection.anchorOffset === first.endOffset) {
    return () => {
      selection.collapse(first.endContainer, first.endOffset)
      selection.extend(first.startContainer, first.startOffset)
    }
  }
  return () => {
    selection.removeAllRanges()
    for (const range of ranges) selection.addRange(range)
  }
}

/** execCommand changes both focus and the selection, even when copying fails. */
function legacyCopy(flavours: Flavours): boolean {
  if (typeof document === 'undefined' || !document.execCommand || !document.body) return false

  const active = document.activeElement as HTMLInputElement | null
  const start = active?.selectionStart
  const end = active?.selectionEnd
  const direction = active?.selectionDirection
  const restoreSelection = saveSelection(document.getSelection())

  const field = document.createElement('textarea')
  field.readOnly = true
  field.style.cssText = 'position:fixed;top:0;opacity:0;pointer-events:none'
  field.value = flavours[plainType]
  // Plain text can also be copied by the command's default action. For rich
  // text, report success only if we actually supplied the second flavour.
  let complete = !flavours[htmlType]
  field.addEventListener('copy', event => {
    if (!event.clipboardData) return
    for (const [type, value] of Object.entries(flavours)) event.clipboardData.setData(type, value)
    event.preventDefault()
    complete = true
  })
  try {
    document.body.appendChild(field)
    field.focus({ preventScroll: true })
    field.select()
    return document.execCommand('copy') && complete
  } finally {
    field.remove()
    active?.focus?.({ preventScroll: true })
    restoreSelection?.()
    if (start != null && end != null) active!.setSelectionRange(start, end, direction ?? undefined)
  }
}

async function write(flavours: Flavours): Promise<boolean> {
  try {
    const clipboard = navigator.clipboard
    if (!flavours[htmlType] && clipboard.writeText) await clipboard.writeText(flavours[plainType])
    else {
      const data: Record<string, Blob> = {}
      for (const [type, value] of Object.entries(flavours)) data[type] = new Blob([value], { type })
      await clipboard.write([new ClipboardItem(data)])
    }
    return true
  } catch {
    // Older browsers, insecure contexts and denied clipboard permissions.
    try {
      return legacyCopy(flavours)
    } catch {
      return false
    }
  }
}

/** @internal Plain-only entry for v-copy; no HTML encoder or direction detection. */
export function copyPlainText(text: string, mode?: CopyMode): Promise<boolean> {
  return write({ [plainType]: prepareText(text, mode) })
}

/** Copy logical text, optionally with a rich-text flavour. Resolves false on failure. */
export async function copyText(text: string, options?: CopyTextOptions): Promise<boolean> {
  if (typeof text !== 'string') return false
  if (!options?.html) return copyPlainText(text, options?.mode)
  const plain = prepareText(text, options.mode)
  const escaped = plain.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return write({ [plainType]: plain, [htmlType]: `<span dir="${detectDirection(plain)}">${escaped}</span>` })
}

/** Rewrite a native copy within el without changing the displayed text. Returns an unsubscribe function. */
export function sanitizeOnCopy(el: HTMLElement, mode?: CopyMode): () => void {
  function onCopy(event: ClipboardEvent): void {
    if (!event.clipboardData || event.defaultPrevented) return
    const target = event.target as HTMLInputElement | null
    // Text controls have their own selection (not exposed by document.getSelection in all browsers).
    if (target?.type === 'password') return
    const text = target?.selectionStart != null && target.selectionEnd != null
      ? target.value.slice(target.selectionStart, target.selectionEnd)
      : el.ownerDocument.getSelection()?.toString()
    if (!text) return
    event.clipboardData.setData(plainType, prepareText(text, mode))
    event.preventDefault()
  }
  el.addEventListener('copy', onCopy)
  return () => el.removeEventListener('copy', onCopy)
}
