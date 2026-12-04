/**
 * getInitials and initialsColor: initials an avatar can actually read.
 *
 * Covers the three ways the naive first-letter rule breaks Arabic names (the
 * definite article, compound names split apart, tashkeel kept), the Latin
 * and mixed-script cases, every documented edge (one word, emoji, empty and
 * non-string input), `max` 1, 2 and 3, the overridable particle set, the
 * separator, and the stability of the colour hash.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import {
  getInitials,
  initialsColor,
  INITIALS_COLOR_BUCKETS,
  INITIALS_SKIP_WORDS,
  useInitials,
} from '../src'

describe('getInitials: the definite article', () => {
  it('drops ال from any word, not only the first', () => {
    expect(getInitials('الرضا')).toEqual({ text: 'ر', letters: ['ر'], dir: 'rtl' })
    expect(getInitials('الحسن علي')).toEqual({ text: 'ح\u200Cع', letters: ['ح', 'ع'], dir: 'rtl' })
    expect(getInitials('محمد القاهرة')).toEqual({ text: 'م\u200Cق', letters: ['م', 'ق'], dir: 'rtl' })
    // The naive rule reads the article: ا from الرّحمن, never ر.
    expect(getInitials('محمد الرّحمن').letters).toEqual(['م', 'ر'])
  })

  it('drops the hamza-alef forms of the article as written', () => {
    expect(getInitials('ألرضا').letters).toEqual(['ر'])
    expect(getInitials('إلرضا').letters).toEqual(['ر'])
    expect(getInitials('آللّه') && getInitials('آلرضا').letters).toEqual(['ر'])
    expect(getInitials('ٱلرضا').letters).toEqual(['ر'])
    // A word that starts with hamza-alef but has no lam after it is not an
    // article: the alef of إسلام is the name's own letter.
    expect(getInitials('إسلام').letters).toEqual(['إ'])
  })

  it('skips the article written as its own word and keeps a lone one', () => {
    expect(getInitials('آل راشد')).toEqual({ text: 'ر', letters: ['ر'], dir: 'rtl' })
    expect(getInitials('ال رضا')).toEqual({ text: 'ر', letters: ['ر'], dir: 'rtl' })
    expect(getInitials('ال').letters).toEqual(['ا'])
  })

  it('drops the Latin article with or without its hyphen', () => {
    expect(getInitials('al-Rahman').letters).toEqual(['R'])
    expect(getInitials('Al-Rahman').letters).toEqual(['R'])
    expect(getInitials('alRahman').letters).toEqual(['R'])
    expect(getInitials('al Rahman').letters).toEqual(['R'])
    // `Albert` starts with `Al`, but it is not the article.
    expect(getInitials('Albert').letters).toEqual(['A'])
    expect(getInitials('Jamal ad-Din')).toEqual({ text: 'JD', letters: ['J', 'D'], dir: 'ltr' })
  })

  it('drops the Latin article el with or without its hyphen and keeps Elena and Elias', () => {
    expect(getInitials('el-Sayed Ahmed')).toEqual({ text: 'SA', letters: ['S', 'A'], dir: 'ltr' })
    expect(getInitials('El-Sayed Ahmed').letters).toEqual(['S', 'A'])
    expect(getInitials('elSayed').letters).toEqual(['S'])
    expect(getInitials('ElSayed').letters).toEqual(['S'])
    expect(getInitials('el Sayed Ahmed').letters).toEqual(['S', 'A'])
    // A lower-case letter after El is a name, not the article, and so is a
    // lone el: it only introduces the word that follows it.
    expect(getInitials('Elena').letters).toEqual(['E'])
    expect(getInitials('Elias').letters).toEqual(['E'])
    expect(getInitials('elena').letters).toEqual(['E'])
    expect(getInitials('Elena Sayed').letters).toEqual(['E', 'S'])
    expect(getInitials('el').letters).toEqual(['E'])
    // al and ad behave the same way, and the Arabic side is untouched.
    expect(getInitials('al-Rahman').letters).toEqual(['R'])
    expect(getInitials('ad-Din').letters).toEqual(['D'])
    expect(getInitials('الرضا').letters).toEqual(['ر'])
  })
})

describe('getInitials: compound names', () => {
  it('keeps Abd plus the next word together', () => {
    expect(getInitials('عبد الرحمن')).toEqual({ text: 'ع\u200Cر', letters: ['ع', 'ر'], dir: 'rtl' })
    expect(getInitials('عبدالرحمن')).toEqual({ text: 'ع\u200Cر', letters: ['ع', 'ر'], dir: 'rtl' })
    expect(getInitials('عبد العزيز')).toEqual({ text: 'ع\u200Cع', letters: ['ع', 'ع'], dir: 'rtl' })
    // The compound stays the last unit, so `مر` (the naive first and last
    // word) becomes `مع`: the first name and the head of the compound.
    expect(getInitials('محمد عبد الرحمن')).toEqual({ text: 'م\u200Cع', letters: ['م', 'ع'], dir: 'rtl' })
    expect(getInitials('عبد الرحمن بن سلمان')).toEqual({ text: 'ع\u200Cس', letters: ['ع', 'س'], dir: 'rtl' })
  })

  it('keeps Abu plus the next word together', () => {
    expect(getInitials('أبو بكر')).toEqual({ text: 'أ\u200Cب', letters: ['أ', 'ب'], dir: 'rtl' })
    expect(getInitials('ابو بكر')).toEqual({ text: 'ا\u200Cب', letters: ['ا', 'ب'], dir: 'rtl' })
    expect(getInitials('أبو بكر الصديق')).toEqual({ text: 'أ\u200Cص', letters: ['أ', 'ص'], dir: 'rtl' })
  })

  it('keeps a name plus ad-Din or al-Din together', () => {
    expect(getInitials('علاء الدين')).toEqual({ text: 'ع\u200Cد', letters: ['ع', 'د'], dir: 'rtl' })
    expect(getInitials('جلال الدين')).toEqual({ text: 'ج\u200Cد', letters: ['ج', 'د'], dir: 'rtl' })
    // ad-Din writes الدين, al-Din writes الدين; both lose the article to the
    // same core, so the compound never contributes a letter from ال.
    expect(getInitials('محمود الدين')).toEqual({ text: 'م\u200Cد', letters: ['م', 'د'], dir: 'rtl' })
    expect(getInitials('جلال الدين حسن')).toEqual({ text: 'ج\u200Cح', letters: ['ج', 'ح'], dir: 'rtl' })
    expect(getInitials('شمس الدين أحمد').letters).toEqual(['ش', 'أ'])
  })
})

describe('getInitials: honorific and kinship particles', () => {
  it('skips bin, ibn, bint in Arabic and in Latin', () => {
    expect(getInitials('محمد بن سلمان')).toEqual({ text: 'م\u200Cس', letters: ['م', 'س'], dir: 'rtl' })
    expect(getInitials('خالد بن الوليد')).toEqual({ text: 'خ\u200Cو', letters: ['خ', 'و'], dir: 'rtl' })
    expect(getInitials('فاطمة بنت أحمد')).toEqual({ text: 'ف\u200Cأ', letters: ['ف', 'أ'], dir: 'rtl' })
    expect(getInitials('Mohammed bin Ali')).toEqual({ text: 'MA', letters: ['M', 'A'], dir: 'ltr' })
    expect(getInitials('Ibn Khalid')).toEqual({ text: 'K', letters: ['K'], dir: 'ltr' })
    expect(getInitials('ibn khadija').letters).toEqual(['K'])
  })

  it('exports the default set and lets options replace it', () => {
    for (const word of ['bin', 'ibn', 'bint', 'بن', 'ابن', 'بنت']) {
      expect(INITIALS_SKIP_WORDS.has(word), word).toBe(true)
    }
    expect(INITIALS_SKIP_WORDS.has('الدين')).toBe(false)

    // A particle in the first or last unit decides a chosen letter, so
    // replacing the set is what changes the answer here.
    expect(getInitials('سيدي محمد')).toEqual({ text: 'س\u200Cم', letters: ['س', 'م'], dir: 'rtl' })
    expect(getInitials('سيدي محمد', { skipWords: new Set(['سيدي']) }))
      .toEqual({ text: 'م', letters: ['م'], dir: 'rtl' })
    expect(getInitials('محمد بن', { skipWords: new Set() }))
      .toEqual({ text: 'م\u200Cب', letters: ['م', 'ب'], dir: 'rtl' })
    expect(getInitials('محمد بن')).toEqual({ text: 'م', letters: ['م'], dir: 'rtl' })
  })
})

describe('getInitials: marks, digits and separators', () => {
  it('removes tashkeel, tanween, shadda and sukun', () => {
    expect(getInitials('مُحَمَّدٌ عَبْدُ الرَّحْمَنِ')).toEqual({ text: 'م\u200Cع', letters: ['م', 'ع'], dir: 'rtl' })
    expect(getInitials('فَاطِمَةُ الزَّهْرَاءِ')).toEqual({ text: 'ف\u200Cز', letters: ['ف', 'ز'], dir: 'rtl' })
    expect(getInitials('مُحَمَّد').letters).toEqual(['م'])
    // The presentation forms of tashkeel: NFKC would split the word.
    expect(getInitials('مح\uFC5Eمد').letters).toEqual(['م'])
    expect(getInitials('م\uFE76ح\uFE76م\uFE76د').letters).toEqual(['م'])
  })

  it('removes tatweel', () => {
    expect(getInitials('مـحـمـد')).toEqual({ text: 'م', letters: ['م'], dir: 'rtl' })
    expect(getInitials('مـحـمـد عـبـد الـرحـمـن')).toEqual({ text: 'م\u200Cع', letters: ['م', 'ع'], dir: 'rtl' })
  })

  it('removes bidi marks and keeps the letters around them', () => {
    expect(getInitials('\u200F\u2066محمد\u2069')).toEqual({ text: 'م', letters: ['م'], dir: 'rtl' })
    expect(getInitials('\u200Eمحمد\u200F بن علي')).toEqual({ text: 'م\u200Cع', letters: ['م', 'ع'], dir: 'rtl' })
    expect(getInitials('\u061Cالاسم\u2066').letters).toEqual(['ا'])
  })

  it('joins Arabic initials with the zero width non-joiner and Latin ones not at all', () => {
    expect(getInitials('فاطمة الزهراء').text).toBe('ف\u200Cز')
    expect(getInitials('Jane Doe').text).toBe('JD')
    expect(getInitials('محمد Ali').text).toBe('م\u200CA')
    expect(getInitials('فاطمة الزهراء', { separator: '\u2009' }).text).toBe('ف\u2009ز')
    expect(getInitials('فاطمة الزهراء', { separator: '' }).text).toBe('فز')
    expect(getInitials('Jane Doe', { separator: ' ' }).text).toBe('J D')
  })
})

describe('getInitials: Latin, mixed, one word and nothing', () => {
  it('upper-cases each chosen Latin letter and leaves the Arabic ones alone', () => {
    expect(getInitials('Jane Doe')).toEqual({ text: 'JD', letters: ['J', 'D'], dir: 'ltr' })
    expect(getInitials('John Ronald Reuel Tolkien').letters).toEqual(['J', 'T'])
    expect(getInitials('  jane   doe  ')).toEqual({ text: 'JD', letters: ['J', 'D'], dir: 'ltr' })
    // A lower-case name still shows as capitals in the avatar.
    expect(getInitials('john smith')).toEqual({ text: 'JS', letters: ['J', 'S'], dir: 'ltr' })
    expect(getInitials('mArY jOnEs')).toEqual({ text: 'MJ', letters: ['M', 'J'], dir: 'ltr' })
    expect(getInitials('el-sayed ahmed').letters).toEqual(['S', 'A'])
    // Mixed case across the scripts: the Latin letter is cased, the Arabic
    // letter is already its own upper case.
    expect(getInitials('محمد ali')).toEqual({ text: 'م\u200CA', letters: ['م', 'A'], dir: 'rtl' })
    expect(getInitials('ali محمد')).toEqual({ text: 'A\u200Cم', letters: ['A', 'م'], dir: 'ltr' })
    expect(getInitials('نور').letters).toEqual(['ن'])
  })

  it('reports the direction from the first chosen letter, in either order', () => {
    expect(getInitials('محمد Ali')).toEqual({ text: 'م\u200CA', letters: ['م', 'A'], dir: 'rtl' })
    expect(getInitials('Ali محمد')).toEqual({ text: 'A\u200Cم', letters: ['A', 'م'], dir: 'ltr' })
    expect(getInitials('Sara الحسن')).toEqual({ text: 'S\u200Cح', letters: ['S', 'ح'], dir: 'ltr' })
    // The leading letter decides, whatever comes after it, and the Arabic
    // letters behind it are still kept apart by the separator.
    expect(getInitials('Smith محمد علي')).toEqual({ text: 'S\u200Cع', letters: ['S', 'ع'], dir: 'ltr' })
    expect(getInitials('نور Jane')).toEqual({ text: 'ن\u200CJ', letters: ['ن', 'J'], dir: 'rtl' })
    expect(getInitials('Jane Doe', { max: 3 }).dir).toBe('ltr')
    expect(getInitials('أحمد', { max: 1 }).dir).toBe('rtl')
  })

  it('returns one letter for a one-word name', () => {
    expect(getInitials('نور')).toEqual({ text: 'ن', letters: ['ن'], dir: 'rtl' })
    expect(getInitials('محمد', { max: 3 })).toEqual({ text: 'م', letters: ['م'], dir: 'rtl' })
    expect(getInitials('محمد', { max: 1 })).toEqual({ text: 'م', letters: ['م'], dir: 'rtl' })
    expect(getInitials('ال').letters).toEqual(['ا'])
  })

  it('returns nothing for emoji, punctuation, digits and empty input', () => {
    expect(getInitials('😀🎉')).toEqual({ text: '', letters: [], dir: 'ltr' })
    expect(getInitials('محمد 😀')).toEqual({ text: 'م', letters: ['م'], dir: 'rtl' })
    expect(getInitials('؟؟؟')).toEqual({ text: '', letters: [], dir: 'ltr' })
    expect(getInitials('2024')).toEqual({ text: '', letters: [], dir: 'ltr' })
    expect(getInitials('')).toEqual({ text: '', letters: [], dir: 'ltr' })
    expect(getInitials('   ')).toEqual({ text: '', letters: [], dir: 'ltr' })
  })

  it('never throws on a value that is not a string', () => {
    for (const value of [null, undefined, 42, {}, ['أحمد'], true]) {
      expect(() => getInitials(value as unknown as string)).not.toThrow()
      expect(getInitials(value as unknown as string)).toEqual({ text: '', letters: [], dir: 'ltr' })
    }
    expect(() => getInitials('أحمد', null as unknown as undefined)).not.toThrow()
    expect(getInitials('أحمد', null as unknown as undefined)).toEqual({ text: 'أ', letters: ['أ'], dir: 'rtl' })
  })
})

describe('getInitials: max', () => {
  const name = 'أحمد علي محمود'

  it('takes one letter from the first unit with max 1', () => {
    expect(getInitials(name, { max: 1 })).toEqual({ text: 'أ', letters: ['أ'], dir: 'rtl' })
    expect(getInitials('عبد الرحمن', { max: 1 })).toEqual({ text: 'ع', letters: ['ع'], dir: 'rtl' })
    expect(getInitials('محمد بن سلمان', { max: 1 })).toEqual({ text: 'م', letters: ['م'], dir: 'rtl' })
  })

  it('takes the first and the last unit with the default max 2', () => {
    expect(getInitials(name)).toEqual({ text: 'أ\u200Cم', letters: ['أ', 'م'], dir: 'rtl' })
    expect(getInitials(name, { max: 2 })).toEqual({ text: 'أ\u200Cم', letters: ['أ', 'م'], dir: 'rtl' })
  })

  it('fills the middle units with max 3', () => {
    expect(getInitials(name, { max: 3 })).toEqual({ text: 'أ\u200Cع\u200Cم', letters: ['أ', 'ع', 'م'], dir: 'rtl' })
    expect(getInitials('محمد عبد الرحمن', { max: 3 })).toEqual({ text: 'م\u200Cع\u200Cر', letters: ['م', 'ع', 'ر'], dir: 'rtl' })
    // No more letters than the name actually has.
    expect(getInitials('نور', { max: 3 })).toEqual({ text: 'ن', letters: ['ن'], dir: 'rtl' })
    expect(getInitials('أحمد علي', { max: 5 })).toEqual({ text: 'أ\u200Cع', letters: ['أ', 'ع'], dir: 'rtl' })
  })

  it('falls back to 2 for a max that is not a usable number', () => {
    for (const max of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, '3' as unknown as number]) {
      expect(getInitials(name, { max }).letters, String(max)).toEqual(['أ', 'م'])
    }
    expect(getInitials(name, { max: 1.9 }).letters).toEqual(['أ'])
  })
})

describe('initialsColor', () => {
  it('is stable for the same normalised name', () => {
    expect(initialsColor('محمد')).toBe(initialsColor('مُحَمَّد'))
    expect(initialsColor('محمد')).toBe(initialsColor(' مُحَمَّد  '))
    expect(initialsColor('محمد  علي')).toBe(initialsColor('محمد علي'))
    expect(initialsColor('مـحـمـد')).toBe(initialsColor('محمد'))
    expect(initialsColor('محمد\u200F')).toBe(initialsColor('محمد'))
    expect(initialsColor('Jane')).toBe(initialsColor('jane'))
    expect(initialsColor('')).toBe(initialsColor(null as unknown as string))
    expect(initialsColor('محمد')).toBe(3)
    expect(initialsColor('فاطمة الزهراء')).toBe(7)
  })

  it('answers an index inside the documented bucket count', () => {
    expect(INITIALS_COLOR_BUCKETS).toBe(8)
    for (const name of ['أحمد', 'محمد', 'Jane Doe', 'عبد الرحمن', '']) {
      const index = initialsColor(name)
      expect(Number.isInteger(index), name).toBe(true)
      expect(index).toBeGreaterThanOrEqual(0)
      expect(index).toBeLessThan(INITIALS_COLOR_BUCKETS)
    }
  })

  it('answers an entry of the palette from the same hash', () => {
    const palette = ['#8899aa', '#99aa88', '#aa8899', '#aa9988']
    for (const name of ['محمد', 'أحمد', 'Jane Doe']) {
      expect(initialsColor(name, palette), name).toBe(palette[initialsColor(name) % palette.length])
    }
    expect(initialsColor('مُحَمَّد', palette)).toBe(initialsColor('محمد', palette))
    expect(initialsColor('محمد', ['#e', '#d', '#c', '#b'])).toBe('#b')
    // An empty palette falls back to the bucket index.
    expect(initialsColor('محمد', [])).toBe(initialsColor('محمد'))
  })
})

describe('the initials API surface', () => {
  it('exports the helpers from the package index', () => {
    expect(typeof getInitials).toBe('function')
    expect(typeof initialsColor).toBe('function')
    expect(typeof useInitials).toBe('function')
    expect(INITIALS_COLOR_BUCKETS).toBe(8)
    expect(INITIALS_SKIP_WORDS).toBeInstanceOf(Set)
  })

  it('keeps dir and letters consistent with the rendered text', () => {
    for (const name of ['عبد الرحمن', 'Jane Doe', 'محمد Ali', 'Ali محمد', 'Smith محمد علي', 'نور', '']) {
      const { text, letters, dir } = getInitials(name)
      const separator = letters.some(letter => /\p{Script=Arabic}/u.test(letter)) ? '\u200C' : ''
      expect(text, name).toBe(letters.join(separator))
      expect(['rtl', 'ltr']).toContain(dir)
      expect(dir === 'rtl', name).toBe(Boolean(letters[0]) && /\p{Script=Arabic}/u.test(letters[0]!))
    }
  })
})

/**
 * The documentation is executable: every `getInitials(...) // 'result'`,
 * `initialsColor(...)` and `useInitials` value written in the README, the API
 * reference (both languages) and llms-full.txt is run against the real
 * functions, so the documented answers cannot drift from the implementation.
 */
describe('initials documented examples', () => {
  const DOCUMENTS = ['README.md', 'site/api.md', 'site/ar/api.md', 'site/public/llms-full.txt']
  const EXAMPLE = /^((?:getInitials|initialsColor)\(.+?|(?:typeof )?[\w$]+(?:\.value)+[\w.]*)\s+\/\/\s+(.+)$/
  const NAMES = ['getInitials', 'initialsColor', 'useInitials', 'ref']

  interface Documented {
    results: [source: string, actual: unknown, expected: unknown][]
    evaluated: number
  }

  // Vitest runs from the repository root.
  async function documented(path: string): Promise<Documented> {
    const markdown = await readFile(resolve(process.cwd(), path), 'utf8')
    const output: Documented = { results: [], evaluated: 0 }
    for (const [, block] of markdown.matchAll(/```ts\n([\s\S]*?)```/g)) {
      if (!/getInitials\(|initialsColor\(|useInitials\(/.test(block!)) continue
      if (/^\s*(?:export\s+)?(?:interface|type)\s/m.test(block!)) continue
      output.evaluated++
      const body = block!.split('\n').map((line) => {
        const example = EXAMPLE.exec(line)
        if (example) return `results.push([${JSON.stringify(example[1])}, (${example[1]}), (${example[2]})])`
        return /^import /.test(line) ? '' : line
      }).join('\n')
      new Function(...NAMES, 'results', body)(
        getInitials, initialsColor, useInitials, ref, output.results,
      )
    }
    return output
  }

  it.each(DOCUMENTS)('%s matches the implementation', async (path) => {
    const { results, evaluated } = await documented(path)
    expect(evaluated, path).toBeGreaterThanOrEqual(1)
    expect(results.length).toBeGreaterThanOrEqual(10)
    for (const [source, actual, expected] of results) {
      expect({ source, value: actual }).toEqual({ source, value: expected })
    }
  })

  it('shows the article, the compounds, max and the colour in every surface', async () => {
    for (const path of DOCUMENTS) {
      const { results } = await documented(path)
      const sources = results.map(([source]) => source)
      expect(sources.some(source => source.includes("'الرضا'")), path).toBe(true)
      expect(sources.some(source => source.includes("'عبد الرحمن'")), path).toBe(true)
      expect(sources.some(source => source.includes('max: 3')), path).toBe(true)
      expect(sources.filter(source => source === 'dir.value').length, path).toBeGreaterThanOrEqual(1)
    }
  })
})
