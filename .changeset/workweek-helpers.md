---
"vue-rtl-kit": minor
---

Add Arab-region workweek and business-day calculation utilities (`getWeekend`, `getFirstDayOfWeek`, `isWeekend`, `isBusinessDay`, `addBusinessDays`, `businessDaysBetween`, `nextBusinessDay`, `previousBusinessDay`) and the reactive `useBusinessDays` composable across `SA`, `AE`, `EG`, `JO`, `KW`, `QA`, `BH`, `OM`, and `MA` (plus fallback and custom `weekend` overrides), with `Intl.Locale` `weekInfo` support, DST- and midnight-safe `timeZone` calendar arithmetic, and application-supplied holiday dates and ranges.
