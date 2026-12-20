# اختيار نطاق التاريخ في RTL

تتعطّل منتقيات نطاق التاريخ في الواجهات من اليمين إلى اليسار عندما تستخدم زوايا النطاق خصائص مادية مثل `border-top-left-radius` و`border-bottom-right-radius`، أو عندما يعود `ArrowLeft` يومًا للخلف بدلًا من التقدّم، أو عندما تفترض الاختصارات الأسبوعية بداية الأسبوع يوم الإثنين.

تضيف `vue-rtl-kit` ثلاث وحدات آمنة مع SSR وتعيد استخدام `buildMonthGrid` و`moveFocus` و`getFirstDayOfWeek`:

- دوال نقية في `src/daterange.ts`: `rangeSelect` و`rangeCellState` و`rangeEdges` و`rangePresets` و`rangePresetLabel` و`rangeAnnouncement`
- الدالة التركيبية التفاعلية `useDateRange`
- المكوّن `RangeCalendar` مع المنفذ `cell` وخصائص CSS المنطقية ودون أي `v-html`

## الدوال النقية

```ts
import {
  rangeAnnouncement,
  rangeCellState,
  rangeEdges,
  rangePresetLabel,
  rangePresets,
  rangeSelect,
} from 'vue-rtl-kit'

const r1 = rangeSelect(null, '2025-03-10')
// { start: Date(2025-03-10), end: null, phase: 'picking', rejected: null }

const r2 = rangeSelect(r1, '2025-03-05')
// { start: Date(2025-03-05), end: Date(2025-03-10), phase: 'complete', rejected: null }

const rejected = rangeSelect(r1, '2025-03-20', { maxDays: 7 })
// { start: Date(2025-03-10), end: null, phase: 'picking', rejected: 'max-days' }

const state = rangeCellState('2025-03-05', { start: r2.start, end: r2.end }) // 'start'
const edges = rangeEdges(state, 'rtl')
// style يحتوي على borderStartStartRadius وborderEndStartRadius وborderStartEndRadius وborderEndEndRadius

const presets = rangePresets({ today: '2025-03-10', country: 'SA', calendar: 'hijri' })
// رمضان 1446 مكوّن من 29 يومًا: 2025-03-01 .. 2025-03-29
rangePresetLabel('last7', 'ar-EG-u-nu-latn') // 'آخر 7 أيام'
rangeAnnouncement(r2, { locale: 'ar-SA' }) // عبارة لقارئ الشاشة بصيغ الجمع العربية عبر Intl
```

### أسباب الرفض

تعيد `rangeSelect(state, clicked, options)` الكائن `{ start, end, phase, rejected }` ولا تعيد `end` قبل `start` أبدًا. عند رفض النقرة يُحفَظ النطاق الحالي المُرتَّب وتكون `rejected` إحدى القيم التالية:

| السبب | متى يحدث |
| --- | --- |
| `'invalid'` | قيمة `clicked` ليست تاريخًا صالحًا |
| `'before-min'` | `clicked` قبل `options.min` |
| `'after-max'` | `clicked` بعد `options.max` |
| `'disabled'` | `clicked` ضمن `options.disabled` |
| `'crosses-disabled'` | النطاق بين `start` و`clicked` يعبر يومًا معطّلًا |
| `'max-days'` | عدد الأيام الشامل يتجاوز `options.maxDays` |

### الحواف المنطقية

تعيد `rangeEdges(cellState, dir)` خصائص `border-radius` المنطقية فقط (`borderStartStartRadius` و`borderEndStartRadius` و`borderStartEndRadius` و`borderEndEndRadius`). في `dir="rtl"` تكون بداية اليوم الأول مستديرة على **اليمين** ونهاية اليوم الأخير مستديرة على **اليسار**.

### الاختصارات وإعلانات قارئ الشاشة

تعيد `rangePresets({ today, country, calendar })` الاختصارات `today` و`yesterday` و`last7` و`thisWeek` و`lastWeek` (وفق بداية الأسبوع للبلد من `getFirstDayOfWeek`) و`thisMonth` و`lastMonth` للتقويمين الميلادي والهجري، بما في ذلك الأشهر الهجرية ذات الـ 29 يومًا. وتنسّق `rangeAnnouncement` التواريخ وعدد الأيام عبر `Intl` مع صيغ الجمع العربية (`يوم واحد`، `يومان`، `أيام`، `يومًا`، `يوم`).

## الدالة التركيبية `useDateRange`

```ts
import { ref } from 'vue'
import { useDateRange } from 'vue-rtl-kit'
import type { DateRange } from 'vue-rtl-kit'

const value = ref<DateRange>({ start: null, end: null })
const month = ref(new Date(2025, 2, 1))
const range = useDateRange({
  value,
  month,
  calendar: 'hijri',
  country: 'SA',
  locale: 'ar-SA',
})
```

تعيد `weeks` (من `buildMonthGrid`) و`cellProps(cell)` و`onKeydown` (مع `moveFocus` بحيث ينقل `ArrowLeft` إلى اليوم التالي في RTL ويلغي `Escape` الاختيار النصفي) ومعالجات التحويم و`applyPreset` و`announcement` و`prevMonth` و`nextMonth`.

## المكوّن `RangeCalendar`

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RangeCalendar } from 'vue-rtl-kit'
import type { DateRange } from 'vue-rtl-kit'

const range = ref<DateRange>({ start: null, end: null })
</script>

<template>
  <RangeCalendar
    v-model="range"
    calendar="hijri"
    country="SA"
    dir="rtl"
    min="2025-03-01"
    max="2025-03-29"
  >
    <template #cell="{ day, state }">
      <span :data-state="state">{{ day }}</span>
    </template>
  </RangeCalendar>
</template>
```

يعتمد `RangeCalendar` على خصائص CSS المنطقية فقط ولا يستخدم `v-html`.
