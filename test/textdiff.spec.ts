import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { DiffSegment } from '../src/textdiff'
import { diffStats, diffText } from '../src/textdiff'
import { TextDiff } from '../src/components/TextDiff'

/** Concatenating equal + insert text must rebuild `after`; equal + delete must rebuild `before`. */
function expectRebuilds(segments: DiffSegment[], before: string, after: string): void {
  expect(segments.filter(s => s.type !== 'delete').map(s => s.text).join('')).toBe(after)
  expect(segments.filter(s => s.type !== 'insert').map(s => s.text).join('')).toBe(before)
  // Adjacent segments never share a type.
  for (let i = 1; i < segments.length; i++) {
    expect(segments[i]!.type).not.toBe(segments[i - 1]!.type)
  }
}

/** Same token classes as the implementation: whitespace, punctuation, words. */
const TOKENS = /\s+|(?:(?![\u066B\u066C])\p{P})+[\p{M}\uFE0E\uFE0F]*|(?:[^\s\p{P}]|[\u066B\u066C])+/gu

/** Token-level edit cost of a word-mode diff, for comparison with a reference LCS. */
function editCost(segments: DiffSegment[]): number {
  let cost = 0
  for (const segment of segments) {
    if (segment.type !== 'equal') cost += (segment.text.match(TOKENS) ?? []).length
  }
  return cost
}

/** Reference O(n·m) LCS edit distance over the same word-mode tokens. */
function referenceCost(before: string, after: string): number {
  const a = before.match(TOKENS) ?? []
  const b = after.match(TOKENS) ?? []
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i]![j] = a[i - 1] === b[j - 1] ? dp[i - 1]![j - 1]! + 1 : Math.max(dp[i - 1]![j]!, dp[i]![j - 1]!)
    }
  }
  return a.length + b.length - 2 * dp[a.length]![b.length]!
}

describe('diffText', () => {
  it('returns one equal segment for identical inputs and [] for two empty inputs', () => {
    expect(diffText('مرحبا بالعالم', 'مرحبا بالعالم')).toEqual([{ type: 'equal', text: 'مرحبا بالعالم' }])
    expect(diffText('', '')).toEqual([])
    expect(diffText('محمد', 'مُحَمَّد', { ignoreTashkeel: true })).toEqual([{ type: 'equal', text: 'مُحَمَّد' }])
  })

  it('handles empty inputs on either side', () => {
    expect(diffText('', 'مرحبا')).toEqual([{ type: 'insert', text: 'مرحبا' }])
    expect(diffText('مرحبا', '')).toEqual([{ type: 'delete', text: 'مرحبا' }])
    expect(diffText(null, 'مرحبا')).toEqual([{ type: 'insert', text: 'مرحبا' }])
    expect(diffText('مرحبا', undefined)).toEqual([{ type: 'delete', text: 'مرحبا' }])
    expect(diffText(null, undefined)).toEqual([])
  })

  it('diffs whole Arabic words without splitting joined letters', () => {
    const segments = diffText('مرحبا بالعالم', 'مرحبا يا بالعالم')
    expect(segments).toEqual([
      { type: 'equal', text: 'مرحبا ' },
      { type: 'insert', text: 'يا ' },
      { type: 'equal', text: 'بالعالم' },
    ])
    expectRebuilds(segments, 'مرحبا بالعالم', 'مرحبا يا بالعالم')

    const removed = diffText('تم حذف هذا النص', 'تم هذا النص')
    expect(removed).toEqual([
      { type: 'equal', text: 'تم ' },
      { type: 'delete', text: 'حذف ' },
      { type: 'equal', text: 'هذا النص' },
    ])
    expectRebuilds(removed, 'تم حذف هذا النص', 'تم هذا النص')
  })

  it('splits punctuation into its own token so a trailing mark edit keeps the word', () => {
    const arabic = diffText('وافق المجلس،', 'وافق المجلس.')
    expect(arabic).toEqual([
      { type: 'equal', text: 'وافق المجلس' },
      { type: 'delete', text: '،' },
      { type: 'insert', text: '.' },
    ])
    expectRebuilds(arabic, 'وافق المجلس،', 'وافق المجلس.')
    expect(diffStats(arabic)).toEqual({ inserted: 0, deleted: 0, unchanged: 2 })

    const latin = diffText('Hello, world', 'Hello world!')
    expect(latin).toEqual([
      { type: 'equal', text: 'Hello' },
      { type: 'delete', text: ',' },
      { type: 'equal', text: ' world' },
      { type: 'insert', text: '!' },
    ])
    expectRebuilds(latin, 'Hello, world', 'Hello world!')
  })

  it('never splits an Arabic word, a number, a grapheme or a ZWJ sequence at punctuation boundaries', () => {
    // Tashkeel and tatweel are letters/marks, not punctuation: one word token.
    expect(diffText('مُحَمَّد', 'مُحَمَّدٌ')).toEqual([
      { type: 'delete', text: 'مُحَمَّد' },
      { type: 'insert', text: 'مُحَمَّدٌ' },
    ])
    // The Arabic decimal separator stays inside the number.
    const price = diffText('السعر ٣٫٥ ريال', 'السعر ٣٫٦ ريال')
    expect(price).toEqual([
      { type: 'equal', text: 'السعر ' },
      { type: 'delete', text: '٣٫٥' },
      { type: 'insert', text: '٣٫٦' },
      { type: 'equal', text: ' ريال' },
    ])
    expectRebuilds(price, 'السعر ٣٫٥ ريال', 'السعر ٣٫٦ ريال')
    // Keycap sequences start with a punctuation code point but stay whole.
    const keycaps = diffText('1️⃣ #️⃣', '1️⃣ *️⃣')
    expect(keycaps).toEqual([
      { type: 'equal', text: '1️⃣ ' },
      { type: 'delete', text: '#️⃣' },
      { type: 'insert', text: '*️⃣' },
    ])
    expectRebuilds(keycaps, '1️⃣ #️⃣', '1️⃣ *️⃣')
    // A ZWJ family next to punctuation is still one token.
    const family = diffText('👨‍👩‍👧‍👦، وصل', '👨‍👩‍👧‍👦. وصل')
    expect(family).toEqual([
      { type: 'equal', text: '👨‍👩‍👧‍👦' },
      { type: 'delete', text: '،' },
      { type: 'insert', text: '.' },
      { type: 'equal', text: ' وصل' },
    ])
    expectRebuilds(family, '👨‍👩‍👧‍👦، وصل', '👨‍👩‍👧‍👦. وصل')
  })

  it('reports a replaced word as one delete and one insert, never as letter fragments', () => {
    const segments = diffText('وافق المجلس على العقد', 'اعتمد المجلس على العقد')
    expect(segments).toEqual([
      { type: 'delete', text: 'وافق' },
      { type: 'insert', text: 'اعتمد' },
      { type: 'equal', text: ' المجلس على العقد' },
    ])
    expectRebuilds(segments, 'وافق المجلس على العقد', 'اعتمد المجلس على العقد')
  })

  it('treats added tashkeel as a full change by default and as equal with ignoreTashkeel', () => {
    const strict = diffText('محمد', 'مُحَمَّد')
    expect(strict).toEqual([
      { type: 'delete', text: 'محمد' },
      { type: 'insert', text: 'مُحَمَّد' },
    ])
    // The equal segment keeps the original after spelling, marks included.
    expect(diffText('محمد', 'مُحَمَّد', { ignoreTashkeel: true })).toEqual([{ type: 'equal', text: 'مُحَمَّد' }])
    expect(diffText('مُحَمَّد', 'محمد', { ignoreTashkeel: true })).toEqual([{ type: 'equal', text: 'محمد' }])
    expect(diffText('كتب الدرس', 'كَتَبَ الدَّرْسَ', { ignoreTashkeel: true }))
      .toEqual([{ type: 'equal', text: 'كَتَبَ الدَّرْسَ' }])
    // A real word change is still reported with ignoreTashkeel on. The equal
    // segment keeps the after spelling, so only `after` is rebuilt exactly.
    const changed = diffText('محمد', 'مُحَمَّدٌ علي', { ignoreTashkeel: true })
    expect(changed).toEqual([
      { type: 'equal', text: 'مُحَمَّدٌ' },
      { type: 'insert', text: ' علي' },
    ])
    expect(changed.filter(s => s.type !== 'delete').map(s => s.text).join('')).toBe('مُحَمَّدٌ علي')
  })

  it('treats tatweel as a change by default and as equal with ignoreTatweel', () => {
    expect(diffText('عبدالله', 'عـبـدالله')).toEqual([
      { type: 'delete', text: 'عبدالله' },
      { type: 'insert', text: 'عـبـدالله' },
    ])
    expect(diffText('عبدالله', 'عـبـدالله', { ignoreTatweel: true }))
      .toEqual([{ type: 'equal', text: 'عـبـدالله' }])
    expect(diffText('عـبـدالله', 'عبدالله', { ignoreTatweel: true }))
      .toEqual([{ type: 'equal', text: 'عبدالله' }])
  })

  it('never reports a tatweel cluster as a change in char mode with ignoreTatweel', () => {
    // In char mode a tatweel is its own grapheme cluster; its folded key is
    // empty, so it must ride along with the equal text, not become a segment.
    const added = diffText('عبدالله', 'عـبـدالله', { granularity: 'char', ignoreTatweel: true })
    expect(added).toEqual([{ type: 'equal', text: 'عـبـدالله' }])
    const removed = diffText('عـبـدالله', 'عبدالله', { granularity: 'char', ignoreTatweel: true })
    expect(removed).toEqual([{ type: 'equal', text: 'عبدالله' }])
    // A real word change is still reported, with the original after spelling.
    const changed = diffText('عبدالله', 'عـبـدالله الجديد', { granularity: 'char', ignoreTatweel: true })
    expect(changed).toEqual([
      { type: 'equal', text: 'عـبـدالله' },
      { type: 'insert', text: ' الجديد' },
    ])
    expect(changed.filter(s => s.type !== 'delete').map(s => s.text).join('')).toBe('عـبـدالله الجديد')
    // Without the flag the tatweel clusters are real changes.
    expect(diffText('عبدالله', 'عـبـدالله', { granularity: 'char' }).some(s => s.type !== 'equal')).toBe(true)
  })

  it('never reports a lone tashkeel mark as a change with ignoreTashkeel', () => {
    // A mark at the start of the text is its own cluster with an empty key.
    expect(diffText('سلام', 'َسلام', { granularity: 'char', ignoreTashkeel: true }))
      .toEqual([{ type: 'equal', text: 'َسلام' }])
    expect(diffText('', 'َ', { granularity: 'char', ignoreTashkeel: true }))
      .toEqual([{ type: 'equal', text: 'َ' }])
    expect(diffText('سلام', 'َسلام', { ignoreTashkeel: true }))
      .toEqual([{ type: 'equal', text: 'َسلام' }])
  })

  it('keeps empty-key noise in the rebuilt after text without producing a change', () => {
    // A whole side of folded-away tokens: the after text still appears, as equal.
    expect(diffText('نص', 'ـ', { ignoreTatweel: true })).toEqual([
      { type: 'delete', text: 'نص' },
      { type: 'equal', text: 'ـ' },
    ])
    // Trailing noise rides along with the neighbouring segment's text.
    const trailing = diffText('كلمة', 'كلمة ـ', { ignoreTatweel: true })
    expect(trailing.filter(s => s.type !== 'delete').map(s => s.text).join('')).toBe('كلمة ـ')
    expect(trailing.some(s => s.text === 'ـ')).toBe(false)
  })

  it('folds alef variants only with normalizeAlef', () => {
    expect(diffText('احمد', 'أحمد')).toEqual([
      { type: 'delete', text: 'احمد' },
      { type: 'insert', text: 'أحمد' },
    ])
    for (const alef of ['أ', 'إ', 'آ', 'ٱ']) {
      expect(diffText('احمد', `${alef}حمد`, { normalizeAlef: true }))
        .toEqual([{ type: 'equal', text: `${alef}حمد` }])
    }
    // Alef maqsura is not an alef variant.
    expect(diffText('علي', 'على', { normalizeAlef: true })).toEqual([
      { type: 'delete', text: 'علي' },
      { type: 'insert', text: 'على' },
    ])
  })

  it('folds Arabic-Indic and Persian digits to Latin only with normalizeDigits', () => {
    expect(diffText('طلب 123', 'طلب ١٢٣')).toEqual([
      { type: 'equal', text: 'طلب ' },
      { type: 'delete', text: '123' },
      { type: 'insert', text: '١٢٣' },
    ])
    expect(diffText('طلب 123', 'طلب ١٢٣', { normalizeDigits: true }))
      .toEqual([{ type: 'equal', text: 'طلب ١٢٣' }])
    expect(diffText('طلب ۱۲۳', 'طلب 123', { normalizeDigits: true }))
      .toEqual([{ type: 'equal', text: 'طلب 123' }])
    expect(diffText('طلب ١٢٣', 'طلب ١٢٤', { normalizeDigits: true })).toEqual([
      { type: 'equal', text: 'طلب ' },
      { type: 'delete', text: '١٢٣' },
      { type: 'insert', text: '١٢٤' },
    ])
  })

  it('combines ignore options and keeps the after spelling in equal segments', () => {
    const segments = diffText('احمد كتب 123', 'أَحْمَد كـتـب ١٢٣', {
      ignoreTashkeel: true,
      ignoreTatweel: true,
      normalizeAlef: true,
      normalizeDigits: true,
    })
    expect(segments).toEqual([{ type: 'equal', text: 'أَحْمَد كـتـب ١٢٣' }])
  })

  it('diffs mixed Arabic and English text in logical order', () => {
    const segments = diffText('تم تحديث Vue إلى الإصدار 3', 'تم تحديث Vue وReact إلى الإصدار 3')
    expect(segments).toEqual([
      { type: 'equal', text: 'تم تحديث Vue ' },
      { type: 'insert', text: 'وReact ' },
      { type: 'equal', text: 'إلى الإصدار 3' },
    ])
    expectRebuilds(segments, 'تم تحديث Vue إلى الإصدار 3', 'تم تحديث Vue وReact إلى الإصدار 3')
  })

  it('never splits an emoji ZWJ sequence or a flag in word mode', () => {
    const family = '👨‍👩‍👧‍👦'
    const before = `وصلت ${family} اليوم`
    const after = `وصلت ${family} 🇪🇬 اليوم`
    const segments = diffText(before, after)
    expect(segments).toEqual([
      { type: 'equal', text: `وصلت ${family} ` },
      { type: 'insert', text: '🇪🇬 ' },
      { type: 'equal', text: 'اليوم' },
    ])
    expectRebuilds(segments, before, after)
    for (const segment of segments) {
      expect(segment.text).not.toMatch(/^\u200D|\u200D$/)
    }
  })

  it('compares grapheme clusters in char mode without orphaning tashkeel or splitting ZWJ emoji', () => {
    const segments = diffText('محمد', 'محمود', { granularity: 'char' })
    expect(segments).toEqual([
      { type: 'equal', text: 'محم' },
      { type: 'insert', text: 'و' },
      { type: 'equal', text: 'د' },
    ])
    expectRebuilds(segments, 'محمد', 'محمود')

    // A base letter and its marks are one cluster: adding a shadda changes the
    // whole cluster, never orphaning the mark, unless ignoreTashkeel folds it.
    const marked = diffText('رد', 'رَدّ', { granularity: 'char' })
    expect(marked).toEqual([
      { type: 'delete', text: 'رد' },
      { type: 'insert', text: 'رَدّ' },
    ])
    expectRebuilds(marked, 'رد', 'رَدّ')
    expect(diffText('رد', 'رَدّ', { granularity: 'char', ignoreTashkeel: true }))
      .toEqual([{ type: 'equal', text: 'رَدّ' }])

    const family = '👨‍👩‍👧‍👦'
    const emoji = diffText(`🎉${family}`, `🎉${family}🇪🇬`, { granularity: 'char' })
    expect(emoji).toEqual([
      { type: 'equal', text: `🎉${family}` },
      { type: 'insert', text: '🇪🇬' },
    ])
    expectRebuilds(emoji, `🎉${family}`, `🎉${family}🇪🇬`)
  })

  it('keeps whitespace changes visible as their own segments', () => {
    const segments = diffText('مرحبا  بالعالم', 'مرحبا بالعالم')
    expect(segments).toEqual([
      { type: 'equal', text: 'مرحبا' },
      { type: 'delete', text: '  ' },
      { type: 'insert', text: ' ' },
      { type: 'equal', text: 'بالعالم' },
    ])
    expectRebuilds(segments, 'مرحبا  بالعالم', 'مرحبا بالعالم')
  })

  it('matches a reference LCS edit distance on randomized word pairs', () => {
    // Deterministic PRNG so a failure is reproducible.
    let seed = 0x2F6E2B1
    const random = (n: number): number => {
      seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
      return seed % n
    }
    const pool = ['مرحبا', 'يا', 'بالعالم', 'تم', 'حذف', 'هذا', 'النص', 'كتب', 'أحمد', '١٢٣', '،', '.', '!', '؟']
    const sentence = (): string => {
      const parts: string[] = []
      const count = random(14)
      for (let i = 0; i < count; i++) {
        if (i) parts.push(' ')
        parts.push(pool[random(pool.length)]!)
      }
      return parts.join('')
    }
    for (let i = 0; i < 200; i++) {
      const before = sentence()
      const after = sentence()
      const segments = diffText(before, after)
      expectRebuilds(segments, before, after)
      expect({ before, after, cost: editCost(segments) })
        .toEqual({ before, after, cost: referenceCost(before, after) })
    }
  })

  it('matches a reference LCS edit distance on randomized char pairs', () => {
    let seed = 0x51ED270B
    const random = (n: number): number => {
      seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
      return seed % n
    }
    const pool = ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 's', 'v', ' ']
    const text = (): string => Array.from({ length: random(16) }, () => pool[random(pool.length)]!).join('')
    const lcs = (a: string[], b: string[]): number => {
      const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
      for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
          dp[i]![j] = a[i - 1] === b[j - 1] ? dp[i - 1]![j - 1]! + 1 : Math.max(dp[i - 1]![j]!, dp[i]![j - 1]!)
        }
      }
      return dp[a.length]![b.length]!
    }
    for (let i = 0; i < 200; i++) {
      const before = text()
      const after = text()
      const segments = diffText(before, after, { granularity: 'char' })
      expectRebuilds(segments, before, after)
      const cost = segments.reduce((sum, s) => sum + (s.type === 'equal' ? 0 : Array.from(s.text).length), 0)
      const expected = Array.from(before).length + Array.from(after).length - 2 * lcs(Array.from(before), Array.from(after))
      expect({ before, after, cost }).toEqual({ before, after, cost: expected })
    }
  })

  it('diffs a long Arabic document with scattered edits inside the documented 500 ms budget', () => {
    const lines: string[] = []
    for (let i = 0; i < 400; i++) lines.push(`وافق المجلس على تعديل العقد رقم ${i} بتاريخ اليوم`)
    const before = lines.join(' ')
    const edited = [...lines]
    for (let i = 0; i < 20; i++) {
      const index = i * 20 + 5
      edited[index] = edited[index]!.replace('وافق', 'اعتمد').replace('بتاريخ', 'في')
    }
    const after = edited.join(' ')
    const start = performance.now()
    const segments = diffText(before, after)
    const elapsed = performance.now() - start
    // Documented budget: 500 ms for 3600 words with 40 scattered word edits.
    expect(elapsed).toBeLessThan(500)
    expectRebuilds(segments, before, after)
    expect(diffStats(segments)).toEqual({ inserted: 40, deleted: 40, unchanged: 3560 })
  })

  it('diffs wholly different long documents inside the documented 500 ms budget', () => {
    const before = Array.from({ length: 1000 }, (_, i) => `كلمةأ${i}`).join(' ')
    const after = Array.from({ length: 1000 }, (_, i) => `كلمةب${i}`).join(' ')
    const start = performance.now()
    const segments = diffText(before, after)
    const elapsed = performance.now() - start
    // Documented budget: 500 ms for 1000 wholly replaced words (linear-space path).
    expect(elapsed).toBeLessThan(500)
    expectRebuilds(segments, before, after)
    expect(diffStats(segments)).toEqual({ inserted: 1000, deleted: 1000, unchanged: 0 })
  })
})

describe('diffStats', () => {
  it('counts inserted, deleted and unchanged words', () => {
    const segments = diffText('تم حذف هذا النص', 'تم إضافة هذا النص الجديد')
    expect(diffStats(segments)).toEqual({ inserted: 2, deleted: 1, unchanged: 3 })
  })

  it('counts words, not punctuation, symbols or emoji', () => {
    expect(diffStats([
      { type: 'insert', text: 'يا 👋، ' },
      { type: 'delete', text: '!!! ' },
      { type: 'equal', text: 'مرحبا' },
    ])).toEqual({ inserted: 1, deleted: 0, unchanged: 1 })
    expect(diffStats([])).toEqual({ inserted: 0, deleted: 0, unchanged: 0 })
    expect(diffStats(null)).toEqual({ inserted: 0, deleted: 0, unchanged: 0 })
  })

  it('counts the emitted after spelling when tashkeel is ignored', () => {
    expect(diffStats(diffText('محمد كتب', 'مُحَمَّد كَتَبَ', { ignoreTashkeel: true })))
      .toEqual({ inserted: 0, deleted: 0, unchanged: 2 })
  })
})

describe('TextDiff component', () => {
  it('renders insertions with ins inside a dir="auto" container with isolated segments', () => {
    const wrapper = mount(TextDiff, {
      props: { before: 'مرحبا بالعالم', after: 'مرحبا يا بالعالم' },
    })
    const container = wrapper.element as HTMLElement
    expect(container.tagName).toBe('SPAN')
    expect(container.getAttribute('dir')).toBe('auto')
    const ins = wrapper.find('ins')
    expect(ins.element.textContent).toBe('يا ')
    expect(ins.attributes('style')).toContain('unicode-bidi: isolate')
    expect(wrapper.find('del').exists()).toBe(false)
    expect(wrapper.text()).toContain('مرحبا')
    expect(wrapper.text()).toContain('بالعالم')
  })

  it('isolates every segment, including equal text, in its own span', () => {
    const wrapper = mount(TextDiff, {
      props: { before: 'مرحبا بالعالم', after: 'مرحبا يا بالعالم' },
    })
    const visual = wrapper.find('span[aria-hidden="true"]')
    const children = [...visual.element.children]
    expect(children.map(child => child.tagName)).toEqual(['SPAN', 'INS', 'SPAN'])
    expect(children[0]!.textContent).toBe('مرحبا ')
    expect(children[2]!.textContent).toBe('بالعالم')
    for (const child of children) {
      expect((child as HTMLElement).style.unicodeBidi).toBe('isolate')
    }
    // No bare text nodes: every segment is an isolated element.
    for (const node of visual.element.childNodes) {
      expect(node.nodeType).not.toBe(3)
    }
  })

  it('uses only logical CSS for the visually hidden alternative', () => {
    const wrapper = mount(TextDiff, {
      props: { before: 'مرحبا', after: 'مرحبا يا بالعالم' },
    })
    const hidden = wrapper.find('span[lang="ar"]').element.parentElement as HTMLElement
    expect(hidden.style.inlineSize).toBe('1px')
    expect(hidden.style.blockSize).toBe('1px')
    expect(hidden.style.width).toBe('')
    expect(hidden.style.height).toBe('')
    expect(hidden.getAttribute('style')).not.toMatch(/(^|;|\s)(width|height)\s*:/)
  })

  it('renders deletions with del and keeps both spellings available', () => {
    const wrapper = mount(TextDiff, {
      props: { before: 'تم حذف هذا النص', after: 'تم هذا النص', as: 'p', class: 'review' },
    })
    expect((wrapper.element as HTMLElement).tagName).toBe('P')
    expect(wrapper.classes()).toContain('review')
    expect(wrapper.find('del').element.textContent).toBe('حذف ')
    expect(wrapper.find('del').attributes('style')).toContain('unicode-bidi: isolate')
    expect(wrapper.find('ins').exists()).toBe(false)
  })

  it('hides the visual diff from screen readers and announces changes in Arabic and English', () => {
    const wrapper = mount(TextDiff, {
      props: { before: 'مرحبا بالعالم', after: 'مرحبا يا بالعالم' },
    })
    const visual = wrapper.find('span[aria-hidden="true"]')
    expect(visual.exists()).toBe(true)
    expect(visual.find('ins').exists()).toBe(true)
    const arabic = wrapper.find('span[lang="ar"]')
    const english = wrapper.find('span[lang="en"]')
    expect(arabic.attributes('dir')).toBe('rtl')
    expect(english.attributes('dir')).toBe('ltr')
    expect(arabic.text()).toBe('أُضيف: «يا».')
    expect(english.text()).toBe('Inserted: “يا”.')
    // The hidden alternative also reads the revised text.
    expect(wrapper.findAll('span[dir="auto"]').at(-1)!.text()).toBe('مرحبا يا بالعالم')
  })

  it('announces deletions and reports no changes for identical texts', () => {
    const removed = mount(TextDiff, {
      props: { before: 'تم حذف هذا النص', after: 'تم هذا النص' },
    })
    expect(removed.find('span[lang="ar"]').text()).toBe('حُذف: «حذف».')
    expect(removed.find('span[lang="en"]').text()).toBe('Deleted: “حذف”.')

    const same = mount(TextDiff, { props: { before: 'مرحبا', after: 'مرحبا' } })
    expect(same.find('ins').exists()).toBe(false)
    expect(same.find('del').exists()).toBe(false)
    expect(same.find('span[lang="ar"]').text()).toBe('لا تغييرات.')
    expect(same.find('span[lang="en"]').text()).toBe('No changes.')
  })

  it('passes the ignore options through to the diff', () => {
    const wrapper = mount(TextDiff, {
      props: { before: 'محمد', after: 'مُحَمَّد', ignoreTashkeel: true },
    })
    expect(wrapper.find('ins').exists()).toBe(false)
    expect(wrapper.find('del').exists()).toBe(false)
    expect(wrapper.find('span[aria-hidden="true"]').text()).toBe('مُحَمَّد')
    expect(wrapper.find('span[lang="ar"]').text()).toBe('لا تغييرات.')
  })
})