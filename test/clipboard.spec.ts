// Runs in the happy-dom environment (see environmentMatchGlobs in vitest.config.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyText, sanitizeOnCopy } from '../src/clipboard'

// Keep the Arabic combining marks, Latin punctuation and literal markup; only
// the explicit direction controls should disappear in strip mode.
const raw = 'تَمَّ \u061C\u200E\u200F\u2067\u2068\u2066v1.2\u2069\u2069\u2069 <em>A&B</em>'
const stripped = 'تَمَّ v1.2 <em>A&B</em>'

function select(node: Text, start: number, end: number) {
  const range = document.createRange()
  range.setStart(node, start)
  range.setEnd(node, end)
  const selection = document.getSelection()!
  selection.removeAllRanges()
  selection.addRange(range)
  return selection
}

function copyEvent(target: EventTarget, data: DataTransfer | null = new DataTransfer()) {
  const event = new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: data })
  target.dispatchEvent(event)
  return event
}

// happy-dom provides ClipboardItem, DataTransfer and Selection but does not
// implement execCommand. Stub just that boundary, not the whole document.
function installCopyCommand(copy: () => boolean) {
  const command = vi.fn((_command: string) => copy())
  Object.defineProperty(document, 'execCommand', { configurable: true, value: command })
  return command
}

function expectHtmlText(html: string) {
  const fragment = document.createElement('template')
  fragment.innerHTML = html
  expect(fragment.content.querySelector('span[dir="rtl"]')?.textContent).toBe(stripped)
  expect(fragment.content.querySelector('em')).toBeNull()
}

beforeEach(() => {
  vi.stubGlobal('isSecureContext', true)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, 'execCommand')
  document.getSelection()?.removeAllRanges()
  document.body.replaceChildren()
})

describe('copyText', () => {
  it('strips bidi controls by default before writing plain text', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined)
    await expect(copyText(raw)).resolves.toBe(true)
    expect(writeText.mock.calls).toEqual([[stripped]])
  })

  it('wraps the original text in another FSI/PDI without dropping existing controls', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined)
    const isolated = `\u2068${raw}\u2069`
    await expect(copyText(isolated, { mode: 'isolate' })).resolves.toBe(true)
    expect(writeText.mock.calls).toEqual([[`\u2068${isolated}\u2069`]])
  })

  it('keeps the input unchanged in a plain-only item when writeText is unavailable', async () => {
    const write = vi.fn<Clipboard['write']>().mockResolvedValue(undefined)
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue({ write } as unknown as Clipboard)
    await expect(copyText(raw, { mode: 'keep' })).resolves.toBe(true)
    expect(write).toHaveBeenCalledTimes(1)
    const [items] = write.mock.calls[0]!
    expect(items).toHaveLength(1)
    expect(items[0]!.types).toEqual(['text/plain'])
    expect(await (await items[0]!.getType('text/plain')).text()).toBe(raw)
  })

  it('writes both MIME types in one ClipboardItem and escapes literal markup', async () => {
    const write = vi.spyOn(navigator.clipboard, 'write').mockResolvedValue(undefined)
    await expect(copyText(raw, { html: true })).resolves.toBe(true)
    expect(write).toHaveBeenCalledTimes(1)
    const [items] = write.mock.calls[0]!
    expect(items).toHaveLength(1)
    const item = items[0]!
    expect([...item.types].sort()).toEqual(['text/html', 'text/plain'])
    expect(await (await item.getType('text/plain')).text()).toBe(stripped)
    expectHtmlText(await (await item.getType('text/html')).text())
  })

  it('falls back after writeText rejects and restores the previous focus and document range', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
    const previous = document.body.appendChild(document.createElement('button'))
    const label = previous.appendChild(document.createTextNode('keep this selection'))
    const other = document.body.appendChild(document.createElement('button'))
    previous.focus()
    const selection = select(label, 5, 9)
    const originalDOM = document.body.innerHTML

    let copied: string | undefined
    const command = installCopyCommand(() => {
      const field = document.querySelector('textarea')
      const event = copyEvent(field ?? document.activeElement!)
      copied = event.defaultPrevented
        ? event.clipboardData!.getData('text/plain')
        : field?.value.slice(field.selectionStart, field.selectionEnd) ?? selection.toString()
      // A real legacy copy can disturb both; happy-dom doesn't do so itself.
      other.focus()
      selection.removeAllRanges()
      return true
    })
    await expect(copyText(raw)).resolves.toBe(true)
    expect(write).toHaveBeenCalledWith(stripped)
    expect(command.mock.calls[0]?.[0]).toBe('copy')
    expect(copied).toBe(stripped)
    expect(document.activeElement).toBe(previous)
    expect(selection.rangeCount).toBe(1)
    const restored = selection.getRangeAt(0)
    expect(restored.startContainer).toBe(label)
    expect(restored.endContainer).toBe(label)
    expect([restored.startOffset, restored.endOffset]).toEqual([5, 9])
    expect(document.body.innerHTML).toBe(originalDOM)
  })

  it('preserves the anchor of a backwards document selection', async () => {
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined!)
    const label = document.body.appendChild(document.createTextNode('مرجع الطلب'))
    const selection = document.getSelection()!
    selection.setBaseAndExtent(label, 4, label, 0)
    installCopyCommand(() => {
      selection.removeAllRanges()
      return true
    })
    await expect(copyText(raw)).resolves.toBe(true)
    expect(selection.toString()).toBe('مرجع')
    expect(selection.anchorOffset).toBe(4)
  })

  it.each(['missing ClipboardItem', 'rejected write'])('supplies both flavors via the legacy copy event: %s', async (reason) => {
    const write = vi.spyOn(navigator.clipboard, 'write').mockRejectedValue(new Error('denied'))
    if (reason === 'missing ClipboardItem') vi.stubGlobal('ClipboardItem', undefined)
    const data = new DataTransfer()
    let cancelled = false
    const command = installCopyCommand(() => {
      cancelled = copyEvent(document.querySelector('textarea') ?? document.activeElement!, data).defaultPrevented
      return true
    })
    await expect(copyText(raw, { html: true })).resolves.toBe(true)
    expect(write).toHaveBeenCalledTimes(reason === 'missing ClipboardItem' ? 0 : 1)
    expect(command.mock.calls[0]?.[0]).toBe('copy')
    expect(cancelled).toBe(true)
    expect(data.getData('text/plain')).toBe(stripped)
    expectHtmlText(data.getData('text/html'))
    expect(copyEvent(document.body).defaultPrevented).toBe(false)
  })

  it('does not report rich copy success if the copy event has no writable data', async () => {
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined!)
    installCopyCommand(() => {
      copyEvent(document.activeElement!, null)
      return true
    })
    await expect(copyText(raw, { html: true })).resolves.toBe(false)
  })

  it.each(['returns false', 'throws'])('reports a failed legacy copy that %s and leaves no temporary state', async (outcome) => {
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue(undefined!)
    const previous = document.body.appendChild(document.createElement('input'))
    previous.value = 'keep this'
    previous.focus()
    previous.setSelectionRange(1, 4, 'backward')
    // Form controls still have a caret even when no document Selection is available.
    vi.spyOn(document, 'getSelection').mockReturnValue(null)
    const command = installCopyCommand(() => {
      previous.setSelectionRange(0, 0)
      if (outcome === 'throws') throw new Error('copy unavailable')
      return false
    })
    await expect(copyText(raw, { html: true })).resolves.toBe(false)
    expect(command.mock.calls[0]?.[0]).toBe('copy')
    expect(document.activeElement).toBe(previous)
    expect([previous.selectionStart, previous.selectionEnd, previous.selectionDirection]).toEqual([1, 4, 'backward'])
    expect(Array.from(document.body.children)).toEqual([previous])
    expect(copyEvent(previous).defaultPrevented).toBe(false)
  })
})

describe('sanitizeOnCopy', () => {
  it.each([undefined, 'isolate'] as const)('rewrites only the selected text (%s) until cleanup', (mode) => {
    const el = document.body.appendChild(document.createElement('p'))
    const child = el.appendChild(document.createElement('span'))
    const text = child.appendChild(document.createTextNode(`(${raw})`))
    select(text, 1, text.length - 1)
    const cleanup = sanitizeOnCopy(el, mode)
    try {
      const event = copyEvent(child)
      expect(event.defaultPrevented).toBe(true)
      expect(event.clipboardData!.getData('text/plain')).toBe(mode === 'isolate' ? `\u2068${raw}\u2069` : stripped)
      expect(el.textContent).toBe(`(${raw})`)
    }
    finally {
      cleanup()
    }
    const next = copyEvent(child)
    expect(next.defaultPrevented).toBe(false)
    expect(next.clipboardData!.types).toHaveLength(0)
  })

  it('uses the text field selection and leaves empty, already-handled and password copies alone', () => {
    const el = document.body.appendChild(document.createElement('div'))
    const input = el.appendChild(document.createElement('input'))
    input.value = `(${raw})`
    const cleanup = sanitizeOnCopy(el)
    try {
      input.setSelectionRange(1, 1)
      expect(copyEvent(input).defaultPrevented).toBe(false)
      input.setSelectionRange(1, input.value.length - 1)
      expect(copyEvent(input).clipboardData!.getData('text/plain')).toBe(stripped)

      const existing = new DataTransfer()
      existing.setData('text/plain', 'handled by child')
      input.addEventListener('copy', event => event.preventDefault(), { once: true })
      copyEvent(input, existing)
      expect(existing.getData('text/plain')).toBe('handled by child')

      input.type = 'password'
      input.setSelectionRange(1, input.value.length - 1)
      const event = copyEvent(input)
      expect(event.defaultPrevented).toBe(false)
      expect(event.clipboardData!.types).toHaveLength(0)
    }
    finally {
      cleanup()
    }
  })

  it('does not cancel a copy it cannot rewrite', () => {
    const el = document.body.appendChild(document.createElement('p'))
    const text = el.appendChild(document.createTextNode(raw))
    select(text, 0, text.length)
    const cleanup = sanitizeOnCopy(el)
    try {
      expect(copyEvent(el, null).defaultPrevented).toBe(false)
    }
    finally {
      cleanup()
    }
  })
})
