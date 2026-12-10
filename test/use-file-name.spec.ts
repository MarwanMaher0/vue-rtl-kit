/**
 * useFileName: the safe name, display text and spoofing risk of a file picked
 * in a file input or dropped on a drop zone.
 *
 * Covers File objects from an input and a drop event, plain strings, getters,
 * clearing the selection, reactive options, read-only computed refs, and use
 * inside and outside a component.
 */
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, effectScope, h, isReadonly, isRef, nextTick, reactive, ref, shallowRef } from 'vue'
import { FSI, LRI, PDI, displayFilename, inspectFilename, sanitizeFilename, useFileName } from '../src'
import type { FileNameSource, SanitizeFilenameOptions } from '../src'

const RLO = '\u202E'

const file = (name: string): File => new File(['data'], name, { type: 'application/octet-stream' })

describe('useFileName with File objects', () => {
  it('follows a File in a ref, like a file input', () => {
    const picked = shallowRef<File | null>(null)
    const { name, safeName, display, risk, info } = useFileName(picked)
    expect(name.value).toBe('')
    expect(safeName.value).toBe('')
    expect(display.value).toBe('')
    expect(risk.value).toBe(false)
    expect(info.value).toMatchObject({ base: '', ext: '', byteLength: 0 })

    picked.value = file(`invoice_${RLO}fdp.exe`)
    expect(name.value).toBe(`invoice_${RLO}fdp.exe`)
    expect(safeName.value).toBe('invoice_fdp.exe')
    expect(display.value).toBe(`${LRI}${FSI}invoice_fdp${PDI}.exe${PDI}`)
    expect(risk.value).toBe(true)
    expect(info.value).toEqual(inspectFilename(`invoice_${RLO}fdp.exe`))

    picked.value = file('تقرير المبيعات.pdf')
    expect(safeName.value).toBe('تقرير المبيعات.pdf')
    expect(display.value).toBe(`${LRI}${FSI}تقرير المبيعات${PDI}.pdf${PDI}`)
    expect(risk.value).toBe(false)

    picked.value = null
    expect(safeName.value).toBe('')
    expect(display.value).toBe('')
    expect(risk.value).toBe(false)
  })

  it('reads the files of a drop event through a getter', () => {
    const dropped = ref<File[]>([])
    const { safeName, risk } = useFileName(() => dropped.value[0])
    expect(safeName.value).toBe('')
    dropped.value = [file('CON.txt'), file('second.txt')]
    expect(safeName.value).toBe('_CON.txt')
    expect(risk.value).toBe(false)
    dropped.value = [file(`صورة${RLO}gpj.scr`)]
    expect(safeName.value).toBe('صورةgpj.scr')
    expect(risk.value).toBe(true)
  })

  it('cuts Arabic names by bytes and normalizes NFD names from macOS', () => {
    const picked = shallowRef<File>(file(`${'ب'.repeat(200)}.pdf`))
    const { safeName } = useFileName(picked, { maxBytes: 50 })
    expect(safeName.value).toBe(`${'ب'.repeat(23)}.pdf`)
    expect(new TextEncoder().encode(safeName.value).length).toBeLessThanOrEqual(50)
    picked.value = file('أسئلة.pdf'.normalize('NFD'))
    expect(safeName.value).toBe('أسئلة.pdf')
  })

  it('accepts File-like objects and ignores values without a string name', () => {
    const source = ref<FileNameSource>({ name: 'نامه.docx' })
    const { safeName } = useFileName(source)
    expect(safeName.value).toBe('نامه.docx')
    source.value = { name: 42 } as unknown as FileNameSource
    expect(safeName.value).toBe('')
    source.value = undefined
    expect(safeName.value).toBe('')
  })
})

describe('useFileName with names and options', () => {
  it('accepts a plain string and a ref of strings', () => {
    expect(useFileName('a/b.txt').safeName.value).toBe('a_b.txt')
    const typed = ref('report.pdf.')
    const { safeName, display } = useFileName(typed)
    expect(safeName.value).toBe('report.pdf')
    expect(display.value).toBe(displayFilename('report.pdf.'))
    typed.value = ''
    expect(safeName.value).toBe('')
  })

  it('follows reactive options', () => {
    const options = reactive<SanitizeFilenameOptions>({ replacement: '_' })
    const { safeName } = useFileName('تقرير: ٢٠٢٤.pdf', () => ({ ...options }))
    expect(safeName.value).toBe('تقرير_ ٢٠٢٤.pdf')
    options.replacement = '-'
    expect(safeName.value).toBe('تقرير- ٢٠٢٤.pdf')
    options.keepArabic = false
    expect(safeName.value).toBe(sanitizeFilename('تقرير: ٢٠٢٤.pdf', { replacement: '-', keepArabic: false }))
    expect(safeName.value).toBe('-- 2024.pdf')
  })

  it('returns read-only computed refs', () => {
    const result = useFileName('a.txt')
    for (const key of ['name', 'safeName', 'display', 'risk', 'info'] as const) {
      expect(isRef(result[key])).toBe(true)
      expect(isReadonly(result[key])).toBe(true)
    }
  })
})

describe('useFileName in components and scopes', () => {
  it('renders the display name and the warning in a component', async () => {
    const picked = shallowRef<File | null>(file('photo.jpg'))
    const Comp = defineComponent({
      setup() {
        const { display, risk, safeName } = useFileName(picked)
        return () => h('li', { 'dir': 'rtl', 'data-safe': safeName.value }, [display.value, risk.value ? h('strong', '!') : null])
      },
    })
    const wrapper = mount(Comp)
    expect(wrapper.text()).toBe(displayFilename('photo.jpg'))
    expect(wrapper.find('strong').exists()).toBe(false)

    picked.value = file(`photo${RLO}gpj.exe`)
    await nextTick()
    expect(wrapper.attributes('data-safe')).toBe('photogpj.exe')
    expect(wrapper.find('strong').exists()).toBe(true)
    wrapper.unmount()
  })

  it('works in a standalone effect scope', () => {
    const scope = effectScope()
    const picked = shallowRef<File | null>(file('LPT1'))
    const result = scope.run(() => useFileName(picked))!
    expect(result.safeName.value).toBe('_LPT1')
    expect(result.info.value.reservedOnWindows).toBe(true)
    scope.stop()
  })
})
