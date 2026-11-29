import { createApp } from 'vue'
import { createRtl, formatOrdinal } from 'vue-rtl-kit'
import type { FormatOrdinalOptions, OrdinalGender, OrdinalStyle } from 'vue-rtl-kit'
import App from './App.vue'

const gender: OrdinalGender = 'feminine'
const style: OrdinalStyle = 'words'
const options: FormatOrdinalOptions = { locale: 'ar', gender, style, definite: false }
const _label: string = formatOrdinal(21, options)
// @ts-expect-error Only the two ordinal styles are supported.
formatOrdinal(1, { style: 'short' })

createApp(App)
  .use(createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' }))
  .mount('#app')
