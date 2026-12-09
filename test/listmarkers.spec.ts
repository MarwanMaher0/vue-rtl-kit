// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import { describe, expect, it } from 'vitest'
import { transform } from 'esbuild'
import type { ListMarkerStyle, ListMarkerSuffix } from '../src'
import * as kit from '../src'
import { ABJAD_MAX, ABJAD_MIN, counterStyleCss, fromAbjad, listMarker, toAbjad } from '../src'

const RLI = '\u2067'
const PDI = '\u2069'
const RLM = '\u200F'

const styles: ListMarkerStyle[] = ['abjad', 'hijai', 'arabic-indic', 'latin']

describe('toAbjad', () => {
  it.each([
    [1, 'ا'],
    [2, 'ب'],
    [3, 'ج'],
    [4, 'د'],
    [5, 'ه'],
    [6, 'و'],
    [7, 'ز'],
    [8, 'ح'],
    [9, 'ط'],
    [10, 'ي'],
    [11, 'يا'],
    [12, 'يب'],
    [15, 'يه'],
    [18, 'يح'],
    [19, 'يط'],
    [20, 'ك'],
    [21, 'كا'],
    [27, 'كز'],
    [28, 'كح'],
    [29, 'كط'],
    [30, 'ل'],
    [66, 'سو'],
    [90, 'ص'],
    [99, 'صط'],
    [100, 'ق'],
    [111, 'قيا'],
    [200, 'ر'],
    [400, 'ت'],
    [512, 'ثيب'],
    [999, 'ظصط'],
    [1000, 'غ'],
    [1446, 'غتمو'],
    [1999, 'غظصط'],
  ])('writes %i with the standard values, largest first', (value, expected) => {
    expect(toAbjad(value)).toBe(expected)
  })

  it('places an optional separator between the letters only', () => {
    expect(toAbjad(1999, { separator: ' ' })).toBe('غ ظ ص ط')
    expect(toAbjad(1446, { separator: '. ' })).toBe('غ. ت. م. و')
    expect(toAbjad(7, { separator: '-' })).toBe('ز')
    expect(toAbjad(1999, { separator: '' })).toBe('غظصط')
  })

  it('reads every abjad numeral back', () => {
    for (let value = ABJAD_MIN; value <= ABJAD_MAX; value++) {
      const text = toAbjad(value)
      expect(fromAbjad(text), text).toBe(value)
      expect(toAbjad(fromAbjad(text)!), text).toBe(text)
    }
    // A value never repeats a letter and always runs down the abjad order.
    expect(toAbjad(1998)).toBe('غظصح')
    expect(toAbjad(1990)).toBe('غظص')
  })

  it('round-trips with separators, marks and letter variants', () => {
    expect(fromAbjad(toAbjad(1446, { separator: ' ' }))).toBe(1446)
    expect(fromAbjad('غ.ت.م.و')).toBe(1446)
    expect(fromAbjad('غ، ظ، ص، ط')).toBe(1999)
    expect(fromAbjad('ق يـا')).toBe(111)
    expect(fromAbjad('جَ')).toBe(3)
    expect(fromAbjad('\u0623')).toBe(1)
    expect(fromAbjad('\u0649')).toBe(10)
  })

  it.each([0, -1, 2000, 1999.5, Number.NaN, Number.POSITIVE_INFINITY])('rejects %s outside 1 to 1999', (value) => {
    expect(() => toAbjad(value)).toThrow(RangeError)
    expect(() => toAbjad(value)).toThrow('toAbjad')
  })

  it('returns null for text that is not one abjad numeral', () => {
    expect(fromAbjad('')).toBeNull()
    expect(fromAbjad('  ')).toBeNull()
    expect(fromAbjad('abc')).toBeNull()
    expect(fromAbjad('١٢')).toBeNull()
    expect(fromAbjad('ا1')).toBeNull()
    expect(fromAbjad('ة')).toBeNull()
    expect(fromAbjad('غغ')).toBeNull()
    expect(fromAbjad('غغي')).toBeNull()
    // Letters must descend in value and may not repeat.
    expect(fromAbjad('اب')).toBeNull()
    expect(fromAbjad('اا')).toBeNull()
    expect(fromAbjad('يس')).toBeNull()
    expect(fromAbjad('ال')).toBeNull()
    expect(fromAbjad(null as unknown as string)).toBeNull()
  })
})

describe('listMarker', () => {
  it('continues the hijai letters past 28 with two letters, as spreadsheets do', () => {
    expect(listMarker(28, 'hijai')).toBe(`${RLI}ي-${PDI}`)
    expect(listMarker(29, 'hijai')).toBe(`${RLI}اا-${PDI}`)
    expect(listMarker(30, 'hijai')).toBe(`${RLI}اب-${PDI}`)
    expect(listMarker(56, 'hijai')).toBe(`${RLI}اي-${PDI}`)
    expect(listMarker(57, 'hijai')).toBe(`${RLI}با-${PDI}`)
    expect(listMarker(813, 'hijai')).toBe(`${RLI}ااا-${PDI}`)
  })

  it('matches the alphabet index letters for the first 28 values', async () => {
    const { alphabetLetters } = await import('../src')
    const letters = alphabetLetters('hijai').slice(0, 28)
    expect(letters).toHaveLength(28)
    letters.forEach((letter, index) => {
      expect(listMarker(index + 1, 'hijai')).toBe(`${RLI}${letter}-${PDI}`)
    })
  })

  it.each(styles)('pairs the %s style with every suffix', (style) => {
    const bodies: Record<ListMarkerStyle, string> = {
      abjad: 'ج',
      hijai: 'ت',
      'arabic-indic': '٣',
      latin: '3',
    }
    const open = RLI
    expect(listMarker(3, style, '-')).toBe(`${open}${bodies[style]}-${PDI}`)
    expect(listMarker(3, style, ')')).toBe(`${open}${bodies[style]})${PDI}`)
    expect(listMarker(3, style, '.')).toBe(`${open}${bodies[style]}.${PDI}`)
    expect(listMarker(3, style, 'none')).toBe(`${open}${bodies[style]}${PDI}`)
    expect(listMarker(3, style)).toBe(listMarker(3, style, '-'))
  })

  it('falls back to Arabic-Indic digits where the letters run out', () => {
    expect(listMarker(ABJAD_MAX, 'abjad')).toBe(`${RLI}غظصط-${PDI}`)
    expect(listMarker(ABJAD_MAX + 1, 'abjad')).toBe(`${RLI}٢٠٠٠-${PDI}`)
    expect(listMarker(0, 'abjad')).toBe(`${RLI}٠-${PDI}`)
    expect(listMarker(0, 'hijai')).toBe(`${RLI}٠-${PDI}`)
    expect(listMarker(-7, 'arabic-indic')).toBe(`${RLI}-٧-${PDI}`)
    expect(listMarker(1234, 'latin')).toBe(`${RLI}1234-${PDI}`)
    expect(listMarker(-5, 'latin', 'none')).toBe(`${RLI}-5${PDI}`)
    // Every style is isolated as RTL text, digits included.
    for (const style of styles) {
      const marker = listMarker(12, style, '.')
      expect(marker.startsWith(RLI) && marker.endsWith(`.${PDI}`)).toBe(true)
      expect(marker).not.toContain('\u2068')
      expect(marker).not.toContain('\u2066')
    }
  })

  it('requires an integer counter', () => {
    expect(() => listMarker(1.5, 'abjad')).toThrow(RangeError)
    expect(() => listMarker(Number.NaN, 'latin')).toThrow('listMarker')
  })

  it('rejects a style or a suffix it does not know instead of guessing', () => {
    for (const style of ['roman', 'ABJAD', 'arabic', '']) {
      expect(() => listMarker(1, style as ListMarkerStyle)).toThrow('listMarker: unknown style')
      expect(() => counterStyleCss('x', style as ListMarkerStyle)).toThrow('counterStyleCss: unknown style')
    }
    for (const suffix of [':', '(', '', 'none ', null]) {
      expect(() => listMarker(1, 'abjad', suffix as ListMarkerSuffix)).toThrow('listMarker: unknown suffix')
      expect(() => counterStyleCss('x', 'abjad', suffix as ListMarkerSuffix)).toThrow('counterStyleCss: unknown suffix')
    }
    // A missing suffix is the documented default, not an unknown one.
    expect(listMarker(1, 'abjad', undefined)).toBe(listMarker(1, 'abjad'))
  })
})

/** Read a generated rule back the way a browser would and render a counter value with it. */
function renderWithRule(css: string, value: number): { style: string, text: string, suffix: string } {
  const rule = postcss.parse(css).nodes[0]!
  if (rule.type !== 'atrule') throw new Error('not an at-rule')
  expect(rule.name).toBe('counter-style')
  const declarations = rule.nodes ?? []
  const descriptors = Object.fromEntries(declarations.map((node) => {
    if (node.type !== 'decl') throw new Error('not a declaration')
    return [node.prop, node.value]
  }))
  const unquote = (text: string) => text.replace(/^"(.*)"$/, '$1')
  const suffix = unquote(descriptors.suffix ?? '')
  // `range: min max` sends values the style cannot write to its fallback.
  const range = descriptors.range ? descriptors.range.split(' ').map(Number) : [-Infinity, Infinity]
  const min = range[0]!
  const max = range[1]!
  if (value < min || value > max) return { style: 'fallback', text: '', suffix }
  let text: string
  if (descriptors.system === 'additive') {
    const symbols = [...descriptors['additive-symbols']!.matchAll(/(\d+) "([^"]+)"/g)].map(match => [Number(match[1]), match[2]!] as const)
    let rest = value
    text = ''
    for (const [weight, letter] of symbols) {
      if (rest >= weight) {
        rest -= weight
        text += letter
      }
    }
    if (rest !== 0) return { style: 'fallback', text: `١٢٣٤٥٦٧٨٩`[value] ?? '', suffix }
  }
  else if (descriptors.system === 'alphabetic') {
    const symbols = [...descriptors.symbols!.matchAll(/"([^"]+)"/g)].map(match => match[1]!)
    text = ''
    let rest = value
    while (rest > 0) {
      rest -= 1
      text = symbols[rest % symbols.length] + text
      rest = Math.floor(rest / symbols.length)
    }
  }
  else {
    expect(descriptors.system).toMatch(/^extends (arabic-indic|decimal)$/)
    const digitsOf = descriptors.system === 'extends arabic-indic' ? '٠١٢٣٤٥٦٧٨٩' : '0123456789'
    text = String(value).replace(/\d/g, digit => digitsOf[Number(digit)]!)
  }
  return { style: rule.params ?? '', text, suffix }
}

describe('counterStyleCss', () => {
  it.each([
    ['abjad', '-'],
    ['abjad', ')'],
    ['hijai', '-'],
    ['hijai', '.'],
  ] as const)('generates a valid %s rule with the %s suffix', async (style, suffix) => {
    const css = counterStyleCss('test-list', style, suffix)
    expect(css).toMatch(/^@counter-style test-list \{\n {2}system: /)
    expect(css.endsWith('\n}\n')).toBe(true)
    // Two independent parsers accept the rule.
    expect(postcss.parse(css).nodes).toHaveLength(1)
    // esbuild's own stylesheet parser also reads and minifies it.
    const minified = (await transform(css, { loader: 'css', minify: true })).code
    expect(minified).toContain('@counter-style test-list')
    expect(minified).toContain(`suffix:"${suffix} "`)
    const rule = renderWithRule(css, 1)
    expect(rule.style).toBe('test-list')
    expect(rule.suffix).toBe(`${suffix} `)
  })

  it('makes the abjad rule additive, limited to 1999 with an Arabic-Indic fallback', () => {
    const css = counterStyleCss('abjad-list', 'abjad')
    expect(css).toContain('system: additive;')
    // Twenty-eight numerals from 1000 down to 1, in that order.
    expect(css).toContain('additive-symbols: 1000 "غ", 900 "ظ", 800 "ض", 700 "ذ", 600 "خ", 500 "ث", 400 "ت", 300 "ش", 200 "ر", 100 "ق", 90 "ص", 80 "ف", 70 "ع", 60 "س", 50 "ن", 40 "م", 30 "ل", 20 "ك", 10 "ي", 9 "ط", 8 "ح", 7 "ز", 6 "و", 5 "ه", 4 "د", 3 "ج", 2 "ب", 1 "ا";')
    expect(css.match(/ \d+ "[^"]+"/g)).toHaveLength(28)
    expect(css).toContain('range: 1 1999;')
    expect(css).toContain('fallback: arabic-indic;')
    expect(css).toContain('suffix: "- ";')
    for (const value of [1, 30, 99, 100, 111, 999, 1000, 1446, 1999]) {
      const expected = renderWithRule(css, value)
    expect(`${expected.style} ${expected.text} ${expected.suffix}`, String(value)).toBe(`abjad-list ${toAbjad(value)} - `)
    }
    expect(renderWithRule(css, 2000).style).toBe('fallback')
  })

  it('makes the hijai rule alphabetic so two letters follow the 28th', () => {
    const css = counterStyleCss('hijai-list', 'hijai', ')')
    const rule = postcss.parse(css).nodes[0]!
    expect(rule.type === 'atrule' && rule.nodes?.some(node => node.type === 'decl' && node.prop === 'symbols' && node.value === [...'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'].map(letter => `"${letter}"`).join(' '))).toBe(true)
    for (const value of [1, 28, 29, 30, 57, 813]) {
      expect(renderWithRule(css, value).text).toBe(listMarker(value, 'hijai', 'none').slice(1, -1))
    }
  })

  it.each([
    ['arabic-indic', 'extends arabic-indic', `${RLM}- `],
    ['latin', 'extends decimal', '- '],
  ] as const)('builds the %s rule on the browser preset', (style, system, suffix) => {
    const css = counterStyleCss('digits', style)
    expect(css).toContain(`  system: ${system};`)
    expect(css).toContain(`  suffix: "${suffix}";`.replace(RLM, '\\00200F'))
    const rendered = renderWithRule(css, 23)
    expect(rendered.text).toBe(style === 'latin' ? '23' : '٢٣')
  })

  it('uses only a space when there is no suffix', () => {
    expect(counterStyleCss('x', 'abjad', 'none')).toContain('suffix: " ";')
    expect(counterStyleCss('x', 'arabic-indic', 'none')).toContain('suffix: " ";')
  })

  it.each(['none', 'initial', 'unset', 'revert', 'inherit', '', 'a b', '1abc', 'a.b'])('rejects the name %j', (name) => {
    expect(() => counterStyleCss(name, 'abjad')).toThrow(RangeError)
  })

  it('accepts the custom identifiers CSS allows', () => {
    expect(counterStyleCss('-private_list', 'abjad')).toContain('@counter-style -private_list')
    expect(counterStyleCss('A1_b', 'hijai')).toContain('@counter-style A1_b')
  })
})

describe('documented behaviour', () => {
  const read = (path: string) => readFile(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
  const DOCUMENTS = ['../site/guide/list-markers.md', '../site/ar/guide/list-markers.md', '../site/api.md', '../site/ar/api.md', '../README.md', '../site/public/llms-full.txt']

  it.each(DOCUMENTS)('keeps the digit fallback for values abjad cannot write because %s states it', async (path) => {
    const lines = (await read(path)).split('\n')
    expect(lines.some(line => /abjad/i.test(line) && /Arabic-Indic digits|الأرقام العربية الهندية/.test(line))).toBe(true)
  })

  it.each(['../site/guide/list-markers.md', '../site/ar/guide/list-markers.md'])('%s warns that the isolate characters are part of the marker', async (path) => {
    const lines = (await read(path)).split('\n')
    expect(lines.some(line => line.includes('U+2067') && line.includes('U+2069') && /plain string|نص عادي/.test(line))).toBe(true)
  })
})

describe('documented results', () => {
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (names: string[], body: string) => (...values: unknown[]) => Promise<unknown>
  /** The guides carry every example; the README, the API references and `llms-full.txt` carry a subset. */
  const DOCUMENTS: [path: string, minimum: number][] = [
    ['../site/guide/list-markers.md', 14],
    ['../site/ar/guide/list-markers.md', 14],
    ['../README.md', 14],
    ['../site/api.md', 6],
    ['../site/ar/api.md', 6],
    ['../site/public/llms-full.txt', 6],
  ]

  it.each(DOCUMENTS)('matches every result documented in %s', async (path, minimum) => {
    const markdown = await readFile(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
    // Guides write `// → 'result'`; the README and the API references write `// 'result'`.
    const documented = [...markdown.matchAll(/^(\s*)(toAbjad|fromAbjad|listMarker)\((.*)\)\s+\/\/\s+(?:→\s+)?(.+)$/gm)]
    expect(documented.length).toBeGreaterThanOrEqual(minimum)
    for (const [, , name, args, expected] of documented) {
      const expression = `${name}(${args})`
      const actual = await new AsyncFunction(['kit'], `return kit.${expression}`)(kit)
      expect({ expression, value: actual }).toEqual({ expression, value: await new AsyncFunction([], `return ${expected}`)() })
    }
  })
})
