/**
 * romanizeArabic: Latin spellings of Arabic names in the ICAO Doc 9303 and
 * simple schemes.
 *
 * Covers the full ICAO table letter by letter (written out here from Doc 9303
 * Part 3, Appendix B.5.4 and B.5.6, not imported from the module), the
 * worked examples of Appendix B.5.7 and B.5.9, real names with hand-checked
 * spellings in both schemes, every documented rule of the simple scheme,
 * presentation forms, digits and punctuation, mixed Arabic and Latin text,
 * and empty or invalid input.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { romanizeArabic, useRomanize } from '../src'
import type { RomanizeOptions, RomanizeScheme } from '../src'

const icao = (text: string): string => romanizeArabic(text, { scheme: 'icao' })
const simple = (text: string): string => romanizeArabic(text, { scheme: 'simple' })

/** ICAO Doc 9303 Part 3, B.5.4: Standard Arabic. */
const STANDARD_ARABIC: [string, string, string][] = [
  ['\u0621', 'ء', 'XE'],
  ['\u0622', 'آ', 'XAA'],
  ['\u0623', 'أ', 'XAE'],
  ['\u0624', 'ؤ', 'U'],
  ['\u0625', 'إ', 'I'],
  ['\u0626', 'ئ', 'XI'],
  ['\u0627', 'ا', 'A'],
  ['\u0628', 'ب', 'B'],
  ['\u062A', 'ت', 'T'],
  ['\u062B', 'ث', 'XTH'],
  ['\u062C', 'ج', 'J'],
  ['\u062D', 'ح', 'XH'],
  ['\u062E', 'خ', 'XKH'],
  ['\u062F', 'د', 'D'],
  ['\u0630', 'ذ', 'XDH'],
  ['\u0631', 'ر', 'R'],
  ['\u0632', 'ز', 'Z'],
  ['\u0633', 'س', 'S'],
  ['\u0634', 'ش', 'XSH'],
  ['\u0635', 'ص', 'XSS'],
  ['\u0636', 'ض', 'XDZ'],
  ['\u0637', 'ط', 'XTT'],
  ['\u0638', 'ظ', 'XZZ'],
  ['\u0639', 'ع', 'E'],
  ['\u063A', 'غ', 'G'],
  ['\u0641', 'ف', 'F'],
  ['\u0642', 'ق', 'Q'],
  ['\u0643', 'ك', 'K'],
  ['\u0644', 'ل', 'L'],
  ['\u0645', 'م', 'M'],
  ['\u0646', 'ن', 'N'],
  ['\u0647', 'ه', 'H'],
  ['\u0648', 'و', 'W'],
  ['\u0649', 'ى', 'XAY'],
  ['\u064A', 'ي', 'Y'],
  ['\u0671', 'ٱ', 'XXA'],
  ['\u06A4', 'ڤ', 'V'],
  ['\u06A5', 'ڥ', 'XF'],
]

/** ICAO Doc 9303 Part 3, B.5.6: Persian, Urdu and Pashto letters. */
const OTHER_LANGUAGES: [string, string, string][] = [
  ['\u0679', 'ٹ', 'XXT'],
  ['\u067E', 'پ', 'P'],
  ['\u067C', 'ټ', 'XRT'],
  ['\u0681', 'ځ', 'XKE'],
  ['\u0685', 'څ', 'XXH'],
  ['\u0686', 'چ', 'XC'],
  ['\u0688', 'ڈ', 'XXD'],
  ['\u0689', 'ډ', 'XDR'],
  ['\u0691', 'ڑ', 'XXR'],
  ['\u0693', 'ړ', 'XRR'],
  ['\u0696', 'ږ', 'XRX'],
  ['\u0698', 'ژ', 'XJ'],
  ['\u069A', 'ښ', 'XXS'],
  ['\u06A9', 'ک', 'XKK'],
  ['\u06AB', 'ګ', 'XXK'],
  ['\u06AD', 'ڭ', 'XNG'],
  ['\u06AF', 'گ', 'XGG'],
  ['\u06BA', 'ں', 'XNN'],
  ['\u06BC', 'ڼ', 'XXN'],
  ['\u06BE', 'ھ', 'XDO'],
  ['\u06C0', 'ۀ', 'XYH'],
  ['\u06C1', 'ہ', 'XXG'],
  ['\u06C2', 'ۂ', 'XGE'],
  ['\u06C3', 'ۃ', 'XTG'],
  ['\u06CC', 'ی', 'XYA'],
  ['\u06CD', 'ۍ', 'XXY'],
  ['\u06D0', 'ې', 'Y'],
  ['\u06D2', 'ے', 'XYB'],
  ['\u06D3', 'ۓ', 'XBE'],
]

/**
 * Real names, each with its hand-checked spelling in the simple scheme and
 * in the ICAO scheme. Unvocalized unless the vowels are part of the point.
 */
const NAMES: [string, string, string][] = [
  // Common given names.
  ['محمد', 'Muhammad', 'MXHMD'],
  ['أحمد', 'Ahmad', 'XAEXHMD'],
  ['علي', 'Ali', 'ELY'],
  ['حسن', 'Hasan', 'XHSN'],
  ['خالد', 'Khalid', 'XKHALD'],
  ['طارق', 'Tariq', 'XTTARQ'],
  ['ماجد', 'Majid', 'MAJD'],
  ['سالم', 'Salim', 'SALM'],
  ['عادل', 'Adil', 'EADL'],
  ['ناصر', 'Nasir', 'NAXSSR'],
  ['ثامر', 'Thamir', 'XTHAMR'],
  ['ظافر', 'Zafir', 'XZZAFR'],
  ['مازن', 'Mazin', 'MAZN'],
  ['صالح', 'Salih', 'XSSALXH'],
  ['ياسر', 'Yasir', 'YASR'],
  ['كريم', 'Karim', 'KRYM'],
  ['رشيد', 'Rashid', 'RXSHYD'],
  ['شريف', 'Sharif', 'XSHRYF'],
  ['أنس', 'Anas', 'XAENS'],
  ['يزن', 'Yazan', 'YZN'],
  ['رزان', 'Razan', 'RZAN'],
  ['مها', 'Maha', 'MHA'],
  // Hamza on alef and the other hamza seats.
  ['أمير', 'Amir', 'XAEMYR'],
  ['إبراهيم', 'Ibrahim', 'IBRAHYM'],
  ['إسماعيل', 'Isma\'il', 'ISMAEYL'],
  ['إياد', 'Iyad', 'IYAD'],
  ['آمنة', 'Amina', 'XAAMNXAH'],
  ['مأمون', 'Ma\'mun', 'MXAEMWN'],
  ['فؤاد', 'Fu\'ad', 'FUAD'],
  ['عائشة', 'A\'isha', 'EAXIXSHXAH'],
  ['فائز', 'Fa\'iz', 'FAXIZ'],
  ['وائل', 'Wa\'il', 'WAXIL'],
  ['رائد', 'Ra\'id', 'RAXID'],
  ['وفاء', 'Wafa\'', 'WFAXE'],
  // Waw and ya: consonants before alef or at a syllable start, long vowels otherwise.
  ['مروان', 'Marwan', 'MRWAN'],
  ['سلوى', 'Salwa', 'SLWXAY'],
  ['تقوى', 'Taqwa', 'TQWXAY'],
  ['نوال', 'Nawal', 'NWAL'],
  ['وليد', 'Walid', 'WLYD'],
  ['يحيى', 'Yahya', 'YXHYXAY'],
  ['يوسف', 'Yusuf', 'YWSF'],
  ['يونس', 'Yunus', 'YWNS'],
  ['يعقوب', 'Ya\'qub', 'YEQWB'],
  ['محمود', 'Mahmud', 'MXHMWD'],
  ['منصور', 'Mansur', 'MNXSSWR'],
  ['مسعود', 'Mas\'ud', 'MSEWD'],
  ['نور', 'Nur', 'NWR'],
  ['سعيد', 'Sa\'id', 'SEYD'],
  ['عبير', 'Abir', 'EBYR'],
  ['خديجة', 'Khadija', 'XKHDYJXAH'],
  ['هاني', 'Hani', 'HANY'],
  ['رامي', 'Rami', 'RAMY'],
  ['شادي', 'Shadi', 'XSHADY'],
  ['عيسى', 'Isa', 'EYSXAY'],
  ['موسى', 'Musa', 'MWSXAY'],
  // Ta marbuta and alef maqsura.
  ['فاطمة', 'Fatima', 'FAXTTMXAH'],
  ['نورة', 'Nura', 'NWRXAH'],
  ['جميلة', 'Jamila', 'JMYLXAH'],
  ['لطيفة', 'Latifa', 'LXTTYFXAH'],
  ['حليمة', 'Halima', 'XHLYMXAH'],
  ['حمزة', 'Hamza', 'XHMZXAH'],
  ['غادة', 'Ghada', 'GADXAH'],
  ['نجاة', 'Najat', 'NJAXAH'],
  ['حياة', 'Hayat', 'XHYAXAH'],
  ['سلمى', 'Salma', 'SLMXAY'],
  ['لمى', 'Lama', 'LMXAY'],
  ['مصطفى', 'Mustafa', 'MXSSXTTFXAY'],
  // Shadda.
  ['بشّار', 'Bashshar', 'BXSHXSHAR'],
  ['غسّان', 'Ghassan', 'GSSAN'],
  ['مُحَمَّد', 'Muhammad', 'MXHMMD'],
  // Written short vowels.
  ['عُمَر', 'Umar', 'EMR'],
  ['حُسَيْن', 'Husayn', 'XHSYN'],
  ['زَيْنَب', 'Zaynab', 'ZYNB'],
  ['لَيْلَى', 'Layla', 'LYLXAY'],
  ['مَرْيَم', 'Maryam', 'MRYM'],
  ['سُعاد', 'Su\'ad', 'SEAD'],
  ['رِياض', 'Riyad', 'RYAXDZ'],
  ['زِياد', 'Ziyad', 'ZYAD'],
  ['هُدَى', 'Huda', 'HDXAY'],
  ['مُنَى', 'Muna', 'MNXAY'],
  // Abd al- compounds, the article and sun letters.
  ['عبد العزيز', 'Abd al-Aziz', 'EBD ALEZYZ'],
  ['عبدالعزيز', 'Abd al-Aziz', 'EBD ALEZYZ'],
  ['عبد الرحمن', 'Abd al-Rahman', 'EBD ALRXHMN'],
  ['عبد الرَّحْمٰن', 'Abd al-Rahman', 'EBD ALRXHMN'],
  ['عبد الله', 'Abdullah', 'EBD ALLH'],
  ['عبدالله', 'Abdullah', 'EBD ALLH'],
  ['عبد الناصر', 'Abd al-Nasir', 'EBD ALNAXSSR'],
  ['عِزّ الدِّين', 'Izz al-Din', 'EZZ ALDYN'],
  ['نُور الدِّين', 'Nur al-Din', 'NWR ALDYN'],
  ['الرازي', 'Al-Razi', 'ALRAZY'],
  // Full names.
  ['خالد بن الوليد', 'Khalid bin al-Walid', 'XKHALD BN ALWLYD'],
  ['أبو بكر الصديق', 'Abu Bakr al-Sadiq', 'XAEBW BKR ALXSSDYQ'],
  ['الحسين بن علي', 'Al-Husayn bin Ali', 'ALXHSYN BN ELY'],
  ['ابن سينا', 'Ibn Sina', 'ABN SYNA'],
  ['فاطمة الزهراء', 'Fatima al-Zahra\'', 'FAXTTMXAH ALZHRAXE'],
  ['جميلة نعيمة', 'Jamila Na\'ima', 'JMYLXAH NEYMXAH'],
  ['جمال عبد الناصر', 'Jamal Abd al-Nasir', 'JMAL EBD ALNAXSSR'],
  ['عبدالعزيز بن متعب', 'Abd al-Aziz bin Mat\'ab', 'EBD ALEZYZ BN MTEB'],
]

/**
 * Names the first version of the vowel guess got wrong (Zayad, Filam,
 * Huyuda, Al-Shamas, Daya', Da'a'), each with its hand-checked spelling.
 * Unvocalized: the rules alone give these.
 */
const GUESS_REGRESSIONS: [string, string, string][] = [
  // A consonant before a ya that is followed by alef takes i.
  ['زياد', 'Ziyad', 'ZYAD'],
  ['رياض', 'Riyad', 'RYAXDZ'],
  ['هيام', 'Hiyam', 'HYAM'],
  ['ضياء', 'Diya\'', 'XDZYAXE'],
  // Ain followed by alef: the consonant before it takes u.
  ['دعاء', 'Du\'a\'', 'DEAXE'],
  ['سعاد', 'Su\'ad', 'SEAD'],
  ['معاذ', 'Mu\'adh', 'MEAXDH'],
  // Waw before ya: the diminutive.
  ['هويدا', 'Huwayda', 'HWYDA'],
  ['كويت', 'Kuwayt', 'KWYT'],
  ['سويد', 'Suwayd', 'SWYD'],
  // Falling final clusters and a final hamza take no extra vowel.
  ['الشمس', 'Al-Shams', 'ALXSHMS'],
  ['شمس', 'Shams', 'XSHMS'],
  ['سعد', 'Sa\'d', 'SED'],
  ['رعد', 'Ra\'d', 'RED'],
  ['بدء', 'Bad\'', 'BDXE'],
  // A long i followed by a sonorant and a consonant.
  ['فيلم', 'Film', 'FYLM'],
  ['نيرمين', 'Nirmin', 'NYRMYN'],
  ['ميرفت', 'Mirfat', 'MYRFT'],
  // A ya after a consonant and before a consonant is a long i.
  ['جوزيف', 'Juzif', 'JWZYF'],
  ['بيطار', 'Bitar', 'BYXTTAR'],
  // A ya after the unwritten a of a word-initial hamza closes the syllable.
  ['أيمن', 'Ayman', 'XAEYMN'],
  // Unchanged: a word starting with a silent letter keeps the vowel.
  ['أنس', 'Anas', 'XAENS'],
]

describe('romanizeArabic ICAO table', () => {
  it.each(STANDARD_ARABIC)('writes U+%s %s as %s (B.5.4)', (_code, letter, expected) => {
    expect(icao(letter)).toBe(expected)
  })

  it.each(OTHER_LANGUAGES)('writes U+%s %s as %s (B.5.6)', (_code, letter, expected) => {
    expect(icao(letter)).toBe(expected)
  })

  it('checks the code points of the table against the letters', () => {
    for (const [code, letter] of [...STANDARD_ARABIC, ...OTHER_LANGUAGES]) {
      expect(letter.normalize('NFC').codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')).toBe(code.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0'))
    }
  })

  it('writes teh marbuta as XAH at the end of a name part and XTA elsewhere (B.5.5.6)', () => {
    expect(icao('ة')).toBe('XAH')
    expect(icao('فاطمة')).toBe('FAXTTMXAH')
    expect(icao('فاطمة الزهراء')).toBe('FAXTTMXAH ALZHRAXE')
    expect(icao('رحمةالله')).toBe('RXHMXTAALLH')
    expect(icao('ةب')).toBe('XTAB')
  })

  it('does not write tatweel (B.5.5.8)', () => {
    expect(icao('محـــمد')).toBe('MXHMD')
  })

  it('does not write the short vowels, tanween or sukun (B.5.5.10, B.5.5.12)', () => {
    expect(icao('مُحَمَّد')).toBe(icao('محمّد'))
    expect(icao('عُمَر')).toBe('EMR')
    expect(icao('عُمَرُ')).toBe('EMR')
    expect(icao('شُكْراً')).toBe('XSHKRA')
    expect(icao('كِتَابٌ')).toBe('KTAB')
    expect(icao('بَيْتٍ')).toBe('BYT')
    expect(icao('\u064B\u064C\u064D\u064E\u064F\u0650\u0652')).toBe('')
  })

  it('doubles the letter under a shadda, digraphs included (B.5.5.11)', () => {
    expect(icao('محمّد')).toBe('MXHMMD')
    expect(icao('بشّار')).toBe('BXSHXSHAR')
    expect(icao('حسّان')).toBe('XHSSAN')
    expect(icao('عزّ')).toBe('EZZ')
    expect(icao('صدّام')).toBe('XSSDDAM')
  })

  it('does not write the superscript alef (B.5.5.13)', () => {
    expect(icao('رحمٰن')).toBe('RXHMN')
    expect(icao('\u0670')).toBe('')
  })

  it('writes the article as AL without sun-letter assimilation (B.5.3)', () => {
    expect(icao('الرازي')).toBe('ALRAZY')
    expect(icao('الشماع')).toBe('ALXSHMAE')
    expect(icao('القاسم')).toBe('ALQASM')
    expect(icao('ٱلرحمن')).toBe('XXALRXHMN')
  })

  it('does not double the sun letter whose shadda marks the assimilation', () => {
    expect(icao('الرَّحْمٰن')).toBe('ALRXHMN')
    expect(icao('الشَّمّاع')).toBe('ALXSHMMAE')
    expect(icao('الله')).toBe('ALLH')
    expect(icao('اللّه')).toBe('ALLH')
    expect(icao('اللّٰه')).toBe('ALLH')
  })

  it('splits a joined عبدال… into two name parts like the examples of B.5.9', () => {
    expect(icao('عبدالعزيز')).toBe('EBD ALEZYZ')
    expect(icao('عبدالله')).toBe('EBD ALLH')
    expect(icao('عبده')).toBe('EBDH')
    expect(icao('عبدال')).toBe('EBDAL')
  })

  it('reproduces the worked examples of B.5.7 and B.5.9', () => {
    expect(icao('ابو بكر محمد بن زكريا الرازي')).toBe('ABW BKR MXHMD BN ZKRYA ALRAZY')
    expect(icao('هاري الشماع')).toBe('HARY ALXSHMAE')
    expect(icao('سمير بادمكدوذيل')).toBe('SMYR BADMKDWXDHYL')
    expect(icao('جمال عبد الناصر')).toBe('JMAL EBD ALNAXSSR')
    expect(icao('عبدالعزيز بن متعب')).toBe('EBD ALEZYZ BN MTEB')
    expect(icao('إسماعيل عزّ الدين')).toBe('ISMAEYL EZZ ALDYN')
    expect(icao('جميلة نعيمة')).toBe('JMYLXAH NEYMXAH')
    // The B.5.9 example prints ALLXH, writing heh with the code hah had
    // before B.5.5.7 swapped them; the table gives heh H.
    expect(icao('العباس عبد الله بن محمد السفاح')).toBe('ALEBAS EBD ALLH BN MXHMD ALSFAXH')
  })

  it('drops the Maghrib letters B.5.8 does not transliterate', () => {
    expect(icao('\u069C\u06A2\u06A7\u06A8')).toBe('')
    expect(icao('ب\u06A8ر')).toBe('BR')
  })

  it('writes only A to Z and spaces for Arabic names', () => {
    for (const [arabic] of NAMES) expect(icao(arabic)).toMatch(/^[A-Z]+(?: [A-Z]+)*$/)
  })
})

describe('romanizeArabic real names', () => {
  it('has at least 60 hand-checked names', () => {
    expect(NAMES.length).toBeGreaterThanOrEqual(60)
  })

  it.each(NAMES)('%s is %s (simple) and %s (icao)', (arabic, latin, passport) => {
    expect(simple(arabic)).toBe(latin)
    expect(romanizeArabic(arabic)).toBe(latin)
    expect(icao(arabic)).toBe(passport)
  })
})

describe('romanizeArabic vowel guess regressions', () => {
  it('has at least 12 hand-checked regression names', () => {
    expect(GUESS_REGRESSIONS.length).toBeGreaterThanOrEqual(12)
  })

  it.each(GUESS_REGRESSIONS)('%s is %s (simple) and %s (icao)', (arabic, latin, passport) => {
    expect(simple(arabic)).toBe(latin)
    expect(icao(arabic)).toBe(passport)
  })
})

describe('romanizeArabic simple scheme rules', () => {
  it('writes the consonants with the documented digraphs and shared letters', () => {
    expect(simple('ث خ ذ ش غ')).toBe('Th Kh Dh Sh Gh')
    expect(simple('ص ض ط ظ ح ه')).toBe('S D T Z H H')
    expect(simple('ب ت ج د ر ز س ف ق ك ل م ن و ي')).toBe('B T J D R Z S F Q K L M N W Y')
  })

  it('makes hamza and ain silent at the start of a word and an apostrophe inside it', () => {
    expect(simple('علي')).toBe('Ali')
    expect(simple('سعيد')).toBe('Sa\'id')
    expect(simple('ربيع')).toBe('Rabi\'')
    expect(simple('أنس')).toBe('Anas')
    expect(simple('إياد')).toBe('Iyad')
    expect(simple('أُسامة')).toBe('Usama')
    expect(simple('ءامن')).toBe('Amin')
  })

  it('reads waw and ya as consonants before alef, at the start and after a long vowel', () => {
    expect(simple('مروان')).toBe('Marwan')
    expect(simple('سلوى')).toBe('Salwa')
    expect(simple('وليد')).toBe('Walid')
    expect(simple('يزن')).toBe('Yazan')
    expect(simple('فايز')).toBe('Fayiz')
    expect(simple('طاووس')).toBe('Tawus')
  })

  it('reads waw and ya as consonants after a written fatha or with their own mark', () => {
    expect(simple('زَيْنَب')).toBe('Zaynab')
    expect(simple('شَوْقي')).toBe('Shawqi')
    expect(simple('فَيصل')).toBe('Faysal')
    expect(simple('سيِّد')).toBe('Sayyid')
  })

  it('reads waw and ya as long vowels between consonants and at the end', () => {
    expect(simple('محمود')).toBe('Mahmud')
    expect(simple('كريم')).toBe('Karim')
    expect(simple('سامي')).toBe('Sami')
    expect(simple('أبو')).toBe('Abu')
    expect(simple('يُوسُف')).toBe('Yusuf')
  })

  it('writes alef, alef maqsura and the superscript alef as a, and آ as a', () => {
    expect(simple('رنا')).toBe('Rana')
    expect(simple('ليلى')).toBe('Layla')
    expect(simple('رَحْمٰن')).toBe('Rahman')
    expect(simple('آمنة')).toBe('Amina')
    expect(simple('مآب')).toBe('Ma\'ab')
  })

  it('writes a final ta marbuta as a, or t after alef', () => {
    expect(simple('فاطمة')).toBe('Fatima')
    expect(simple('نجاة')).toBe('Najat')
  })

  it('uses written short vowels and doubles the consonant under a shadda', () => {
    expect(simple('مُحَمَّد')).toBe('Muhammad')
    expect(simple('عُثْمان')).toBe('Uthman')
    expect(simple('إِبْراهِيم')).toBe('Ibrahim')
    expect(simple('بشّار')).toBe('Bashshar')
    expect(simple('حَسَّان')).toBe('Hassan')
  })

  it('does not write tanween', () => {
    expect(simple('شُكْراً')).toBe('Shukra')
    expect(simple('كِتَابٌ')).toBe('Kitab')
  })

  it('guesses unwritten short vowels with the documented syllable rule', () => {
    // A consonant that can close a syllable takes no vowel.
    expect(simple('أحمد')).toBe('Ahmad')
    expect(simple('حمزة')).toBe('Hamza')
    // Before the last letter it takes one.
    expect(simple('حسن')).toBe('Hasan')
    // i after a long a, u after a long u.
    expect(simple('خالد')).toBe('Khalid')
    expect(simple('يونس')).toBe('Yunus')
    // i on إ and ئ, u before ؤ.
    expect(simple('إسماعيل')).toBe('Isma\'il')
    expect(simple('وائل')).toBe('Wa\'il')
    expect(simple('فؤاد')).toBe('Fu\'ad')
  })

  it('writes the nineteen words of the override list in their usual spelling only without tashkeel', () => {
    expect(simple('محمد عمر عمرو حسين زينب ليلى مريم أسامة مصطفى عثمان زيد هند بكر بدر حياة')).toBe(
      'Muhammad Umar Amr Husayn Zaynab Layla Maryam Usama Mustafa Uthman Zayd Hind Bakr Badr Hayat',
    )
    expect(simple('عبد بن ابن بنت')).toBe('Abd bin ibn bint')
    expect(simple('مَحْمَد')).toBe('Mahmad')
    expect(simple('عَمْرو')).toBe('Amru')
    expect(simple('حِياة')).toBe('Hiyat')
  })

  it('reads the words outside the override list with the rules alone', () => {
    // Without the list these would be Abad, Ban, Mahmad, Hasin, Zid, Hiyat.
    expect(simple('أيمن')).toBe('Ayman')
    expect(simple('زياد')).toBe('Ziyad')
    expect(simple('حسن')).toBe('Hasan')
  })

  it('writes the article as al- without assimilation and without doubling the sun letter', () => {
    expect(simple('عبد الرحمن')).toBe('Abd al-Rahman')
    expect(simple('عبد الرَّحمن')).toBe('Abd al-Rahman')
    expect(simple('نور الشَّمْس')).toBe('Nur al-Shams')
    expect(simple('نور الشمس')).toBe('Nur al-Shams')
    expect(simple('القاسم')).toBe('Al-Qasim')
    expect(simple('ٱلرحمن')).toBe('Al-Rahman')
  })

  it('writes الله as Allah and عبد الله as Abdullah', () => {
    expect(simple('الله')).toBe('Allah')
    expect(simple('اللّٰه')).toBe('Allah')
    expect(simple('عبد الله')).toBe('Abdullah')
    expect(simple('عبدالله')).toBe('Abdullah')
    expect(simple('عبد اللّٰه بن عمر')).toBe('Abdullah bin Umar')
  })

  it('capitalizes every name part and keeps the connectors lower-case after the first word', () => {
    expect(simple('عبد العزيز بن فهد')).toBe('Abd al-Aziz bin Fahad')
    expect(simple('بن علي')).toBe('Bin Ali')
    expect(simple('بنت الشاطئ')).toBe('Bint al-Shati\'')
    expect(simple('ابن سينا')).toBe('Ibn Sina')
    expect(simple('Dr. الرازي')).toBe('Dr. al-Razi')
    expect(simple('— الرازي')).toBe('— Al-Razi')
  })

  it('reads the Persian letters as the Arabic letter they are a form of', () => {
    expect(simple('پ چ ژ ڤ گ')).toBe('P Ch Zh V G')
    expect(simple('ڤيصل')).toBe('Visal')
    expect(simple('یاسر')).toBe('Yasir')
    expect(simple('کریم')).toBe('Karim')
  })
})

describe('romanizeArabic presentation forms', () => {
  it('folds the Allah ligature', () => {
    expect(icao('\uFDF2')).toBe('ALLH')
    expect(simple('\uFDF2')).toBe('Allah')
    expect(simple('عبد \uFDF2')).toBe('Abdullah')
  })

  it('folds the lam-alef ligatures', () => {
    expect(icao('\uFEFB')).toBe('LA')
    expect(icao('\uFEF7')).toBe('LXAE')
    expect(icao('\uFEF9')).toBe('LI')
    expect(icao('\uFEF5')).toBe('LXAA')
    expect(simple('\uFEFB')).toBe('La')
    expect(icao('ب\uFEFC\u0644')).toBe('BLAL')
  })

  it('folds shaped letters to the base letters', () => {
    expect(icao('\uFEE3\uFEA4\uFEE4\uFEAA')).toBe('MXHMD')
    expect(simple('\uFEE3\uFEA4\uFEE4\uFEAA')).toBe('Muhammad')
    expect(icao('\uFE8D\uFEDF\uFEE0\uFEEA')).toBe('ALLH')
    expect(simple('\uFEE3\uFEAE\uFEED\uFE8E\uFEE5')).toBe('Marwan')
    expect(icao('\uFE93')).toBe('XAH')
  })

  it('removes the isolated presentation forms of the tashkeel without splitting the word', () => {
    expect(icao('\uFEE3\uFE79\uFEA4\uFE77\uFEE4\uFE7D\uFEAA')).toBe('MXHMMD')
    expect(simple('\uFEE3\uFE79\uFEA4\uFE77\uFEE4\uFE7D\uFE77\uFEAA')).toBe('Muhammad')
  })
})

describe('romanizeArabic mixed text, digits and punctuation', () => {
  it('passes Latin text, punctuation and digits through', () => {
    expect(simple('Hello, World! 123')).toBe('Hello, World! 123')
    expect(icao('Hello, World! 123')).toBe('Hello, World! 123')
    expect(simple('Ali محمد 2024')).toBe('Ali Muhammad 2024')
    expect(icao('Ali محمد 2024')).toBe('Ali MXHMD 2024')
    expect(simple('محمد (Mo) 👋')).toBe('Muhammad (Mo) 👋')
  })

  it('writes Arabic-Indic and Persian digits as ASCII digits', () => {
    expect(simple('٠١٢٣٤٥٦٧٨٩')).toBe('0123456789')
    expect(icao('۰۱۲۳۴۵۶۷۸۹')).toBe('0123456789')
    expect(simple('شقة ١٢')).toBe('Shaqa 12')
  })

  it('writes the Arabic punctuation marks as their ASCII twins', () => {
    expect(simple('أحمد، علي؛ سالم؟')).toBe('Ahmad, Ali; Salim?')
    expect(icao('أحمد، علي؟')).toBe('XAEXHMD, ELY?')
    expect(simple('٣٫٥٪ و١٬٠٠٠')).toBe('3.5% W1,000')
  })

  it('removes tatweel and bidi controls, and keeps whitespace', () => {
    expect(simple('محـــمد')).toBe('Muhammad')
    expect(simple('\u202Bمحمد\u202C \u2067علي\u2069')).toBe('Muhammad Ali')
    expect(icao('\u200Fمحمد\u200E')).toBe('MXHMD')
    expect(simple('محمد\nعلي\tحسن')).toBe('Muhammad\nAli\tHasan')
  })
})

describe('romanizeArabic empty and invalid input', () => {
  it('returns an empty string for empty input', () => {
    expect(romanizeArabic('')).toBe('')
    expect(icao('')).toBe('')
    expect(simple('   ')).toBe('   ')
  })

  it('returns an empty string for a value that is not a string', () => {
    for (const value of [null, undefined, 42, {}, []]) {
      expect(romanizeArabic(value as unknown as string)).toBe('')
      expect(romanizeArabic(value as unknown as string, { scheme: 'icao' })).toBe('')
    }
  })

  it('defaults to the simple scheme', () => {
    expect(romanizeArabic('مروان')).toBe('Marwan')
    expect(romanizeArabic('مروان', {})).toBe('Marwan')
    expect(romanizeArabic('مروان', { scheme: undefined })).toBe('Marwan')
    expect(romanizeArabic('مروان', { scheme: 'unknown' as RomanizeScheme })).toBe('Marwan')
  })

  it('does not change its options', () => {
    const options: RomanizeOptions = Object.freeze({ scheme: 'icao' })
    expect(romanizeArabic('مروان', options)).toBe('MRWAN')
    expect(options).toEqual({ scheme: 'icao' })
  })

  it('handles marks with no letter and lone letters', () => {
    expect(simple('\u0651\u064E')).toBe('')
    expect(simple('ب')).toBe('B')
    expect(simple('ا')).toBe('A')
    expect(simple('أ')).toBe('A')
    expect(simple('إ')).toBe('I')
    expect(simple('ع')).toBe('A')
    expect(simple('و')).toBe('W')
    expect(simple('ا ب')).toBe('A B')
  })
})

/**
 * The documentation is executable: every `romanizeArabic(...) // 'result'`
 * and `latin.value // 'result'` line written in the README, the API
 * reference and llms-full.txt is run against the real functions.
 */
describe('romanizeArabic documented examples', () => {
  const DOCUMENTS = ['README.md', 'site/api.md', 'site/ar/api.md', 'site/public/llms-full.txt']
  const EXAMPLE = /^(romanizeArabic\(.+?|latin\.value)\s+\/\/\s+(.+)$/

  async function documented(path: string): Promise<[source: string, actual: unknown, expected: unknown][]> {
    const markdown = await readFile(resolve(process.cwd(), path), 'utf8')
    const results: [string, unknown, unknown][] = []
    for (const [, block] of markdown.matchAll(/```ts\n([\s\S]*?)```/g)) {
      if (!/romanizeArabic\(|useRomanize\(/.test(block!)) continue
      const body = block!.split('\n').map((line) => {
        const example = EXAMPLE.exec(line)
        if (example) return `results.push([${JSON.stringify(example[1])}, (${example[1]}), (${example[2]})])`
        return /^import /.test(line) ? '' : line
      }).join('\n')
      new Function('romanizeArabic', 'useRomanize', 'ref', 'results', body)(romanizeArabic, useRomanize, ref, results)
    }
    return results
  }

  it.each(DOCUMENTS)('%s matches the implementation', async (path) => {
    const results = await documented(path)
    expect(results.length).toBeGreaterThanOrEqual(8)
    expect(results.some(([source]) => source.includes("scheme: 'icao'"))).toBe(true)
    expect(results.some(([source]) => source === 'latin.value')).toBe(true)
    for (const [source, actual, expected] of results) expect({ source, value: actual }).toEqual({ source, value: expected })
  })
})
