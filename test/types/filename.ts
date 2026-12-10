import type { ComputedRef, Ref } from 'vue'
import { ref } from 'vue'
import { displayFilename, inspectFilename, sanitizeFilename, useFileName } from 'vue-rtl-kit'
import type { FileNameSource, FilenameInfo, SanitizeFilenameOptions, UseFileNameReturn } from 'vue-rtl-kit'

export const info: FilenameInfo = inspectFilename('invoice_\u202Efdp.exe')
export const risky: boolean = info.spoofRisk
export const bytes: number = info.byteLength
const options: SanitizeFilenameOptions = { maxBytes: 255, replacement: '_', keepArabic: true, fallback: 'ملف' }
export const safe: string = sanitizeFilename('تقرير.pdf', options)
export const shown: string = displayFilename('تقرير.pdf')
// @ts-expect-error keepArabic is a boolean.
sanitizeFilename('a.txt', { keepArabic: 'yes' })

const picked: Ref<File | null> = ref(null)
export const fromFile: UseFileNameReturn = useFileName(picked)
export const fromGetter: UseFileNameReturn = useFileName(() => picked.value, () => options)
export const fromString: UseFileNameReturn = useFileName('a.txt', { maxBytes: 64 })
const source: FileNameSource = { name: 'نامه.docx' }
export const fromLike: UseFileNameReturn = useFileName(source)
export const safeName: ComputedRef<string> = fromFile.safeName
export const risk: ComputedRef<boolean> = fromFile.risk
// @ts-expect-error The result is computed and read-only.
fromFile.safeName.value = 'x'
// @ts-expect-error A number is not a file name source.
useFileName(42)
