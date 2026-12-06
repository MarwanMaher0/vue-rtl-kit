import { stripBidiControls } from './bidi'

/** Cleanup for stored text, not search-key folding. All seven rules default to true. */
export interface TextFixOptions {
  /** Primary language of the field, e.g. 'ar' (default), 'fa-IR' or 'ur-PK'. */
  locale?: string
  /** Map keheh, farsi yeh, heh goal and heh with yeh above, except in fa and ur. */
  letters?: boolean
  /** Correct allowlisted lookalikes within Arabic words or a single one at either edge. */
  lookalikes?: boolean
  /** Unfold Arabic presentation forms with a Unicode compatibility decomposition. */
  presentationForms?: boolean
  /** Keep one medial U+0640 (kashida) between Arabic letters. Remove stray stretches. */
  tatweel?: boolean
  /** Collapse space/NBSP runs to one ASCII space, without trimming or changing line breaks. */
  spaces?: boolean
  /** Remove Unicode directional controls, including isolates and overrides. */
  bidiControls?: boolean
  /** Remove zero-width characters, except Persian ZWNJ and emoji ZWJ sequences. */
  zeroWidth?: boolean
}

export type TextIssueCode = 'letter-variant' | 'lookalike' | 'presentation-form' | 'tatweel'
  | 'extra-space' | 'bidi-control' | 'zero-width'

/** A replacement of the half-open UTF-16 range [start, end) in the original text. */
export interface TextIssue {
  code: TextIssueCode
  start: number
  end: number
  found: string
  suggested: string
}

const VARIANTS: Record<string, string> = { 'ک': 'ك', 'ی': 'ي', 'ہ': 'ه', 'ۀ': 'ه' }
const LOOKALIKES: Record<string, string> = { 'I': 'ا', 'l': 'ا', 'І': 'ا', 'Ӏ': 'ا', 'o': 'ه', 'о': 'ه' }
const PRESENTATION = /^[\uFB50-\uFDFF\uFE70-\uFEFC]$/u
const ZERO_WIDTH = /^[\u200B-\u200D\u2060\uFEFF]$/u
const ARABIC_LETTER = /^(?=\p{Script=Arabic})\p{L}$/u
const FOREIGN_LETTER = /^(?=[\p{Script=Latin}\p{Script=Cyrillic}])\p{L}$/u
const MARK = /^\p{M}$/u
const UNITS = /[ \u00A0]+|ـ+|\p{Extended_Pictographic}(?:[\p{Emoji_Modifier}\uFE0E\uFE0F]*\u200D\p{Extended_Pictographic})+|./gsu

// Each source range owns its eventual replacement, even when a ligature
// expands to several letters. Context rules work on this projection rather
// than re-indexing a modified string or emitting overlapping diagnostics.
interface SourceUnit {
  start: number
  found: string
  code?: TextIssueCode
  suggested: string
}
interface Part {
  text: string
  unit: SourceUnit
}

function correctLookalikes(parts: Part[], skipTatweel: boolean): void {
  // Read whole foreign runs: never correct a prefix or suffix of a word like
  // 'hello'. Stray tatweel will disappear; it cannot delimit those runs.
  const letters = parts.filter(p => !MARK.test(p.text) && !(skipTatweel && p.text === 'ـ'))
  for (let i = 0; i < letters.length;) {
    const start = i
    if (!FOREIGN_LETTER.test(letters[i++]!.text)) continue
    let allowed = Boolean(LOOKALIKES[letters[start]!.text])
    while (i < letters.length && FOREIGN_LETTER.test(letters[i]!.text)) {
      if (!LOOKALIKES[letters[i++]!.text]) allowed = false
    }
    if (!allowed) continue
    const left = start > 0 && ARABIC_LETTER.test(letters[start - 1]!.text)
    const right = i < letters.length && ARABIC_LETTER.test(letters[i]!.text)
    if ((left && right) || ((left || right) && i === start + 1)) {
      for (let j = start; j < i; j++) {
        const part = letters[j]!
        part.text = LOOKALIKES[part.text]!
        part.unit.code = 'lookalike'
      }
    }
  }
}

function cleanTatweel(parts: Part[]): void {
  // Between two base characters (marks are transparent), retain the first
  // stretch iff both bases are Arabic letters. Include decomposed glyphs and
  // the newly corrected lookalikes when deciding what is a medial kashida.
  let leftArabic = false
  let pending: Part | undefined
  const remove = (part: Part) => {
    part.text = ''
    part.unit.code ??= 'tatweel'
  }
  for (const part of parts) {
    if (part.text === 'ـ') {
      if (leftArabic && !pending) pending = part
      else remove(part)
    }
    else if (!MARK.test(part.text)) {
      leftArabic = ARABIC_LETTER.test(part.text)
      if (pending && !leftArabic) remove(pending)
      pending = undefined
    }
  }
  if (pending) remove(pending)
}

function scan(text: string, options: TextFixOptions): TextIssue[] {
  const locale = typeof options.locale === 'string' ? options.locale.trim().toLowerCase().split(/[-_]/, 1)[0] : 'ar'
  const letters = options.letters !== false && locale !== 'fa' && locale !== 'ur'
  const { presentationForms = true, tatweel = true, spaces = true, bidiControls = true, zeroWidth = true, lookalikes = true } = options
  const units: SourceUnit[] = []
  const parts: Part[] = []
  for (const match of text.matchAll(UNITS)) {
    const found = match[0]
    const unit: SourceUnit = { found, start: match.index!, suggested: '' }
    units.push(unit)
    let value = found
    if (presentationForms && PRESENTATION.test(found)) {
      value = found.normalize('NFKC')
      unit.code = 'presentation-form'
    }
    else if (zeroWidth && ZERO_WIDTH.test(found) && !(found === '\u200C' && locale === 'fa')) {
      unit.code = 'zero-width'
      continue
    }
    else if (bidiControls && !stripBidiControls(found)) {
      unit.code = 'bidi-control'
      continue
    }
    for (const ch of value) {
      if (letters && VARIANTS[ch]) {
        parts.push({ text: VARIANTS[ch]!, unit })
        unit.code ??= 'letter-variant'
      }
      else parts.push({ text: ch, unit })
    }
  }

  if (lookalikes) correctLookalikes(parts, tatweel)
  if (tatweel) cleanTatweel(parts)
  let afterSpace = false
  for (const { text: ch, unit } of parts) {
    if (!ch) continue
    if (spaces && (ch === ' ' || ch === '\u00A0')) {
      if (!afterSpace) unit.suggested += ' '
      unit.code ??= 'extra-space'
      afterSpace = true
    }
    else {
      unit.suggested += ch
      afterSpace = false
    }
  }
  const issues: TextIssue[] = []
  for (const { code, start, found, suggested } of units) {
    if (code && suggested !== found) issues.push({ code, start, end: start + found.length, found, suggested })
  }
  return issues
}

/** Sorted, non-overlapping edits on the original string. Returns [] for non-text; never throws. */
export function findTextIssues(text: string | null | undefined, options?: TextFixOptions): TextIssue[] {
  try {
    return typeof text === 'string' && text ? scan(text, options ?? {}) : []
  }
  catch {
    return []
  }
}

/** @internal Apply the already computed edits; shared by the preview and directive. */
export function applyTextIssues(text: string, issues: readonly TextIssue[]): string {
  if (!issues.length) return text
  let from = 0
  let result = ''
  for (const { start, end, suggested } of issues) {
    result += text.slice(from, start) + suggested
    from = end
  }
  return result + text.slice(from)
}

/** Apply the enabled rules, leaving already-clean text unchanged. Returns '' for non-text. */
export function fixArabicText(text: string | null | undefined, options?: TextFixOptions): string {
  return typeof text === 'string' ? applyTextIssues(text, findTextIssues(text, options)) : ''
}
