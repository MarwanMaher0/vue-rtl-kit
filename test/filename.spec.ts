import { describe, expect, it } from 'vitest'
import { FSI, LRI, LRM, PDI, RLM, stripBidiControls } from '../src/bidi'
import { displayFilename, inspectFilename, sanitizeFilename } from '../src/filename'

const RLO = '\u202E'
const LRO = '\u202D'
const RLI = '\u2067'
const ALM = '\u061C'
const ZWNJ = '\u200C'

const bytes = (text: string): number => new TextEncoder().encode(text).length

/** Every name Windows refuses, before any extension. */
const RESERVED = [
  'CON', 'PRN', 'AUX', 'NUL',
  ...Array.from({ length: 10 }, (_, digit) => `COM${digit}`),
  ...Array.from({ length: 10 }, (_, digit) => `LPT${digit}`),
  'COM¹', 'COM²', 'COM³', 'LPT¹', 'LPT²', 'LPT³',
  'CONIN$', 'CONOUT$',
]

/** No bidi controls, no controls, none of the forbidden characters, no trailing dot or space, NFC. */
function expectSafe(name: string, maxBytes = 255): void {
  expect(name).not.toBe('')
  expect(stripBidiControls(name)).toBe(name)
  expect(name).not.toMatch(/[\p{Cc}<>:"/\\|?*]/u)
  expect(name).not.toMatch(/[. ]$/)
  expect(name).not.toMatch(/^[. ]/)
  expect(name.normalize('NFC')).toBe(name)
  expect(inspectFilename(name).reservedOnWindows).toBe(false)
  expect(bytes(name)).toBeLessThanOrEqual(maxBytes)
  // No half of a surrogate pair left behind.
  expect(name).not.toMatch(/\p{Cs}/u)
}

describe('inspectFilename', () => {
  it('reports the real extension of a right-to-left override spoof', () => {
    const name = `invoice_${RLO}fdp.exe`
    expect(inspectFilename(name)).toEqual({
      base: `invoice_${RLO}fdp`,
      ext: 'exe',
      hasBidiOverride: true,
      hasControlChars: false,
      reservedOnWindows: false,
      byteLength: bytes(name),
      spoofRisk: true,
    })
  })

  it.each([
    ['U+202E RLO', `photo_${RLO}gpj.scr`],
    ['U+202D LRO', `${LRO}تقرير.exe`],
    ['U+202A LRE', 'doc\u202Afdp.bat'],
    ['U+202B RLE', 'doc\u202Bfdp.bat'],
    ['U+202C PDF', 'doc\u202Cfdp.bat'],
    ['U+2066 LRI', `${LRI}payment.exe`],
    ['U+2067 RLI', `${RLI}fdp.exe`],
    ['U+2068 FSI', `cv${FSI}xcod.exe`],
    ['U+2069 PDI', `cv${PDI}.exe`],
    ['LRM', `report${LRM}.pdf`],
    ['RLM', `${RLM}تقرير.pdf`],
    ['ALM', `ملف${ALM}.pdf`],
  ])('flags %s as a bidi control and a spoofing risk', (_, name) => {
    const info = inspectFilename(name)
    expect(info.hasBidiOverride).toBe(true)
    expect(info.spoofRisk).toBe(true)
    expect(info.hasControlChars).toBe(false)
  })

  it('keeps the bidi controls inside base and ext, as given', () => {
    expect(inspectFilename(`a.ex${RLO}e`)).toMatchObject({ base: 'a', ext: `ex${RLO}e`, spoofRisk: true })
  })

  it('treats plain Arabic, Persian and Latin names as safe', () => {
    for (const name of ['تقرير.pdf', 'فاتورة-٢٠٢٤.xlsx', `نامه${ZWNJ}ی اداری.docx`, 'گزارش.pdf', 'report.pdf', 'report 2024.final.pdf', 'صورة 😀.png']) {
      expect({ name, risk: inspectFilename(name).spoofRisk }).toEqual({ name, risk: false })
      expect(inspectFilename(name).hasBidiOverride).toBe(false)
      expect(inspectFilename(name).hasControlChars).toBe(false)
    }
  })

  it('flags names whose mixed scripts can move the visible extension', () => {
    // In an RTL list this is drawn as 'exe.ريرقت.pdf'.
    expect(inspectFilename('pdf.تقرير.exe').spoofRisk).toBe(true)
    expect(inspectFilename('invoice تقرير.exe').spoofRisk).toBe(true)
    // A right-to-left extension next to Latin text.
    expect(inspectFilename('photo.jpg.ملف').spoofRisk).toBe(true)
    // A Cyrillic er in a Latin-looking extension.
    expect(inspectFilename('scan.\u0440df').spoofRisk).toBe(true)
    // Arabic base, Latin extension is the normal case.
    expect(inspectFilename('تقرير.pdf').spoofRisk).toBe(false)
    // Right-to-left extension with a right-to-left base only.
    expect(inspectFilename('تقرير.ملف').spoofRisk).toBe(false)
  })

  it('splits at the last dot and ignores leading dots', () => {
    expect(inspectFilename('archive.tar.gz')).toMatchObject({ base: 'archive.tar', ext: 'gz' })
    expect(inspectFilename('.env')).toMatchObject({ base: '.env', ext: '' })
    expect(inspectFilename('..env')).toMatchObject({ base: '..env', ext: '' })
    expect(inspectFilename('.config.json')).toMatchObject({ base: '.config', ext: 'json' })
    expect(inspectFilename('README')).toMatchObject({ base: 'README', ext: '' })
    expect(inspectFilename('تقرير.PDF')).toMatchObject({ base: 'تقرير', ext: 'PDF' })
  })

  it('drops trailing dots and spaces before splitting, as Windows does', () => {
    expect(inspectFilename('evil.exe.')).toMatchObject({ base: 'evil', ext: 'exe' })
    expect(inspectFilename('evil.exe . .')).toMatchObject({ base: 'evil', ext: 'exe' })
    expect(inspectFilename('notes ')).toMatchObject({ base: 'notes', ext: '' })
  })

  it('handles empty, dot-only and non-string input', () => {
    for (const name of ['', '.', '..', '...', ' . ']) {
      expect(inspectFilename(name)).toMatchObject({ base: '', ext: '', spoofRisk: false, reservedOnWindows: false })
    }
    expect(inspectFilename(undefined as unknown as string)).toMatchObject({ base: '', byteLength: 0 })
    expect(inspectFilename(null as unknown as string)).toMatchObject({ base: '', byteLength: 0 })
    expect(inspectFilename(42 as unknown as string)).toMatchObject({ base: '42', byteLength: 2 })
  })

  it('reports control and invisible characters', () => {
    expect(inspectFilename('a\u0000b.txt').hasControlChars).toBe(true)
    expect(inspectFilename('a\nb.txt').hasControlChars).toBe(true)
    expect(inspectFilename('a\u0085b.txt').hasControlChars).toBe(true)
    expect(inspectFilename('a\u200Bb.txt').hasControlChars).toBe(true)
    expect(inspectFilename('\uFEFFa.txt').hasControlChars).toBe(true)
    expect(inspectFilename(`می${ZWNJ}خواهم.txt`).hasControlChars).toBe(false)
    expect(inspectFilename('👨\u200D👩\u200D👧.png').hasControlChars).toBe(false)
  })

  it('counts UTF-8 bytes like TextEncoder', () => {
    for (const name of ['abc', 'تقرير.pdf', 'مُحَمَّد', 'گزارش', '😀.png', '👨‍👩‍👧‍👦', 'é', 'e\u0301', '中文.txt', '\uD800x']) {
      expect({ name, length: inspectFilename(name).byteLength }).toEqual({ name, length: bytes(name) })
    }
  })

  it.each(RESERVED)('reports %s as reserved on Windows with and without an extension', (device) => {
    for (const name of [device, device.toLowerCase(), `${device}.txt`, `${device}.tar.gz`, `${device} .txt`, `${device} `]) {
      expect({ name, reserved: inspectFilename(name).reservedOnWindows }).toEqual({ name, reserved: true })
    }
    for (const name of [`${device}x`, `x${device}`, `${device}_.txt`, `_${device}`]) {
      expect({ name, reserved: inspectFilename(name).reservedOnWindows }).toEqual({ name, reserved: false })
    }
  })

  it('does not reserve near misses', () => {
    for (const name of ['CONSOLE.txt', 'COM10', 'LPT', 'NULL.md', 'auxiliary.txt', 'COM⁴', 'con-tract.pdf']) {
      expect({ name, reserved: inspectFilename(name).reservedOnWindows }).toEqual({ name, reserved: false })
    }
  })
})

describe('sanitizeFilename', () => {
  it('removes every bidi control so the real extension is visible', () => {
    expect(sanitizeFilename(`invoice_${RLO}fdp.exe`)).toBe('invoice_fdp.exe')
    expect(sanitizeFilename(`${LRO}photo${PDI}.jpg`)).toBe('photo.jpg')
    expect(sanitizeFilename(`${LRI}${RLI}${FSI}cv${PDI}.pdf`)).toBe('cv.pdf')
    expect(sanitizeFilename(`${RLM}تقرير${LRM}.pdf`)).toBe('تقرير.pdf')
    expect(sanitizeFilename(`ملف${ALM}.pdf`)).toBe('ملف.pdf')
    for (const name of [`a${RLO}b.exe`, `${LRO}x.pdf`, `y${LRI}.png`, `${RLI}z.doc`, `w${FSI}.txt`, `v${PDI}.txt`, `u${LRM}.txt`, `t${RLM}.txt`]) {
      expect(inspectFilename(sanitizeFilename(name)).hasBidiOverride).toBe(false)
    }
  })

  it('keeps Arabic and Persian letters, tashkeel, ZWNJ and Arabic-Indic digits', () => {
    expect(sanitizeFilename('تقرير المبيعات ٢٠٢٤.pdf')).toBe('تقرير المبيعات ٢٠٢٤.pdf')
    expect(sanitizeFilename('مُحَمَّد.docx')).toBe('مُحَمَّد.docx')
    expect(sanitizeFilename(`نامه${ZWNJ}ی اداری ۱۴۰۳.docx`)).toBe(`نامه${ZWNJ}ی اداری ۱۴۰۳.docx`)
    expect(sanitizeFilename('گزارش پژوهش.pdf')).toBe('گزارش پژوهش.pdf')
    expect(sanitizeFilename('שלום.txt')).toBe('שלום.txt')
    expect(sanitizeFilename('Ελληνικά 中文 русский.txt')).toBe('Ελληνικά 中文 русский.txt')
  })

  it('keeps emoji, including ZWJ sequences, flags and skin tones', () => {
    expect(sanitizeFilename('صور العائلة 👨‍👩‍👧‍👦.zip')).toBe('صور العائلة 👨‍👩‍👧‍👦.zip')
    expect(sanitizeFilename('🇸🇦 رحلة 👍🏽.jpg')).toBe('🇸🇦 رحلة 👍🏽.jpg')
  })

  it('replaces path separators and characters illegal on Windows, macOS and Linux', () => {
    expect(sanitizeFilename('../../etc/passwd')).toBe('_.._etc_passwd')
    expect(sanitizeFilename('..\\..\\windows\\system32')).toBe('_.._windows_system32')
    expect(sanitizeFilename('تقرير: الربع الأول؟.pdf')).toBe('تقرير_ الربع الأول؟.pdf')
    expect(sanitizeFilename('a<b>c:d"e/f\\g|h?i*j.txt')).toBe('a_b_c_d_e_f_g_h_i_j.txt')
    expect(sanitizeFilename('what?*.txt')).toBe('what_.txt')
    expect(sanitizeFilename('a/b.txt', { replacement: '-' })).toBe('a-b.txt')
    expect(sanitizeFilename('a/b.txt', { replacement: '' })).toBe('ab.txt')
    // The replacement is sanitized too.
    expect(sanitizeFilename('a/b.txt', { replacement: `/${RLO}\u0000` })).toBe('ab.txt')
    expect(sanitizeFilename('a/b.txt', { replacement: ' - ' })).toBe('a - b.txt')
  })

  it('removes control and invisible characters, and folds whitespace', () => {
    expect(sanitizeFilename('a\u0000b\u0007c\u007F\u0085.txt')).toBe('abc.txt')
    expect(sanitizeFilename('line\none\ttwo.txt')).toBe('line one two.txt')
    expect(sanitizeFilename('zero\u200Bwidth\uFEFF\u00AD\u2060.txt')).toBe('zerowidth.txt')
    expect(sanitizeFilename('photo.jpg                    .exe')).toBe('photo.jpg .exe')
    expect(sanitizeFilename('a\u00A0b\u3000c.txt')).toBe('a b c.txt')
    expect(sanitizeFilename('\uD800lone.txt')).toBe('lone.txt')
  })

  it('removes Arabic only with keepArabic: false, writing its digits as ASCII', () => {
    expect(sanitizeFilename('تقرير ٢٠٢٤.pdf', { keepArabic: false })).toBe('_ 2024.pdf')
    expect(sanitizeFilename('report ۱۴۰۳.pdf', { keepArabic: false })).toBe('report 1403.pdf')
    expect(sanitizeFilename('مُحَمَّد-CV.pdf', { keepArabic: false, replacement: 'x' })).toBe('x-CV.pdf')
    expect(sanitizeFilename('تقرير.pdf', { keepArabic: false, replacement: '' })).toBe('pdf')
    expect(sanitizeFilename('Ελληνικά.txt', { keepArabic: false })).toBe('Ελληνικά.txt')
  })

  it.each(RESERVED)('avoids the reserved device name %s with and without an extension', (device) => {
    for (const name of [device, device.toLowerCase(), `${device}.txt`, `${device}.tar.gz`, `${device} .txt`]) {
      const safe = sanitizeFilename(name)
      expect(safe).toBe(`_${name}`)
      expectSafe(safe)
    }
    expect(sanitizeFilename(`${device}.txt`, { replacement: '-' })).toBe(`-${device}.txt`)
    expect(sanitizeFilename(`${device}.txt`, { replacement: '' })).toBe(`_${device}.txt`)
    // Trailing dots and spaces are trimmed before the check.
    expect(sanitizeFilename(`${device}. . `)).toBe(`_${device}`)
  })

  it('never cuts a name down to a reserved device name', () => {
    expect(sanitizeFilename('CONSOLE.txt', { maxBytes: 7 })).toBe('_CO.txt')
    expect(sanitizeFilename('NULLABLE', { maxBytes: 3 })).toBe('_NU')
    expect(sanitizeFilename('COM1x', { maxBytes: 4 })).toBe('_COM')
    // A replacement that would spell a device name falls back to '_'.
    expect(sanitizeFilename('ON.txt', { replacement: 'C' })).toBe('ON.txt')
    expect(sanitizeFilename('NULL', { maxBytes: 3, replacement: 'CO' })).toBe('_NU')
  })

  it('trims trailing dots and spaces and leading dots and spaces', () => {
    expect(sanitizeFilename('report.pdf.')).toBe('report.pdf')
    expect(sanitizeFilename('report.pdf . . ')).toBe('report.pdf')
    expect(sanitizeFilename('  تقرير  .pdf  ')).toBe('تقرير .pdf')
    expect(sanitizeFilename('.env')).toBe('env')
    expect(sanitizeFilename('...hidden')).toBe('hidden')
    expect(sanitizeFilename(' . notes')).toBe('notes')
  })

  it('falls back for empty and dot-only names', () => {
    for (const name of ['', ' ', '.', '..', '...', ' . . ', `${RLO}`, '\u0000\u0001', '\u200B']) {
      expect({ name, safe: sanitizeFilename(name) }).toEqual({ name, safe: 'file' })
    }
    expect(sanitizeFilename('..', { fallback: 'ملف' })).toBe('ملف')
    expect(sanitizeFilename('', { fallback: 'CON' })).toBe('_CON')
    expect(sanitizeFilename('', { fallback: '..' })).toBe('file')
    expect(sanitizeFilename(undefined as unknown as string)).toBe('file')
    expect(sanitizeFilename(null as unknown as string)).toBe('file')
    expect(sanitizeFilename(2024 as unknown as string)).toBe('2024')
  })

  it('normalizes NFD input to NFC', () => {
    const nfd = 'Résumé café.pdf'.normalize('NFD')
    expect(nfd).not.toBe('Résumé café.pdf')
    expect(sanitizeFilename(nfd)).toBe('Résumé café.pdf'.normalize('NFC'))
    // أ (U+0623) decomposes into alef + hamza above, and آ into alef + madda.
    const arabicNfd = 'أسئلة آخر.pdf'.normalize('NFD')
    expect(arabicNfd.length).toBeGreaterThan('أسئلة آخر.pdf'.length)
    expect(sanitizeFilename(arabicNfd)).toBe('أسئلة آخر.pdf')
    // A control between a letter and its mark does not stop composition.
    expect(sanitizeFilename(`e${RLM}\u0301.txt`)).toBe('é.txt')
    // NFC and NFD input produce the same safe name.
    expect(sanitizeFilename('ئ.txt'.normalize('NFD'))).toBe(sanitizeFilename('ئ.txt'))
  })

  it('cuts long names by UTF-8 bytes and keeps the extension', () => {
    const latin = `${'a'.repeat(300)}.pdf`
    expect(sanitizeFilename(latin)).toBe(`${'a'.repeat(251)}.pdf`)
    const arabic = `${'ب'.repeat(200)}.docx`
    const safe = sanitizeFilename(arabic)
    // 250 bytes of two-byte letters before '.docx' (5 bytes).
    expect(safe).toBe(`${'ب'.repeat(125)}.docx`)
    expect(bytes(safe)).toBe(255)
    expect(sanitizeFilename(arabic, { maxBytes: 100 })).toBe(`${'ب'.repeat(47)}.docx`)
    // An odd budget never leaves half a letter.
    expect(sanitizeFilename(arabic, { maxBytes: 16 })).toBe(`${'ب'.repeat(5)}.docx`)
    expect(sanitizeFilename('ببب', { maxBytes: 5 })).toBe('بب')
  })

  it('never splits a combining mark from its letter at the byte limit', () => {
    // مُ, حَ, مَّ and د: clusters of 4, 4, 6 and 2 bytes.
    const word = 'مُحَمَّد'
    expect(bytes(word)).toBe(16)
    expect(sanitizeFilename(`${word}.pdf`, { maxBytes: 19 })).toBe('مُحَمَّ.pdf'.normalize('NFC'))
    for (let max = 1; max <= 20; max++) {
      const safe = sanitizeFilename(`${word}.pdf`, { maxBytes: max })
      expect(bytes(safe)).toBeLessThanOrEqual(Math.max(max, 1))
      // Every mark keeps the letter it was written on.
      expect(safe).not.toMatch(/^\p{M}/u)
      expect(`${word}.pdf`.startsWith(safe.replace(/\.pdf$/, '')) || safe === '_').toBe(true)
    }
    expect(sanitizeFilename(`${word}.pdf`, { maxBytes: 13 })).toBe('مُحَ.pdf')
    expect(sanitizeFilename(`${word}.pdf`, { maxBytes: 11 })).toBe('مُ.pdf')
    // Room for the letter of the second cluster but not its mark: it is dropped
    // whole, and with no room for the extension the extension goes too.
    expect(sanitizeFilename(`${word}.pdf`, { maxBytes: 10 })).toBe('مُ.pdf')
    expect(sanitizeFilename(`${word}.pdf`, { maxBytes: 7 })).toBe('مُ')
    // Decomposed Latin letters are composed before cutting; a mark with no
    // composed form stays with its letter.
    expect(sanitizeFilename('q\u0301q\u0301q\u0301.txt', { maxBytes: 10 })).toBe('q\u0301q\u0301.txt')
  })

  it('never splits an emoji, a ZWJ sequence or a flag at the byte limit', () => {
    const family = '👨‍👩‍👧‍👦' // 25 bytes
    expect(bytes(family)).toBe(25)
    expect(sanitizeFilename(`${family.repeat(3)}.png`, { maxBytes: 60 })).toBe(`${family.repeat(2)}.png`)
    // No room for the family and '.png': the extension goes whole, never as '.pn'.
    expect(sanitizeFilename(`${family}.png`, { maxBytes: 28 })).toBe(family)
    expect(sanitizeFilename('🇸🇦🇪🇬.png', { maxBytes: 14 })).toBe('🇸🇦.png')
    expect(sanitizeFilename('👍🏽👍🏽.png', { maxBytes: 13 })).toBe('👍🏽.png')
    expect(sanitizeFilename('😀😀', { maxBytes: 6 })).toBe('😀')
    expect(sanitizeFilename('😀', { maxBytes: 3 })).toBe('_')
  })

  it('keeps every result safe for very long and hostile names', () => {
    const names = [
      `${'تقرير '.repeat(100)}.pdf`,
      `${'مُحَمَّد'.repeat(50)}.pdf`,
      `${'😀'.repeat(100)}.png`,
      `${'a'.repeat(1000)}`,
      `${'a'.repeat(100)}.${'b'.repeat(300)}`,
      `${RLO}${'x'.repeat(300)}${PDI}.exe`,
      `${'. '.repeat(200)}x`,
      `${'CON'}.${'x'.repeat(400)}`,
      'a'.repeat(254) + ' .pdf',
    ]
    for (const name of names) {
      for (const maxBytes of [255, 64, 10, 3]) {
        expectSafe(sanitizeFilename(name, { maxBytes }), maxBytes)
      }
    }
    // An extension longer than the limit is dropped whole, never cut.
    expect(sanitizeFilename(`a.${'b'.repeat(300)}`, { maxBytes: 10 })).toBe('a')
    expect(sanitizeFilename(`report.${'b'.repeat(300)}`)).toBe('report')
    // Cutting the base never leaves a trailing space before the extension.
    expect(sanitizeFilename(`abc def.pdf`, { maxBytes: 8 })).toBe('abc.pdf')
    expect(sanitizeFilename('abc def', { maxBytes: 4 })).toBe('abc')
  })

  it('treats invalid maxBytes as the default and Infinity as no limit', () => {
    const long = `${'a'.repeat(400)}.txt`
    for (const maxBytes of [0, -5, Number.NaN, '20' as unknown as number]) {
      expect(bytes(sanitizeFilename(long, { maxBytes }))).toBe(255)
    }
    expect(sanitizeFilename(long, { maxBytes: Infinity })).toBe(long)
    expect(sanitizeFilename(long, { maxBytes: 9.9 })).toBe('aaaaa.txt')
  })

  it('is idempotent', () => {
    for (const name of [`invoice_${RLO}fdp.exe`, 'CON.txt', '../etc/passwd', 'تقرير: ٢٠٢٤؟.pdf', `${'ب'.repeat(300)}.pdf`, '...', ' a . b . ']) {
      const once = sanitizeFilename(name)
      expect(sanitizeFilename(once)).toBe(once)
    }
  })
})

describe('displayFilename', () => {
  it('isolates the base and keeps the real extension last, in LTR order', () => {
    expect(displayFilename(`invoice_${RLO}fdp.exe`)).toBe(`${LRI}${FSI}invoice_fdp${PDI}.exe${PDI}`)
    expect(displayFilename('تقرير.pdf')).toBe(`${LRI}${FSI}تقرير${PDI}.pdf${PDI}`)
    expect(displayFilename('pdf.تقرير.exe')).toBe(`${LRI}${FSI}pdf.تقرير${PDI}.exe${PDI}`)
    expect(displayFilename('archive.tar.gz')).toBe(`${LRI}${FSI}archive.tar${PDI}.gz${PDI}`)
  })

  it('removes every bidi and control character from the name', () => {
    for (const name of [`${RLO}a.exe`, `${LRO}a.exe`, `${LRI}a${PDI}.exe`, `${RLI}a.exe`, `${FSI}a.exe`, `a${LRM}.exe`, `${RLM}a.exe`, `a${ALM}.exe`, 'a\u0000\u200B.exe', `a.e${RLO}xe`]) {
      expect({ name, display: displayFilename(name) }).toEqual({ name, display: `${LRI}${FSI}a${PDI}.exe${PDI}` })
    }
  })

  it('isolates a name without an extension on its own', () => {
    expect(displayFilename('README')).toBe(`${FSI}README${PDI}`)
    expect(displayFilename('تقرير')).toBe(`${FSI}تقرير${PDI}`)
    expect(displayFilename('.env')).toBe(`${FSI}.env${PDI}`)
  })

  it('shows what Windows would save: no trailing dots or spaces', () => {
    expect(displayFilename('evil.exe. . ')).toBe(`${LRI}${FSI}evil${PDI}.exe${PDI}`)
    expect(displayFilename('  ..hidden. . ')).toBe(`${FSI}..hidden${PDI}`)
    expect(displayFilename('photo.jpg       .exe')).toBe(`${LRI}${FSI}photo.jpg ${PDI}.exe${PDI}`)
  })

  it('returns an empty string for empty and dot-only names', () => {
    for (const name of ['', '.', '..', ' ', RLO]) expect(displayFilename(name)).toBe('')
    expect(displayFilename(undefined as unknown as string)).toBe('')
  })

  it('normalizes to NFC', () => {
    expect(displayFilename('café.txt'.normalize('NFD'))).toBe(`${LRI}${FSI}café${PDI}.txt${PDI}`.normalize('NFC'))
  })
})
