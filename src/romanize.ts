/**
 * Latin spellings of Arabic personal names, for the passport name, the bank
 * transfer, the shipping label and the English e-mail of an Arabic form.
 *
 * Two schemes, both pure, deterministic and table driven:
 *
 * - `'icao'` follows the recommended transliteration for Standard Arabic in
 *   ICAO Doc 9303 Part 3, Appendix B (sections B.5.4 to B.5.6, 8th edition,
 *   2021), the table States use for the machine-readable zone of passports.
 *   Upper-case `A`-`Z` only, one code per letter, `X` as the escape that marks
 *   a letter Latin has no single character for (`ح` is `XH`, `ش` is `XSH`),
 *   no vowels added, reversible.
 * - `'simple'` is this library's readable mixed-case spelling for a UI
 *   (`Abd al-Aziz`, `Marwan`, `Salwa`). Its rules are listed on
 *   {@link romanizeArabic}; it follows no published standard.
 *
 * Shared steps: Arabic presentation forms (the `ﷲ` ligature, the lam-alef
 * ligatures, shaped letters) are folded to their base letters, Arabic-Indic
 * and Persian digits become `0`-`9`, the Arabic comma, semicolon, question
 * mark and decimal marks become their ASCII twins, tatweel and bidi controls
 * are removed, and everything that is not Arabic script — Latin letters,
 * spaces, punctuation, digits, emoji — passes through unchanged.
 */

/** The romanization {@link romanizeArabic} writes. */
export type RomanizeScheme = 'icao' | 'simple'

/** Options for {@link romanizeArabic}. */
export interface RomanizeOptions {
  /**
   * `'simple'` (default) writes a readable mixed-case spelling for a UI.
   * `'icao'` writes the upper-case ICAO Doc 9303 transliteration used in the
   * machine-readable zone of passports.
   */
  scheme?: RomanizeScheme
}

/**
 * ICAO Doc 9303 Part 3, B.5.4 (Standard Arabic) and B.5.6 (Persian, Urdu and
 * Pashto letters), plus veh `V` and feh with three dots below `XF`, indexed
 * by code point from U+0621: `ء` XE, `آ` XAA, `أ` XAE, `ؤ` U, `إ` I, `ئ` XI,
 * `ا` A, `ب` B, `ة` XTA, `ت` T, `ث` XTH, `ج` J, `ح` XH, `خ` XKH, `د` D,
 * `ذ` XDH, `ر` R, `ز` Z, `س` S, `ش` XSH, `ص` XSS, `ض` XDZ, `ط` XTT, `ظ` XZZ,
 * `ع` E, `غ` G, `ف` F, `ق` Q, `ك` K, `ل` L, `م` M, `ن` N, `ه` H, `و` W,
 * `ى` XAY, `ي` Y, `ٱ` XXA, then `ٹ` XXT, `ټ` XRT, `پ` P, `ځ` XKE, `څ` XXH,
 * `چ` XC, `ڈ` XXD, `ډ` XDR, `ڑ` XXR, `ړ` XRR, `ږ` XRX, `ژ` XJ, `ښ` XXS,
 * `ڤ` V, `ڥ` XF, `ک` XKK, `ګ` XXK, `ڭ` XNG, `گ` XGG, `ں` XNN, `ڼ` XXN,
 * `ھ` XDO, `ۀ` XYH, `ہ` XXG, `ۂ` XGE, `ۃ` XTG, `ی` XYA, `ۍ` XXY, `ې` Y,
 * `ے` XYB, `ۓ` XBE. A final `ة` is XAH (handled in code). Empty entries,
 * the Maghrib letters of B.5.8 among them, are not transliterated.
 */
const ICAO = 'XE,XAA,XAE,U,I,XI,A,B,XTA,T,XTH,J,XH,XKH,D,XDH,R,Z,S,XSH,XSS,XDZ,XTT,XZZ,E,G,,,,,,,F,Q,K,L,M,N,H,W,XAY,Y,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,XXA,,,,,,,,XXT,,,XRT,,P,,,XKE,,,,XXH,XC,,XXD,XDR,,,,,,,,XXR,,XRR,,,XRX,,XJ,,XXS,,,,,,,,,,V,XF,,,,XKK,,XXK,,XNG,,XGG,,,,,,,,,,,XNN,,XXN,,XDO,,XYH,XXG,XGE,XTG,,,,,,,,,XYA,XXY,,,Y,,XYB,XBE'.split(',')

/**
 * The consonants of the `simple` scheme, indexed by code point from U+0621:
 * hamza, the hamza seats and ain `'` (silent at the start of a word),
 * `ب` b, `ت` t, `ث` th, `ج` j, `ح` h, `خ` kh, `د` d, `ذ` dh, `ر` r, `ز` z,
 * `س` s, `ش` sh, `ص` s, `ض` d, `ط` t, `ظ` z, `غ` gh, `ف` f, `ق` q, `ك` k,
 * `ل` l, `م` m, `ن` n, `ه` h, `و` w, `ي` y, `پ` p, `چ` ch, `ژ` zh, `ڤ` v,
 * `ڥ` v, `ک` k, `گ` g, `ھ` h, `ہ` h. `و` and `ي` are listed with their consonant values; the code
 * decides when they are the long vowels `u` and `i`.
 */
const SIMPLE = "',,',',',',,b,t,t,th,j,h,kh,d,dh,r,z,s,sh,s,d,t,z,',gh,,,,,,,f,q,k,l,m,n,h,w,,y,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,p,,,,,,,,ch,,,,,,,,,,,,,,,,,,zh,,,,,,,,,,,,v,v,,,,k,,,,,,g,,,,,,,,,,,,,,,h,,,h".split(',')

/** The table code of a letter, `''` when it has none. */
function code(codes: string[], letter: string): string {
  return codes[letter.charCodeAt(0) - 0x621] || ''
}

/**
 * The `simple` scheme's override list: nineteen words whose usual spelling
 * the rules cannot read from bare letters (the short vowels are not written
 * and the letters suggest another reading), the name connectors among them.
 * This small fixed list is the only word list in the module. Keyed by the
 * ICAO code of the letters as typed (`EBD` is `عبد`, `MXHMD` is `محمد`), used
 * only when the word carries no tashkeel, and written with their own capital
 * (none for the connectors).
 */
const SIMPLE_OVERRIDES: Record<string, string> = {
  EBD: 'Abd', // عبد
  BN: 'bin', // بن
  ABN: 'ibn', // ابن
  BNT: 'bint', // بنت
  MXHMD: 'Muhammad', // محمد
  EMR: 'Umar', // عمر
  EMRW: 'Amr', // عمرو
  XHSYN: 'Husayn', // حسين
  ZYNB: 'Zaynab', // زينب
  LYLXAY: 'Layla', // ليلى
  MRYM: 'Maryam', // مريم
  XAESAMXTA: 'Usama', // أسامة
  MXSSXTTFXAY: 'Mustafa', // مصطفى
  EXTHMAN: 'Uthman', // عثمان
  ZYD: 'Zayd', // زيد
  HND: 'Hind', // هند
  BKR: 'Bakr', // بكر
  BDR: 'Badr', // بدر
  XHYAXTA: 'Hayat', // حياة
}

/** Tanween, the Quranic annotation signs and the other marks that are not written. */
const OTHER_MARK = /[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED]/

/**
 * Presentation forms: NFKC folds them to base letters. The isolated tashkeel
 * forms come back as a space and the mark, so the result is trimmed (which
 * also drops U+FEFF, the byte order mark).
 */
const PRESENTATION = /[\uFB50-\uFDFF\uFE70-\uFEFF]/g

/** Arabic-Indic and Persian digits. */
const DIGIT = /[\u0660-\u0669\u06F0-\u06F9]/g

/** Tatweel, bidi controls (the Arabic letter mark included), ZWNJ and ZWJ. */
const REMOVED = /[\u0640\u061C\u200C-\u200F\u202A-\u202E\u2066-\u2069]/g

/** A run of Arabic letters and marks: one word. */
const ARABIC_WORD = /[\u0610-\u061A\u0620-\u065F\u066E-\u06D3\u06D5-\u06EF\u06FA-\u06FF]+/g

/** One letter of a word with the marks written on it. */
interface Letter {
  /** The letter. */
  c: string
  /** The written short vowel: `a`, `u`, `i`, `''` for sukun, absent when unmarked. */
  v?: string
  /** Shadda. */
  s?: boolean
}

/**
 * Split a word into letters with their marks. Tanween and other marks are
 * dropped. The superscript alef stays as a letter: it has no ICAO code
 * (B.5.5.13) and is a long a in the `simple` scheme.
 */
function lettersOf(word: string): Letter[] {
  const letters: Letter[] = []
  for (const char of word) {
    const last = letters[letters.length - 1]
    // fatha, damma, kasra, shadda, sukun are U+064E to U+0652.
    const mark = char.charCodeAt(0) - 0x64E
    if (mark >= 0 && mark < 5) {
      if (last && mark === 3) last.s = true
      else if (last) last.v = 'aui'[mark] || ''
    }
    else if (!OTHER_MARK.test(char)) {
      letters.push({ c: char })
    }
  }
  return letters
}

/** The letters of a word without their marks. */
function bareOf(letters: Letter[]): string {
  return letters.map(letter => letter.c).join('')
}

/** `true` when a word starts with the definite article and has at least two letters after it. */
function hasArticle(letters: Letter[]): boolean {
  return /^[اٱ]ل../.test(bareOf(letters))
}

/** `عبدالعزيز` is the two name parts `عبد` and `العزيز` (ICAO B.5.9 splits it the same way). */
function splitAbd(letters: Letter[]): Letter[][] {
  return /^عبد[اٱ]ل../.test(bareOf(letters)) ? [letters.slice(0, 3), letters.slice(3)] : [letters]
}

/** One name part in the ICAO scheme. */
function icaoPart(letters: Letter[]): string {
  const article = hasArticle(letters)
  return letters.map((letter, index) => {
    const value = letter.c === 'ة' && index === letters.length - 1 ? 'XAH' : code(ICAO, letter.c)
    // Shadda doubles (B.5.5.11), except on the letter after the article: the
    // table does not write sun-letter assimilation (B.5.3), and that is what
    // the shadda marks there. The same rule covers the lam of الله.
    return letter.s && !(article && index === 2) ? value + value : value
  }).join('')
}

/** Consonants a final consonant cluster may start with: ain, l, m, n, r, w, y. */
const SONORANT = /[علمنروي]/

/**
 * The long vowels of a word in the `simple` scheme, by letter index: `a` for
 * alef (not at the start), alef maqsura and a final `ة` (`t` after alef),
 * `u` and `i` for a waw or ya that is not a consonant, and `ay` for the ya
 * of the diminutive (`هويدا` Huwayda). Consonants have no entry.
 */
function longVowels(units: Letter[]): string[] {
  const long: string[] = []
  units.forEach(({ c, v, s }, index) => {
    const previous = units[index - 1]
    const next = units[index + 1]
    if (c === 'ى' || (c === 'ة' && !next)) {
      // Final ة after alef is the t of Hayat, Najat; elsewhere ة and ى are a.
      long[index] = c === 'ة' && previous && previous.c === 'ا' ? 't' : 'a'
    }
    else if (/ا|\u0670/.test(c)) {
      // Alef and the superscript alef.
      if (index) long[index] = 'a'
    }
    else if (
      /[وي]/.test(c) && !long[index] && previous
      // A mark or shadda of its own makes it a consonant.
      && v == null && !s
      // Before alef it starts a syllable (Marwan, Salwa, Ziyad).
      && !(next && /[اى]/.test(next.c))
      // After a long vowel it starts a syllable (Fa'iz). After a fatha, written
      // or the unwritten one of a word-initial أ, it closes one (Zaynab, Ayman).
      && !long[index - 1] && (previous.v || (index === 1 && previous.c === 'أ' ? 'a' : '')) !== 'a'
    ) {
      // Waw before ya is the w of the diminutive: Huwayda, Kuwayt, Suwayd.
      if (c === 'و' && next && next.c === 'ي') long[index + 1] = 'ay'
      else long[index] = c === 'و' ? 'u' : 'i'
    }
  })
  return long
}

/** One name part in the `simple` scheme, before capitalisation. */
function simplePart(letters: Letter[]): string {
  const article = hasArticle(letters)
  const core = article ? letters.slice(2) : letters
  const bare = core.map(letter => code(ICAO, letter.c)).join('')
  // Allah: the article and the lam of له are one word.
  if (article && bare === 'LH') return 'Allah'
  let out = core.some(letter => letter.v != null || letter.s) ? '' : SIMPLE_OVERRIDES[bare] || ''
  if (!out) {
    let latin = ''
    // Alef, alef wasla, the hamza seats, hamza and ain are silent at the start of a word.
    const silent = /^[اٱأإءع]/.test(bareOf(core))
    const long = longVowels(core)
    let short = false
    core.forEach((letter, index) => {
      if (long[index]) {
        latin += long[index]
        short = false
        return
      }
      const { c } = letter
      const first = !index
      const next = core[index + 1]
      const following = next ? next.c : ''
      const before = long[index - 1]
      const after = long[index + 2]
      const value = first && silent ? '' : code(SIMPLE, c)
      latin += letter.s && !(article && first) ? value + value : value
      let vowel = letter.v
      if (next && long[index + 1]) {
        vowel = ''
      }
      else if (vowel == null) {
        vowel = ''
        // A consonant may close a syllable after a short vowel when the next
        // consonant is not doubled and is not last, or is a final hamza
        // (Bad'), or ends a falling cluster in a word that does not start
        // with a silent letter (Shams, Hind; Anas). After a long i a sonorant
        // may close one (Film, Nirmin).
        const closes = next && !letter.s && !next.s && (short
          ? index + 2 < core.length || following === 'ء' || (!silent && SONORANT.test(c) && !SONORANT.test(following))
          : before === 'i' && SONORANT.test(c))
        if (next ? !closes : first && silent) {
          vowel = /[إئ]/.test(c) || before === 'a' || (following === 'ي' && after === 'a')
            ? 'i'
            : before === 'u' || following === 'ؤ' || (following === 'ع' && after === 'a') || after === 'ay' ? 'u' : 'a'
        }
      }
      latin += vowel
      short = vowel !== ''
    })
    // Every name part starts with a capital.
    out = capitalize(latin)
  }
  return article ? `al-${out}` : out
}

/** Upper-case the first letter. */
function capitalize(latin: string): string {
  return latin.charAt(0).toUpperCase() + latin.slice(1)
}

/** Romanize one Arabic word, which may be two name parts. */
function romanizeWord(word: string, icao: boolean): string {
  if (icao) return splitAbd(lettersOf(word)).map(icaoPart).join(' ')
  // Persian and Urdu forms the `simple` scheme reads as the Arabic letter
  // (`ک`, `ھ` and `ہ` have their own entries in the table; `ٱ` is silent
  // like alef), and `آ` is a hamza followed by a long a.
  const folded = word.replace(/[یېے]/g, 'ي').replace(/ۃ/g, 'ة').replace(/آ/g, 'أا')
  return splitAbd(lettersOf(folded)).map(simplePart).join(' ')
}

/**
 * Write an Arabic name, or any Arabic text, in Latin letters.
 *
 * Both schemes first fold presentation forms (`ﷲ` becomes `الله`, `ﻻ`
 * becomes `لا`, `ﺐ` becomes `ب`), write Arabic-Indic and Persian digits as
 * `0`-`9` and `،` `؛` `؟` as `,` `;` `?`, remove tatweel and bidi controls,
 * and leave everything that is not Arabic script unchanged. A word written
 * `عبدال…` is the two name parts `عبد` and `ال…`.
 *
 * `scheme: 'icao'` (ICAO Doc 9303 Part 3, Appendix B.5):
 *
 * 1. Every letter has one code from the table: `ء` `XE`, `آ` `XAA`, `أ` `XAE`,
 *    `ؤ` `U`, `إ` `I`, `ئ` `XI`, `ا` `A`, `ٱ` `XXA`, `ح` `XH`, `ه` `H`,
 *    `ع` `E`, `ى` `XAY` and so on; letters outside the table are dropped.
 * 2. `ة` is `XAH` at the end of a name part and `XTA` elsewhere (B.5.5.6).
 * 3. Shadda writes the letter's code twice (B.5.5.11).
 * 4. The article is `AL`, joined to its word, with no sun-letter assimilation
 *    (B.5.3): `الرازي` is `ALRAZY`. A shadda on the letter after the article
 *    marks that assimilation and is not doubled, so `الله` is `ALLH`.
 * 5. Tashkeel, tanween, sukun and the superscript alef are not written
 *    (B.5.5.10, B.5.5.12, B.5.5.13); no vowels are added.
 *
 * `scheme: 'simple'` (default; this library's readable spelling):
 *
 * 1. Consonants: `th` `ث`, `kh` `خ`, `dh` `ذ`, `sh` `ش`, `gh` `غ`; the
 *    emphatic letters share the plain letter (`ص` `s`, `ض` `d`, `ط` `t`,
 *    `ظ` `z`), `ح` and `ه` are both `h`.
 * 2. Hamza, the hamza seats and ain are `'` inside a word and silent at its
 *    start, where `إ` says `i` and the others `a` unless a vowel is written
 *    (a lone `ا` is `a`).
 * 3. `و` and `ي` are the consonants `w` and `y` at the start of a word, before
 *    alef or alef maksura (`مروان` Marwan, `سلوى` Salwa, `زياد` Ziyad), after
 *    a long vowel, after a fatha (written, or the unwritten one of a
 *    word-initial `أ`: `أيمن` Ayman), and when they carry a mark or shadda.
 *    A `و` before `ي` is the `w` of the diminutive and the `ي` is `ay`
 *    (`هويدا` Huwayda). Otherwise, after a consonant and before a consonant
 *    or at the end, they are the long vowels `u` and `i` (`محمود` Mahmud,
 *    `سعيد` Sa'id).
 * 4. `ا`, `ى` and the superscript alef are `a`; `آ` is a hamza and `a`;
 *    a final `ة` is `a`, or `t` after alef (`نجاة` Najat).
 * 5. Written short vowels are used: fatha `a`, damma `u`, kasra `i`, sukun
 *    nothing; shadda doubles the consonant. Tanween is not written.
 * 6. Unwritten short vowels are guessed: a consonant takes one unless it is
 *    the last letter, is followed by a long vowel, or closes a syllable. It
 *    closes one after a short vowel when the next consonant is not doubled
 *    and is not the last letter, is a final hamza (`بدء` Bad'), or ends a
 *    falling cluster (ain, `l`, `m`, `n`, `r`, `w` or `y` before any other
 *    consonant) in a word that does not start with a silent letter
 *    (`الشمس` al-Shams, `سعد` Sa'd; `أنس` Anas). After a long `i`, `ain`,
 *    `l`, `m`, `n`, `r`, `w` and `y` close one before a consonant
 *    (`فيلم` Film, `نيرمين` Nirmin). The vowel is `i` on `إ` and `ئ`, after
 *    `ā` (`خالد` Khalid) and before a consonant `ي` followed by alef
 *    (`ضياء` Diya'); `u` after `ū` (`يوسف` Yusuf), before `ؤ`, before `ع`
 *    followed by alef (`دعاء` Du'a', `سعاد` Su'ad) and before the `w` of the
 *    diminutive; and `a` otherwise.
 * 7. A fixed override list of nineteen common words that the rules misread
 *    from bare letters is used when the word carries no tashkeel: `محمد`
 *    Muhammad, `عمر` Umar, `حسين` Husayn, `حياة` Hayat and the connectors
 *    `عبد` Abd, `بن` bin, `ابن` ibn, `بنت` bint, among others. It is the only
 *    word list in the module.
 * 8. The article is `al-`, without sun-letter assimilation and without
 *    doubling the sun letter: `الرَّحمن` is `al-Rahman`. `الله` is `Allah`,
 *    and `عبد الله` is `Abdullah`.
 * 9. Every name part starts with a capital; `al-`, `bin`, `ibn` and `bint`
 *    stay lower-case unless they start the text: `Abd al-Aziz bin Fahad`.
 *
 * Never throws; a `text` that is not a string returns `''`.
 *
 * @example
 * romanizeArabic('عبد العزيز', { scheme: 'icao' }) // 'EBD ALEZYZ'
 * romanizeArabic('عبد العزيز') // 'Abd al-Aziz'
 * romanizeArabic('مروان') // 'Marwan'
 */
export function romanizeArabic(text: string, options?: RomanizeOptions): string {
  if (typeof text !== 'string') return ''
  const icao = (options || {}).scheme === 'icao'
  const result = text
    .replace(PRESENTATION, char => char.normalize('NFKC').trim())
    .normalize('NFC')
    .replace(REMOVED, '')
    .replace(DIGIT, digit => String(digit.charCodeAt(0) & 15))
    .replace(/[،٬]/g, ',').replace(/[٫۔]/g, '.').replace(/؛/g, ';').replace(/؟/g, '?').replace(/٪/g, '%')
    .replace(ARABIC_WORD, (word, offset: number, whole: string) => {
      const latin = romanizeWord(word, icao)
      // The first word of the text starts with a capital, even a connector.
      return icao || /[\p{L}\p{N}]/u.test(whole.slice(0, offset)) ? latin : capitalize(latin)
    })
  return icao ? result : result.replace(/\bAbd Allah\b/g, 'Abdullah')
}
