/** Arabic line justification with tatweel (U+0640), in logical string order. */
const TATWEEL = '\u0640'
const MAX_PER_WORD = 3

// A conservative allowlist for the standard Arabic alphabet. A dual-joining
// letter can take either side of the join; a right-joining one only the second.
const DUAL = 'بئتثجحخسشصضطظعغفقكلمنهىي'
const ALEF = 'اآأإٱ'
const RIGHT = ALEF + 'دذرزوةؤ'

function stripTatweel(text: string): string {
  return typeof text === 'string' ? text.replace(/\u0640/g, '') : ''
}

function pointsIn(clean: string): number[] {
  const seen: number[] = []
  const sad: number[] = []
  const others: number[] = []
  for (let i = 1; i < clean.length; i++) {
    const before = clean[i - 1]!
    const after = clean[i]!
    if (!DUAL.includes(before) || !(DUAL.includes(after) || RIGHT.includes(after))) continue
    if (before === 'ل' && ALEF.includes(after)) continue
    const group = 'سش'.includes(before) ? seen : 'صض'.includes(before) ? sad : others
    group.push(i)
  }
  return seen.concat(sad, others)
}

/** UTF-16 insertion offsets in the word *without* existing tatweels. Joins
 * after س/ش come first, then ص/ض, then other joins, each in logical order.
 * Adjacent characters must both be letters, so marks and join controls are
 * never crossed and lam-alef ligatures (including alef variants) stay intact.
 */
export function kashidaPoints(word: string): number[] {
  return pointsIn(stripTatweel(word))
}

function stretchAt(word: string, points: number[], count: number): string {
  // One complete round visits every point. Give the remainder to the best
  // joins; appending to the preceding letter keeps every offset stable.
  const letters = word.split('')
  const rounds = Math.floor(count / points.length)
  const extra = count % points.length
  for (let rank = 0; rank < Math.min(count, points.length); rank++) {
    letters[points[rank]! - 1] += TATWEEL.repeat(rounds + Number(rank < extra))
  }
  return letters.join('')
}

/** Replace existing tatweels with `count` distributed over successive rounds
 * of the priority list. With no eligible join, preserve the original input.
 */
export function stretchWord(word: string, count: number): string {
  const clean = stripTatweel(word)
  const points = pointsIn(clean)
  if (!points.length || !Number.isFinite(count)) return word
  try {
    return stretchAt(clean, points, Math.max(0, Math.floor(count)))
  }
  catch {
    // The requested output may exceed the engine's maximum string length.
    return word
  }
}

/** Fit a single line without changing spaces. Visit each eligible word once
 * per round, accepting at most three tatweels per word. Measure whole lines:
 * contextual shaping means an isolated tatweel's width is not additive.
 * `added` counts tatweels inserted into the stripped baseline, not net growth.
 */
export function justifyLine(text: string, targetUnits: number, measure: (text: string) => number): { text: string, added: number } {
  const unchanged = { text, added: 0 }
  const clean = stripTatweel(text)
  const parts = clean.split(/(\s+)/)
  const words = []
  for (let i = 0; i < parts.length; i += 2) {
    const word = parts[i]!
    const points = pointsIn(word)
    if (points.length) words.push({ i, word, points })
  }
  if (!words.length || Number.isNaN(targetUnits)) return unchanged

  try {
    let width = measure(clean)
    let result = { text: clean, added: 0 }
    if (!Number.isFinite(width) || width < 0) return unchanged
    if (width >= targetUnits) return result
    for (let n = 1; n <= MAX_PER_WORD; n++) {
      for (const { i, word, points } of words) {
        parts[i] = stretchAt(word, points, n)
        const candidate = parts.join('')
        const next = measure(candidate)
        if (!Number.isFinite(next) || next <= width) return unchanged
        if (next > targetUnits) return result
        result = { text: candidate, added: result.added + 1 }
        if (next === targetUnits) return result
        width = next
      }
    }
    return result
  }
  catch {
    // A failing measurer isn't a reason to partially rewrite a heading.
    return unchanged
  }
}
