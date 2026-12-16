# Arabic full names

A sign-up form for Arab users usually has one field for the whole name, and every later screen needs a piece of it: the given name for a greeting, the family name for a sorted directory, a short form for a badge. Splitting on spaces gets most Arabic names wrong. `عبد الرحمن` is one name in two words, `بن سلمان` is the father, `أبو أحمد` is a kunya rather than the given name, and `آل سعود` and `Al Harbi` are one family name each.

`parseArabicName` splits a full name into its parts, `formatArabicName` rebuilds it in the order a screen needs, and `nameSortKey` gives a string that sorts by family name and then given name. `src/personname.ts` imports nothing from Vue or other modules, touches no DOM, and never throws.

## Split a full name

```ts
import { parseArabicName } from 'vue-rtl-kit'

const name = parseArabicName('أبو فهد محمد بن سلمان آل سعود')
name.given // → 'محمد'
name.middle // → ['بن سلمان']
name.family // → 'آل سعود'
name.kunya // → 'أبو فهد'
name.particles.map(p => `${p.text}:${p.kind}`) // → ['آل:prefix', 'أبو:kunya', 'بن:nasab']
name.confidence // → 1
name.parts // → ['أبو فهد', 'محمد', 'بن سلمان', 'آل سعود']
```

The result is `{ given, middle, family, particles, kunya, confidence, parts }`. The first name unit is the given name and the last is the family name. Units in between are the father, grandfather and further ancestors, in order. `parts` lists every unit in the order it was written.

## Particles and compounds

Words are grouped into units before roles are assigned:

| Written | Rule | Kind |
| --- | --- | --- |
| `عبد`, `Abd`, `Abdul`, `Abdel` + next word | One name: `عبد الرحمن`, `Abd Allah` | `compound` |
| name + `الدين`, `ad-Din`, `El Din`, `العابدين` | One name: `نور الدين`, `Salah El Din` | `compound` |
| `بن`, `ابن`, `بنت`, `bin`, `ibn`, `bint` + next name | Nasab: links the father or mother | `nasab` |
| `أبو`, `أم`, `Abu`, `Abou`, `Umm` + next name | Kunya; when it ends the name, it is the family name | `kunya` |
| `ال`, `آل`, `al`, `el`, `Ait`, `آيت` written apart | Glued to the next word: `آل سعود`, `Al Harbi` | `prefix` |

```ts
parseArabicName('عبد الرحمن خالد العتيبي').given // → 'عبد الرحمن'
parseArabicName('Abdul Rahman Al Harbi').family // → 'Al Harbi'
parseArabicName('علي بن أبي طالب').middle // → ['بن أبي طالب']
parseArabicName('محمد أبو زيد').family // → 'أبو زيد'
parseArabicName('Nour El Din Hassan').given // → 'Nour El Din'
parseArabicName('محمد ال حربي').family // → 'الحربي'
parseArabicName('محمد').family // → ''
parseArabicName('John Ronald Smith').middle // → ['Ronald']
```

A lone word is the given name only, with `confidence` 0.5. A name that ends in a nasab, such as `خالد بن الوليد`, has no family name and `family` is `''`. Latin names use the same rules, so `John Ronald Smith` also parses.

## Regional styles

Pass `style` when you know where the form is used. The default, `'auto'`, applies the shared rules above.

| Style | Adds |
| --- | --- |
| `'auto'` | The Latin `Ben` and `Ould` before the last word make the family name (`Mohamed Ben Ali`). |
| `'gulf'` | `بو` and `Bu` start a kunya (`بو خالد`). |
| `'levant'` | Confidence 0.95 for three plain parts: given, father, family. |
| `'egypt'` | Confidence 0.95 for four plain parts without particles. |
| `'maghreb'` | `بن`, `ben`, `ould` and `ولد` before the last word make the family name (`بن كيران`); `بو` and `Bou` written apart glue to the next word. |

```ts
parseArabicName('يوسف بن علي').family // → ''
parseArabicName('يوسف بن علي', { style: 'maghreb' }).family // → 'بن علي'
parseArabicName('بو خالد راشد المري', { style: 'gulf' }).kunya // → 'بو خالد'
parseArabicName('محمد أحمد علي حسن', { style: 'egypt' }).confidence // → 0.95
```

`confidence` starts at 0.5 for one unit, 0.8 for two, 0.9 for three to six and 0.7 for more. It gains 0.1 when particles confirm the split and loses 0.2 when Arabic and Latin parts are mixed. Treat a value below 0.8 as a reason to ask the user to confirm.

## Messy input

Before splitting, the parser drops text in round, square and full-width brackets, collapses spaces, and removes tatweel, bidi controls and ZWNJ at the edges of words. It closes up spaces around hyphens, so `الأحمد - الحربي` becomes a double family name. Harakat, Persian `ی` and `ک` and a ZWNJ inside a word are kept as typed. The particle rules ignore them.

```ts
parseArabicName('  مـحـمـد   (أبو علي)  الحربي ').parts // → ['محمد', 'الحربي']
parseArabicName('سارة الأحمد - الحربي').family // → 'الأحمد-الحربي'
parseArabicName('عَبْدُ الرَّحْمَنِ الشَّامِيّ').given // → 'عَبْدُ الرَّحْمَنِ'
parseArabicName('علی بن موسی').middle // → ['بن موسی']
parseArabicName('').confidence // → 0
```

## Rebuild a name

```ts
import { formatArabicName, parseArabicName } from 'vue-rtl-kit'

const saud = parseArabicName('أبو فهد محمد بن سلمان آل سعود')
formatArabicName(saud) // → 'محمد بن سلمان آل سعود'
formatArabicName(saud, { order: 'family-given' }) // → 'آل سعود، محمد بن سلمان'
formatArabicName(saud, { order: 'full' }) // → 'أبو فهد محمد بن سلمان آل سعود'
formatArabicName(saud, { short: true }) // → 'محمد آل سعود'
formatArabicName(saud, { initials: true }) // → 'م. س. آل سعود'
formatArabicName(parseArabicName('John Smith'), { order: 'family-given' }) // → 'Smith, John'
```

| Option | Default | Effect |
| --- | --- | --- |
| `order` | `'given-family'` | `'given-family'`: given, middle names, family. `'family-given'`: family, a comma (`،` after an Arabic family name), then given and middle names. `'full'`: every part as written, kunya included. |
| `short` | `false` | Only the given and the family name. |
| `initials` | `false` | Given and middle names as `م.` or `A.`, skipping `بن` and the article; the kunya is dropped. |

When Arabic and Latin parts are mixed, each part is wrapped in FSI … PDI (`U+2068` … `U+2069`). Without the isolates, `Ali Hassan الحربي` in a right-to-left list renders `Hassan` to the right of `Ali`, because the two Latin words form one left-to-right run. With them, each part is placed as a unit in reading order. A name in one script gets no invisible characters.

```ts
formatArabicName(parseArabicName('Ali Hassan الحربي')) // → '\u2068Ali\u2069 \u2068Hassan\u2069 \u2068الحربي\u2069'
formatArabicName(parseArabicName('Ali Hassan Smith')) // → 'Ali Hassan Smith'
```

Render the result with text interpolation or `textContent`, not `v-html`, and keep the marks when you copy it.

## Sort by family name

```ts
import { nameSortKey, parseArabicName } from 'vue-rtl-kit'

const key = full => nameSortKey(parseArabicName(full))
key('أحمد الحربي') // → '0حربي احمد'
key('أَحْمَد الْحَرْبِيّ') === key('احمد آل حربي') // → true
key('عبدالله الشهري') === key('عبد الله الشهري') // → true
key('Abdul Rahman Al-Saud') === key('Abd al-Rahman al Saud') // → true
const names = ['سارة الزهراني', 'أحمد الحربي', 'خالد بدر', 'John Smith']
names.sort((a, b) => (key(a) < key(b) ? -1 : 1)) // → ['خالد بدر', 'أحمد الحربي', 'سارة الزهراني', 'John Smith']
```

The key holds the family name, then the given name, then the middle names. Each part is folded: case, harakat, tatweel, hamza and alef forms, `ى`, Persian `ی` and `ک`, ta marbuta, spaces, hyphens, a leading `بن` and the article (`ال`, `آل`, `al-`, `el-`, `ad-` …) are ignored. The Latin `Abdul`, `Abdel` and `Abd al-` spellings share one key, so variant spellings of one name get equal keys. A name without a family name sorts by its given name. With an `ar` locale (the default) Arabic family names come first; with any other locale they come after Latin ones, and Latin letters are lower-cased with that locale's rules. Compare keys with `<`; no collator is needed.

A Latin family name written joined to the article, such as `Alharbi`, keeps its `al` because `Albert` and `Alexander` must too.

## Follow a form field

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useArabicName } from 'vue-rtl-kit'

const full = ref('محمد بن سلمان آل سعود')
const { parsed, formatted, sortKey } = useArabicName(full, { style: 'gulf', short: true })
</script>

<template>
  <label>
    الاسم الكامل
    <input v-model="full" dir="auto" autocomplete="name">
  </label>
  <p>{{ formatted }}</p>
  <p v-if="parsed.confidence < 0.8">تحقق من تقسيم الاسم</p>
  <input type="hidden" name="family" :value="parsed.family">
  <input type="hidden" name="sort" :value="sortKey">
</template>
```

`useArabicName(full, options?)` returns the computed refs `parsed`, `formatted` and `sortKey`. `full` and `options` accept a value, a ref or a getter; the options combine `style`, `order`, `short`, `initials` and `locale`. It holds only computed refs, so it runs during SSR and outside `setup()`.

## Limits

The parser does not know which words are names. It reads structure only: particles, compounds and position. A four-word name with no particles is always given, father, grandfather and family. It does not detect titles such as `د.` or `Sheikh`; remove them before parsing. It does not change spelling, so `علی` stays `علی` in the parts; only the sort key folds it.
