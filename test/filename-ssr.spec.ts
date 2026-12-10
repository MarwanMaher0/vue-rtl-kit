// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, shallowRef } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders useFileName without a DOM or the File global', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const File = globalThis.File
  // Node 20 ships a File global; hide it to prove the module never needs it.
  Reflect.deleteProperty(globalThis, 'File')
  try {
    const { displayFilename, inspectFilename, sanitizeFilename, useFileName } = await import('../src/filename')
    expect(sanitizeFilename('invoice_\u202Efdp.exe')).toBe('invoice_fdp.exe')
    expect(inspectFilename('CON.txt').reservedOnWindows).toBe(true)
    expect(displayFilename('تقرير.pdf')).toBe('\u2066\u2068تقرير\u2069.pdf\u2069')

    const html = await renderToString(createSSRApp({
      setup() {
        const picked = shallowRef<{ name: string } | null>({ name: 'invoice_\u202Efdp.exe' })
        const { safeName, display, risk } = useFileName(picked)
        return () => h('li', { 'dir': 'rtl', 'data-risk': String(risk.value) }, [h('bdi', display.value), h('span', safeName.value)])
      },
    }))
    expect(html).toBe('<li dir="rtl" data-risk="true"><bdi>\u2066\u2068invoice_fdp\u2069.exe\u2069</bdi><span>invoice_fdp.exe</span></li>')

    const empty = await renderToString(createSSRApp({
      setup() {
        const { safeName, display, risk } = useFileName(null)
        return () => h('p', `${safeName.value}|${display.value}|${risk.value}`)
      },
    }))
    expect(empty).toBe('<p>||false</p>')
  }
  finally {
    if (File) globalThis.File = File
  }
})

it('is exported from the package entry during SSR', async () => {
  const entry = await import('../src')
  expect(typeof entry.useFileName).toBe('function')
  expect(typeof entry.sanitizeFilename).toBe('function')
  expect(typeof entry.inspectFilename).toBe('function')
  expect(typeof entry.displayFilename).toBe('function')
})
