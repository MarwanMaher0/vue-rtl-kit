# Romanizing Arabic names

An Arabic form asks for the name in Arabic, and then the same person has to type it again in Latin letters for the passport name, the bank transfer, the shipping label and the English e-mail. Each of those is typed by hand, so one customer ends up as `Abdulaziz`, `Abd Al Aziz` and `Abdel-Aziz` in three systems, and the airline name does not match the passport.

Two exports fill the Latin field from the Arabic one:

- `romanizeArabic(text, { scheme })` writes Arabic text in Latin letters with one of two documented schemes.
- `useRomanize(source, options?)` is the reactive version: a computed string that follows the field and the scheme.

```ts
import { romanizeArabic } from 'vue-rtl-kit'

romanizeArabic('عبد العزيز', { scheme: 'icao' }) // → 'EBD ALEZYZ'
romanizeArabic('عبد العزيز', { scheme: 'simple' }) // → 'Abd al-Aziz'
romanizeArabic('عبد العزيز') // → 'Abd al-Aziz'
romanizeArabic('مروان') // → 'Marwan'
romanizeArabic('سلوى', { scheme: 'icao' }) // → 'SLWXAY'
```

`'simple'` is the default. Both schemes are pure table lookups with a handful of rules, and the simple scheme adds one fixed override list of nineteen common words (rule 7). No network, no DOM, and the same input always gives the same output.

## Which scheme to use

| Scheme | Looks like | Use it for |
| --- | --- | --- |
| `'icao'` | `EBD ALEZYZ` | The machine-readable zone of a passport, and any system that matches names against one. Upper-case `A`–`Z` only, reversible, no vowels added. |
| `'simple'` | `Abd al-Aziz` | A suggestion the person can accept or edit: the display name, the shipping label, the English e-mail. Mixed case and readable, with vowels. |

Neither scheme knows how a particular person spells their own name. `محمد` is `Mohammed` in one passport and `Muhammad` in another, and only the person knows which. Use the result to fill the field, not to lock it.

## The ICAO scheme

`scheme: 'icao'` follows the recommended transliteration for Standard Arabic in [ICAO Doc 9303](https://www.icao.int/publications/pages/publication.aspx?docnum=9303) Part 3, Appendix B (sections B.5.3 to B.5.6), the table issuing States use for the machine-readable zone of passports. Every Arabic letter has exactly one code. Letters that Latin has no single character for start with the escape `X`, so the name can be turned back into Arabic.

| Letter | Code | Letter | Code | Letter | Code |
| --- | --- | --- | --- | --- | --- |
| `ء` hamza | `XE` | `ذ` thal | `XDH` | `ق` qaf | `Q` |
| `آ` alef with madda | `XAA` | `ر` reh | `R` | `ك` kaf | `K` |
| `أ` alef with hamza above | `XAE` | `ز` zain | `Z` | `ل` lam | `L` |
| `ؤ` waw with hamza | `U` | `س` seen | `S` | `م` meem | `M` |
| `إ` alef with hamza below | `I` | `ش` sheen | `XSH` | `ن` noon | `N` |
| `ئ` yeh with hamza | `XI` | `ص` sad | `XSS` | `ه` heh | `H` |
| `ا` alef | `A` | `ض` dad | `XDZ` | `و` waw | `W` |
| `ب` beh | `B` | `ط` tah | `XTT` | `ى` alef maqsura | `XAY` |
| `ة` teh marbuta | `XAH` / `XTA` | `ظ` zah | `XZZ` | `ي` yeh | `Y` |
| `ت` teh | `T` | `ع` ain | `E` | `ٱ` alef wasla | `XXA` |
| `ث` theh | `XTH` | `غ` ghain | `G` | `ڤ` veh | `V` |
| `ج` jeem | `J` | `ف` feh | `F` | `ڥ` feh with three dots below | `XF` |
| `ح` hah | `XH` | `خ` khah | `XKH` | `د` dal | `D` |

The Persian, Urdu and Pashto letters of section B.5.6 are included as well: `پ` `P`, `چ` `XC`, `ژ` `XJ`, `ک` `XKK`, `گ` `XGG`, `ی` `XYA`, `ٹ` `XXT`, `ڈ` `XXD`, `ڑ` `XXR`, `ں` `XNN`, `ھ` `XDO`, `ہ` `XXG`, `ۀ` `XYH`, `ۂ` `XGE`, `ۃ` `XTG`, `ے` `XYB`, `ۓ` `XBE`, `ټ` `XRT`, `ځ` `XKE`, `څ` `XXH`, `ډ` `XDR`, `ړ` `XRR`, `ږ` `XRX`, `ښ` `XXS`, `ګ` `XXK`, `ڭ` `XNG`, `ڼ` `XXN`, `ۍ` `XXY` and `ې` `Y`. The four Maghrib letters of section B.5.8 are not transliterated, as that section says.

### ICAO rules

1. **Teh marbuta** is `XAH` at the end of a name part and `XTA` anywhere else (B.5.5.6).
2. **Shadda** writes the code of its letter twice, digraphs included: `بشّار` is `BXSHXSHAR` (B.5.5.11).
3. **The article** is `AL`, joined to its word, and the sun letters are not assimilated: `الرازي` is `ALRAZY`, not `ARRAZY` (B.5.3). A shadda on the letter right after the article is the mark of that assimilation, so it is not doubled; the same rule writes `الله` as `ALLH`.
4. **Vowel marks are not written**: fatha, damma, kasra, the three tanween, sukun and the superscript alef are dropped (B.5.5.10, B.5.5.12, B.5.5.13), and no vowels are added. Tatweel is dropped (B.5.5.8).
5. **`عبدال…` written as one word is two name parts**, as in the worked examples of section B.5.9: `عبدالعزيز` is `EBD ALEZYZ`.

```ts
romanizeArabic('فاطمة الزهراء', { scheme: 'icao' }) // → 'FAXTTMXAH ALZHRAXE'
romanizeArabic('مُحَمَّد', { scheme: 'icao' }) // → 'MXHMMD'
romanizeArabic('محمد', { scheme: 'icao' }) // → 'MXHMD'
romanizeArabic('الرَّحْمٰن', { scheme: 'icao' }) // → 'ALRXHMN'
romanizeArabic('عبدالله', { scheme: 'icao' }) // → 'EBD ALLH'
romanizeArabic('ابو بكر محمد بن زكريا الرازي', { scheme: 'icao' }) // → 'ABW BKR MXHMD BN ZKRYA ALRAZY'
```

The last line is the worked example of section B.5.7. Name parts are separated by a space; the machine-readable zone itself separates them with `<`, so `.replaceAll(' ', '<')` gives the zone's form. One worked example in section B.5.9 prints `ALLXH` for `الله`, writing heh with the code hah had before section B.5.5.7 swapped the two; the table gives heh `H`, and so does this function.

## The simple scheme

`scheme: 'simple'` is this library's own readable spelling. It follows no published standard; every rule it uses is listed here.

### Letters

1. **Consonants.** `ث` `th`, `خ` `kh`, `ذ` `dh`, `ش` `sh`, `غ` `gh`; the emphatic letters share the plain letter (`ص` `s`, `ض` `d`, `ط` `t`, `ظ` `z`), and `ح` and `ه` are both `h`. `پ` `p`, `چ` `ch`, `ژ` `zh`, `ڤ` and `ڥ` `v`, `گ` `g`; the Persian and Urdu forms `ی`, `ک`, `ھ`, `ہ`, `ے` and `ۃ` are read as the Arabic letter they are a form of.
2. **Hamza and ain** — `ء`, `أ`, `إ`, `آ`, `ؤ`, `ئ` and `ع` — are `'` inside a word and silent at its start, where `إ` says `i` and the others say `a` unless another vowel is written. A lone `ا` is `a`.
3. **Waw and ya** are the consonants `w` and `y` at the start of a word, before alef or alef maqsura (`مروان` Marwan, `زياد` Ziyad), after a long vowel, after a fatha — written, or the unwritten one of a word-initial `أ` (`أيمن` Ayman) — and when they carry a mark or a shadda. A `و` before a `ي` is the `w` of the diminutive, and that `ي` is `ay` (`هويدا` Huwayda, `كويت` Kuwayt). Everywhere else — after a consonant and before a consonant or at the end — they are the long vowels `u` and `i`.
4. **Alef, alef maqsura and the superscript alef** are `a`, and `آ` is a hamza followed by `a`. A final `ة` is `a`, or `t` right after alef.

```ts
romanizeArabic('مروان') // → 'Marwan'
romanizeArabic('سلوى') // → 'Salwa'
romanizeArabic('وليد') // → 'Walid'
romanizeArabic('محمود') // → 'Mahmud'
romanizeArabic('سعيد') // → "Sa'id"
romanizeArabic('فاطمة') // → 'Fatima'
romanizeArabic('نجاة') // → 'Najat'
```

### Vowels

5. **Written short vowels are used**: fatha `a`, damma `u`, kasra `i`, sukun nothing, and shadda doubles the consonant. Tanween is not written.
6. **Unwritten short vowels are guessed** by one syllable rule: a consonant takes a short vowel unless it is the last letter, is followed by a long vowel, or closes a syllable.
   - After a short vowel a consonant closes the syllable when the next consonant is not doubled and is not the last letter, is a final hamza (`بدء` Bad'), or ends a falling cluster — ain, `l`, `m`, `n`, `r`, `w` or `y` before any other consonant — in a word that does not start with a silent letter (`الشمس` al-Shams, `سعد` Sa'd, but `أنس` Anas).
   - After a long `i`, ain, `l`, `m`, `n`, `r`, `w` and `y` close the syllable before a consonant (`فيلم` Film, `نيرمين` Nirmin).
   - The guessed vowel is `i` on `إ` and `ئ`, after a long `a` (`خالد` Khalid) and before a consonant `ي` followed by alef (`ضياء` Diya'); `u` after a long `u` (`يوسف` Yusuf), before `ؤ`, before `ع` followed by alef (`دعاء` Du'a', `سعاد` Su'ad) and before the `w` of the diminutive (`هويدا` Huwayda); and `a` everywhere else.
7. **A fixed override list of nineteen words.** These common words come out wrong from the rules, so when they carry no tashkeel they are written in their usual spelling: `محمد` Muhammad, `عمر` Umar, `عمرو` Amr, `حسين` Husayn, `زينب` Zaynab, `ليلى` Layla, `مريم` Maryam, `أسامة` Usama, `مصطفى` Mustafa, `عثمان` Uthman, `زيد` Zayd, `هند` Hind, `بكر` Bakr, `بدر` Badr, `حياة` Hayat, and the name connectors `عبد` Abd, `بن` bin, `ابن` ibn and `بنت` bint. It is the only word list in the module; every other name goes through rules 1 to 6 and 8 to 9.

```ts
romanizeArabic('أحمد') // → 'Ahmad'
romanizeArabic('خالد') // → 'Khalid'
romanizeArabic('يوسف') // → 'Yusuf'
romanizeArabic('محمد') // → 'Muhammad'
romanizeArabic('بشّار') // → 'Bashshar'
romanizeArabic('حُسَيْن') // → 'Husayn'
romanizeArabic('زِياد') // → 'Ziyad'
```

These names, hand-checked, are the regression set for rules 3 and 6:

```ts
romanizeArabic('زياد') // → 'Ziyad'
romanizeArabic('ضياء') // → "Diya'"
romanizeArabic('دعاء') // → "Du'a'"
romanizeArabic('سعاد') // → "Su'ad"
romanizeArabic('هويدا') // → 'Huwayda'
romanizeArabic('كويت') // → 'Kuwayt'
romanizeArabic('نور الشمس') // → 'Nur al-Shams'
romanizeArabic('سعد') // → "Sa'd"
romanizeArabic('بدء') // → "Bad'"
romanizeArabic('فيلم') // → 'Film'
romanizeArabic('نيرمين') // → 'Nirmin'
romanizeArabic('أيمن') // → 'Ayman'
romanizeArabic('أنس') // → 'Anas'
romanizeArabic('ا') // → 'A'
```

Arabic does not write its short vowels, so rule 6 is a guess and can be wrong: `هدى` comes out as `Hada` where the name is `Huda`, `بيان` as `Biyan` where it is `Bayan`, and `فيصل` as `Fisal` where it is `Faysal`. Write the vowels and the guess is not needed — `هُدَى` gives `Huda`, `بَيان` gives `Bayan` and `فَيْصَل` gives `Faysal`. A name field that accepts tashkeel gets exact results; one that does not gets a good first suggestion.

### Names

8. **The article** is `al-`, without assimilating the sun letters and without doubling them: `الرَّحمن` is `al-Rahman`. `الله` is `Allah`, and `عبد الله` — joined or not — is `Abdullah`.
9. **Capitals.** Every name part starts with a capital letter; `al-`, `bin`, `ibn` and `bint` stay lower-case unless they start the text. `عبدال…` written as one word is two name parts, like in the ICAO scheme.

```ts
romanizeArabic('عبدالعزيز') // → 'Abd al-Aziz'
romanizeArabic('عبد الرحمن') // → 'Abd al-Rahman'
romanizeArabic('عبد الله') // → 'Abdullah'
romanizeArabic('خالد بن الوليد') // → 'Khalid bin al-Walid'
romanizeArabic('الحسين بن علي') // → 'Al-Husayn bin Ali'
romanizeArabic('عِزّ الدِّين') // → 'Izz al-Din'
```

## Presentation forms, digits and mixed text

Both schemes start the same way:

- **Presentation forms are folded** to their base letters: the `ﷲ` ligature becomes `الله`, the lam-alef ligatures such as `ﻻ` become `لا`, and shaped letters such as `ﻣﺤﻤﺪ` become `محمد`. Text copied out of a PDF works like typed text.
- **Arabic-Indic and Persian digits** become `0`–`9`, and `،` `؛` `؟` `٫` `٬` `٪` become `,` `;` `?` `.` `,` `%`.
- **Tatweel and bidi controls are removed.**
- **Everything that is not Arabic script passes through unchanged**: Latin letters, spaces, line breaks, punctuation, digits and emoji.

```ts
romanizeArabic('\uFDF2') // → 'Allah'
romanizeArabic('\uFEE3\uFEA4\uFEE4\uFEAA', { scheme: 'icao' }) // → 'MXHMD'
romanizeArabic('محـــمد') // → 'Muhammad'
romanizeArabic('Dr. علي ٢٠٢٤، Cairo') // → 'Dr. Ali 2024, Cairo'
romanizeArabic('Ali محمد', { scheme: 'icao' }) // → 'Ali MXHMD'
romanizeArabic('') // → ''
```

Latin text is not upper-cased in the ICAO scheme, because it passes through untouched; call `.toUpperCase()` on the result when a field mixes both. A `text` that is not a string returns `''`, and the function never throws.

## A passport-name form

`useRomanize` fills the Latin field while the Arabic name is typed. The person can still correct it, because the person knows how their name is spelled in the passport:

```vue
<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRomanize } from 'vue-rtl-kit'

const arabicName = ref('')
const latinName = ref('')
const edited = ref(false)
const suggestion = useRomanize(arabicName, { scheme: 'icao' })

// Follow the Arabic field until the person edits the Latin one.
watch(suggestion, (value) => {
  if (!edited.value) latinName.value = value.replaceAll(' ', '<')
})
</script>

<template>
  <label>
    الاسم كما في جواز السفر
    <input v-model="arabicName" dir="rtl" lang="ar" autocomplete="name" />
  </label>
  <label>
    Name in the passport (MRZ)
    <input
      v-model="latinName"
      dir="ltr"
      lang="en"
      pattern="[A-Z<]*"
      @input="edited = true"
    />
  </label>
</template>
```

## useRomanize

```ts
import { ref } from 'vue'
import { useRomanize } from 'vue-rtl-kit'

const name = ref('عبد العزيز')
const scheme = ref('icao')
const latin = useRomanize(name, () => ({ scheme: scheme.value }))

latin.value // → 'EBD ALEZYZ'
scheme.value = 'simple'
latin.value // → 'Abd al-Aziz'
name.value = 'مروان'
latin.value // → 'Marwan'
```

Both arguments accept a value, a ref or a getter, and the result is recomputed only when one of them changes. A source that is `null` or `undefined` gives `''`. The composable holds only a computed ref — no watchers, no DOM, no lifecycle hooks — so it is safe during SSR and outside `setup()`.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `scheme` | `'simple'` | `'icao'` writes the ICAO Doc 9303 transliteration: upper-case `A`–`Z`, one code per letter, no vowels. `'simple'` writes the readable mixed-case spelling described above. Any other value is treated as `'simple'`. |

`src/romanize.ts` has no DOM access and no Vue import, carries its tables as two short strings, and is tree-shaken on its own: `{ romanizeArabic }` and `{ useRomanize }` each stay under 2 kB gzip. See the [API reference](/api#romanize) for the signatures.
