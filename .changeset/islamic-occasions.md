---
"vue-rtl-kit": minor
---

Add Islamic occasions for Ramadan banners, Eid greetings and closing notices. `occasionsInYear`, `occasionOn`, `nextOccasion` and `ramadanInfo` read the frozen `ISLAMIC_OCCASIONS` table and compute every date through `toHijri`, `fromHijri` and `hijriMonthLength`; the `useOccasions` composable returns computed `today`, `next` and `ramadan` and refreshes at local midnight. Dates are at local noon and can differ by a day from the local moon sighting, which `offsetDays` (`-2` to `2`) follows. Invalid input returns `[]` or `null` and no function throws.
