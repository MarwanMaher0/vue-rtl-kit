---
"vue-rtl-kit": minor
---

Add `romanizeArabic(text, { scheme })` and the composable `useRomanize(source, options?)` for the Latin spelling of an Arabic personal name — the passport name, the bank transfer, the shipping label, the English e-mail — which forms otherwise make the person type again by hand, so one customer ends up as `Abdulaziz`, `Abd Al Aziz` and `Abdel-Aziz` in three systems.

- `scheme: 'icao'` follows the ICAO Doc 9303 Part 3, Appendix B transliteration used in the machine-readable zone of passports: upper-case `A`–`Z` only, one code per letter with `X` as the escape (`ح` `XH`, `ش` `XSH`, `ع` `E`, `ى` `XAY`), `ة` as `XAH` at the end of a name part and `XTA` elsewhere, shadda doubling, the article `AL` with no sun-letter assimilation, tashkeel and tanween dropped and no vowels added: `romanizeArabic('عبد العزيز', { scheme: 'icao' })` is `'EBD ALEZYZ'`.
- `scheme: 'simple'` (default) is a readable mixed-case spelling for a UI with nine documented rules: `و` and `ي` are consonants before alef or at a syllable start and long vowels after a consonant and before a consonant (`مروان` Marwan, `سلوى` Salwa, `زياد` Ziyad, `هويدا` Huwayda, `محمود` Mahmud), written short vowels are used, unwritten ones are guessed with one syllable rule (`دعاء` Du'a', `الشمس` al-Shams, `فيلم` Film), and name parts are capitalized in the `Abd al-Aziz` style. Rule 7 is a fixed, documented override list of nineteen common words the rules misread (`محمد` Muhammad, `حياة` Hayat, the connectors `عبد` Abd, `بن` bin, `ابن` ibn, `بنت` bint), used only when the word carries no tashkeel; it is the only word list in the module.
- Both schemes fold Arabic presentation forms (`ﷲ`, lam-alef ligatures, shaped letters) to base letters, write Arabic-Indic digits as ASCII, and pass Latin text, punctuation and digits through. `romanizeArabic` is pure (zero Vue imports, no DOM, no network) and never throws; `useRomanize` returns a computed string that follows the reactive text and scheme and is SSR-safe.

Also exports the `RomanizeScheme` and `RomanizeOptions` types. `{ romanizeArabic }` and `{ useRomanize }` each tree-shake to under `2 kB` gzip. No existing API changes.
