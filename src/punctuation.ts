import { classifyChar } from './bidi'

export interface PunctuationOptions {
  /** Direction of the punctuation and numeric conversions. Default: 'arabic'. */
  to?: 'arabic' | 'latin'
  /** Style for balanced double quotes. Default: 'keep'. */
  quotes?: 'keep' | 'guillemets' | 'curly' | 'straight'
  /** Fold three consecutive periods to U+2026. Default: false. */
  ellipsis?: boolean
  /** Fix spaces around Arabic sentence marks. Default: true. */
  spacing?: boolean
}

export type PunctuationIssueCode = 'comma' | 'semicolon' | 'question' | 'quote' | 'ellipsis'
  | 'percent' | 'decimal' | 'spacing'

/** One edit in the original string, in UTF-16 code units. Insertions have length zero. */
export interface PunctuationIssue {
  code: PunctuationIssueCode
  index: number
  length: number
  found: string
  suggestion: string
}

// Group 1 protects code spans, links and email before the single-code-point
// fallback. Bound speculative matches so a long word takes linear time.
const TOKENS = /((`+).*?\2|(?:\/\/|www\.|mailto:|[a-z\d-]{1,63}\.[a-z]{2,24}[/?#])[^\s<>`"“”«»]+|[\p{L}\p{M}\p{Nd}._%+-]{1,64}@[\p{L}\p{Nd}-]+(?:\.[\p{L}\p{Nd}-]+)+)|\.\.\.|[ \u00A0]+|./gisu
const INDIC = /[٠-٩۰-۹]/u
const LETTER = /^\p{L}/u
const MARKS = [
  ['comma', ',', '،'],
  ['semicolon', ';', '؛'],
  ['question', '?', '؟'],
] as const
const QUOTES = { guillemets: '«»', curly: '“”', straight: '""' }

function scan(text: string, options: PunctuationOptions): PunctuationIssue[] {
  const { to = 'arabic', quotes = 'keep', ellipsis = false, spacing = true } = options
  const arabic = to === 'arabic'
  const pair = quotes === 'keep' ? undefined : QUOTES[quotes]
  const stack: { index: number, close: string }[] = []
  const issues: PunctuationIssue[] = []
  function edit(code: PunctuationIssueCode, index: number, length: number, suggestion: string) {
    const found = text.slice(index, index + length)
    if (found !== suggestion) issues.push({ code, index, length, found, suggestion })
  }

  // The last two strong offsets also tell us whether a quote encloses only
  // foreign text. Digits, combining marks and punctuation never set direction.
  let lastArabic = -1
  let lastOther = -1
  let spaces = 0
  for (const match of text.matchAll(TOKENS)) {
    const ch = match[0]
    const i = match.index!
    const before = text[i - 1] ?? ''
    const after = text[i + 1] ?? ''
    const precedingSpaces = spaces
    spaces = 0
    if (ch[0] === ' ' || ch[0] === '\u00A0') {
      spaces = ch.length
      continue
    }
    if (ch === '...') {
      if (ellipsis && lastArabic >= lastOther) edit('ellipsis', i, 3, '…')
      continue
    }
    if (match[1] || LETTER.test(ch)) {
      // Strong characters within an opaque span still set the context for
      // punctuation *outside* it. Only the order of the offsets matters.
      let offset = i
      for (const char of ch) {
        if (LETTER.test(char) && char !== 'ـ') {
          if (classifyChar(char) === 'R' && /\p{Script=Arabic}/u.test(char)) lastArabic = offset
          else lastOther = offset
        }
        offset += char.length
      }
      continue
    }

    if (pair && /["“”«»]/u.test(ch)) {
      if (quotes === 'straight' && ch === '"') continue
      const open = stack[stack.length - 1]
      // Straight quotes have no intrinsic direction. A word starting after a
      // space or opening bracket can start another quotation at the same style.
      const nested = ch === '"' && /[\s([{]/u.test(before) && /[\p{L}\p{N}]/u.test(after)
      if (open?.close === ch && !nested) {
        stack.pop()
        if (lastArabic > open.index || (lastOther < open.index && lastArabic >= lastOther)) {
          edit('quote', open.index, 1, pair[0]!)
          edit('quote', i, 1, pair[1]!)
        }
      }
      else if (ch === '"' || ch === '“' || ch === '«') {
        stack.push({ index: i, close: ch === '“' ? '”' : ch === '«' ? '»' : '"' })
      }
      else {
        // Don't pair across a mismatched closer or make it match on a second pass.
        stack.length = 0
      }
      continue
    }

    if ((ch === '%' || ch === '٪') && INDIC.test(before)) {
      edit('percent', i, 1, arabic ? '٪' : '%')
      continue
    }
    // Numeric commas take precedence over prose commas. In particular, don't
    // turn 1,000 into 1،000 just because the preceding word was Arabic.
    if (/[.,٫٬]/u.test(ch) && /\p{Nd}/u.test(before) && /\p{Nd}/u.test(after)) {
      if (INDIC.test(before) && INDIC.test(after)) {
        const decimal = ch === '.' || ch === '٫'
        edit('decimal', i, 1, arabic ? (decimal ? '٫' : '٬') : (decimal ? '.' : ','))
      }
      continue
    }

    const mark = MARKS.find(([, latin, local]) => ch === latin || ch === local)
    if (!mark || lastOther > lastArabic) continue
    const [code, latin, local] = mark
    const replacement = lastArabic < 0 ? ch : arabic ? local : latin
    const adjust = spacing && replacement === local
    if (adjust && precedingSpaces) edit('spacing', i - precedingSpaces, precedingSpaces, '')
    edit(code, i, 1, replacement)
    if (adjust && LETTER.test(text.slice(i + 1, i + 3))) {
      edit('spacing', i + 1, 0, ' ')
    }
  }
  // Openers are emitted only once a matching closer is known.
  return pair ? issues.sort((a, b) => a.index - b.index) : issues
}

/** Sorted, non-overlapping suggestions. Non-text input has no issues. */
export function findPunctuationIssues(text: string | null | undefined, options?: PunctuationOptions): PunctuationIssue[] {
  try {
    return typeof text === 'string' && text ? scan(text, options ?? {}) : []
  }
  catch {
    return []
  }
}

/** @internal Share the preview's scan with the formatter. */
export function applyPunctuationIssues(text: string | null | undefined, issues: readonly PunctuationIssue[]): string {
  if (typeof text !== 'string') return ''
  let result = ''
  let from = 0
  for (const { index, length, suggestion } of issues) {
    result += text.slice(from, index) + suggestion
    from = index + length
  }
  return result + text.slice(from)
}

/** Localize punctuation in plain text without rewriting the digits or adding bidi controls. */
export function localizePunctuation(text: string | null | undefined, options?: PunctuationOptions): string {
  return applyPunctuationIssues(text, findPunctuationIssues(text, options))
}
