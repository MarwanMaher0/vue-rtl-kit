import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitepress'
import { seo, siteBase } from './seo'

const guide = [
  { text: 'Direction store', link: '/guide/direction-store' },
  { text: 'createRtl', link: '/guide/create-rtl' },
  { text: 'useDirection', link: '/guide/use-direction' },
  { text: 'useRtl', link: '/guide/use-rtl' },
  { text: 'useLogicalStyles', link: '/guide/use-logical-styles' },
  { text: 'useFormat', link: '/guide/use-format' },
  { text: 'Localized number input', link: '/guide/number-input' },
  { text: 'RTL range slider', link: '/guide/range-slider' },
  { text: 'Time input', link: '/guide/time-input' },
  { text: 'One-time codes and PINs', link: '/guide/otp' },
  { text: 'SMS segment counter', link: '/guide/sms-counter' },
  { text: 'Formatting ordinals', link: '/guide/format-ordinal' },
  { text: 'Plural counts', link: '/guide/plural' },
  { text: 'Arabic words (tafqit)', link: '/guide/words' },
  { text: 'Parsing Arabic number words', link: '/guide/number-words-parse' },
  { text: 'BidiText', link: '/guide/bidi-text' },
  { text: 'Text helpers', link: '/guide/text-helpers' },
  { text: 'Hashtags and mentions', link: '/guide/tags' },
  { text: 'Arabic text cleanup', link: '/guide/text-fix' },
  { text: 'Arabic harakat', link: '/guide/harakat' },
  { text: 'Arabic punctuation', link: '/guide/punctuation' },
  { text: 'Reviewing text edits', link: '/guide/text-diff' },
  { text: 'Search result snippets', link: '/guide/snippet' },
  { text: 'Alphabet indexes', link: '/guide/alphabet-index' },
  { text: 'Arabic web fonts', link: '/guide/fonts' },
  { text: 'Arabic list markers', link: '/guide/list-markers' },
  { text: 'Kashida justification', link: '/guide/kashida' },
  { text: 'Truncating text', link: '/guide/truncate-text' },
  { text: 'Reading time', link: '/guide/reading-time' },
  { text: 'Keywords', link: '/guide/keywords' },
  { text: 'Fuzzy matching', link: '/guide/fuzzy' },
  { text: 'Arabic text to speech', link: '/guide/speech' },
  { text: 'Slugs for Arabic titles', link: '/guide/slugify' },
  { text: 'Wrong keyboard layout', link: '/guide/layout' },
  { text: 'Romanizing Arabic names', link: '/guide/romanize' },
  { text: 'Initials for avatars', link: '/guide/initials' },
  { text: 'Arabic full names', link: '/guide/personname' },
  { text: 'Formatting durations', link: '/guide/format-duration' },
  { text: 'Phone numbers', link: '/guide/phone-numbers' },
  { text: 'IBANs', link: '/guide/iban' },
  { text: 'Postal addresses', link: '/guide/address' },
  { text: 'National IDs', link: '/guide/national-id' },
  { text: 'Vehicle plates', link: '/guide/plates' },
  { text: 'Prayer times and Qibla', link: '/guide/prayer' },
  { text: 'Workweek and business days', link: '/guide/workweek' },
  { text: 'Hijri dates', link: '/guide/hijri' },
  { text: 'Islamic occasions', link: '/guide/occasions' },
  { text: 'Calendar grid', link: '/guide/calendar-grid' },
  { text: 'Date range selection', link: '/guide/date-range' },
  { text: 'Arabic date phrases', link: '/guide/date-phrases' },
  { text: 'ZATCA QR codes', link: '/guide/zatca' },
  { text: 'Formatting file sizes', link: '/guide/file-sizes' },
  { text: 'Validation messages', link: '/guide/validation' },
  { text: 'Money in Arab currencies', link: '/guide/money' },
  { text: 'Safe file names', link: '/guide/filenames' },
  { text: 'Quantities and units', link: '/guide/units' },
  { text: 'CSV import', link: '/guide/csv-import' },
  { text: 'CSV export', link: '/guide/csv-export' },
  { text: 'RtlProvider', link: '/guide/rtl-provider' },
  { text: 'RtlIcon', link: '/guide/rtlicon' },
  { text: 'v-rtl directive', link: '/guide/v-rtl' },
  { text: 'v-digits directive', link: '/guide/v-digits' },
  { text: 'v-auto-dir directive', link: '/guide/v-auto-dir' },
  { text: 'Copying text', link: '/guide/clipboard' },
  { text: 'Roving focus', link: '/guide/roving-focus' },
  { text: 'RTL tabs', link: '/guide/tabs' },
  { text: 'RTL chart axes', link: '/guide/chart-axis' },
  { text: 'Grid focus', link: '/guide/gridfocus' },
  { text: 'Tree views', link: '/guide/tree' },
  { text: 'RTL kanban boards', link: '/guide/kanban-board' },
  { text: 'RTL pagination', link: '/guide/pagination' },
  { text: 'RTL keyboard reordering', link: '/guide/reorder' },
  { text: 'Resizable split panes', link: '/guide/splitter' },
  { text: 'RTL carousel', link: '/guide/carousel' },
  { text: 'RTL marquee and ticker', link: '/guide/marquee' },
  { text: 'Table columns', link: '/guide/table-columns' },
  { text: 'Image compare slider', link: '/guide/image-compare' },
  { text: 'Steppers and progress bars', link: '/guide/stepper' },
  { text: 'RTL star ratings', link: '/guide/rating' },
  { text: 'Breadcrumbs', link: '/guide/breadcrumb' },
  { text: 'Menus and submenus', link: '/guide/menu' },
  { text: 'RTL toasts', link: '/guide/toast' },
  { text: 'RTL drawers and sheets', link: '/guide/drawer' },
  { text: 'RTL toggle switches', link: '/guide/toggle-switch' },
  { text: 'RTL swipe rows', link: '/guide/swipe-row' },
  { text: 'Typeahead in menus and lists', link: '/guide/typeahead' },
  { text: 'Arabic combobox (autocomplete)', link: '/guide/combobox' },
  { text: 'RTL virtual lists', link: '/guide/virtual-list' },
  { text: 'Keyboard shortcuts', link: '/guide/shortcuts' },
  { text: 'CSS utilities', link: '/guide/css-utilities' },
  { text: 'Browser support', link: '/guide/browser-support' },
  { text: 'Nuxt module', link: '/guide/nuxt-module' },
  { text: 'SSR without Nuxt', link: '/guide/ssr' },
]

const arabicGuide = [
  { text: 'مخزن الاتجاه', link: '/ar/guide/direction-store' },
  { text: 'createRtl', link: '/ar/guide/create-rtl' },
  { text: 'useDirection', link: '/ar/guide/use-direction' },
  { text: 'useRtl', link: '/ar/guide/use-rtl' },
  { text: 'useLogicalStyles', link: '/ar/guide/use-logical-styles' },
  { text: 'useFormat', link: '/ar/guide/use-format' },
  { text: 'إدخال الأرقام الموطّنة', link: '/ar/guide/number-input' },
  { text: 'شريط تمرير القيم', link: '/ar/guide/range-slider' },
  { text: 'إدخال الوقت', link: '/ar/guide/time-input' },
  { text: 'رموز التحقق وأرقام PIN', link: '/ar/guide/otp' },
  { text: 'عدّاد أجزاء رسائل SMS', link: '/ar/guide/sms-counter' },
  { text: 'تنسيق الأعداد الترتيبية', link: '/ar/guide/format-ordinal' },
  { text: 'صيغ الجمع', link: '/ar/guide/plural' },
  { text: 'تفقيط الأرقام والمبالغ', link: '/ar/guide/words' },
  { text: 'تحليل كلمات الأعداد', link: '/ar/guide/number-words-parse' },
  { text: 'BidiText', link: '/ar/guide/bidi-text' },
  { text: 'دوال النص', link: '/ar/guide/text-helpers' },
  { text: 'الوسوم والإشارات', link: '/ar/guide/tags' },
  { text: 'تنظيف النص العربي', link: '/ar/guide/text-fix' },
  { text: 'الحركات والتشكيل العربي', link: '/ar/guide/harakat' },
  { text: 'علامات الترقيم العربية', link: '/ar/guide/punctuation' },
  { text: 'مراجعة تعديلات النص', link: '/ar/guide/text-diff' },
  { text: 'مقتطفات نتائج البحث', link: '/ar/guide/snippet' },
  { text: 'الفهرس الهجائي', link: '/ar/guide/alphabet-index' },
  { text: 'خطوط الويب العربية', link: '/ar/guide/fonts' },
  { text: 'علامات القوائم العربية', link: '/ar/guide/list-markers' },
  { text: 'ضبط العناوين بالكشيدة', link: '/ar/guide/kashida' },
  { text: 'اختصار النص', link: '/ar/guide/truncate-text' },
  { text: 'وقت القراءة', link: '/ar/guide/reading-time' },
  { text: 'الكلمات المفتاحية', link: '/ar/guide/keywords' },
  { text: 'المطابقة التقريبية', link: '/ar/guide/fuzzy' },
  { text: 'قراءة النص العربي بصوت مسموع', link: '/ar/guide/speech' },
  { text: 'الأسماء اللطيفة للعناوين', link: '/ar/guide/slugify' },
  { text: 'تخطيط لوحة المفاتيح الخاطئ', link: '/ar/guide/layout' },
  { text: 'كتابة الأسماء العربية بالحروف اللاتينية', link: '/ar/guide/romanize' },
  { text: 'الحروف الأولى للصور الرمزية', link: '/ar/guide/initials' },
  { text: 'الأسماء العربية الكاملة', link: '/ar/guide/personname' },
  { text: 'تنسيق المدد الزمنية', link: '/ar/guide/format-duration' },
  { text: 'أرقام الهاتف', link: '/ar/guide/phone-numbers' },
  { text: 'رقم الحساب المصرفي الدولي (الآيبان)', link: '/ar/guide/iban' },
  { text: 'العناوين البريدية', link: '/ar/guide/address' },
  { text: 'أرقام الهوية الوطنية', link: '/ar/guide/national-id' },
  { text: 'لوحات المركبات', link: '/ar/guide/plates' },
  { text: 'مواقيت الصلاة والقبلة', link: '/ar/guide/prayer' },
  { text: 'أيام العمل والعطلات الأسبوعية', link: '/ar/guide/workweek' },
  { text: 'التواريخ الهجرية', link: '/ar/guide/hijri' },
  { text: 'المناسبات الإسلامية', link: '/ar/guide/occasions' },
  { text: 'شبكة التقويم', link: '/ar/guide/calendar-grid' },
  { text: 'اختيار نطاق التاريخ', link: '/ar/guide/date-range' },
  { text: 'عبارات التاريخ بالعربية', link: '/ar/guide/date-phrases' },
  { text: 'رمز QR للفاتورة الضريبية', link: '/ar/guide/zatca' },
  { text: 'تنسيق أحجام الملفات', link: '/ar/guide/file-sizes' },
  { text: 'رسائل التحقق من صحة النماذج', link: '/ar/guide/validation' },
  { text: 'المبالغ بالعملات العربية', link: '/ar/guide/money' },
  { text: 'أسماء الملفات الآمنة', link: '/ar/guide/filenames' },
  { text: 'الكميات والوحدات', link: '/ar/guide/units' },
  { text: 'استيراد CSV', link: '/ar/guide/csv-import' },
  { text: 'تصدير CSV', link: '/ar/guide/csv-export' },
  { text: 'RtlProvider', link: '/ar/guide/rtl-provider' },
  { text: 'RtlIcon', link: '/ar/guide/rtlicon' },
  { text: 'التوجيه v-rtl', link: '/ar/guide/v-rtl' },
  { text: 'التوجيه v-digits', link: '/ar/guide/v-digits' },
  { text: 'التوجيه v-auto-dir', link: '/ar/guide/v-auto-dir' },
  { text: 'النسخ إلى الحافظة', link: '/ar/guide/clipboard' },
  { text: 'التركيز المتنقل', link: '/ar/guide/roving-focus' },
  { text: 'علامات التبويب', link: '/ar/guide/tabs' },
  { text: 'محاور الرسوم البيانية', link: '/ar/guide/chart-axis' },
  { text: 'التنقّل داخل الشبكات', link: '/ar/guide/gridfocus' },
  { text: 'عرض الشجرة', link: '/ar/guide/tree' },
  { text: 'لوحات كانبان في RTL', link: '/ar/guide/kanban-board' },
  { text: 'التنقّل بين الصفحات', link: '/ar/guide/pagination' },
  { text: 'إعادة الترتيب بلوحة المفاتيح', link: '/ar/guide/reorder' },
  { text: 'الألواح القابلة لتغيير الحجم', link: '/ar/guide/splitter' },
  { text: 'العرض الدوّار', link: '/ar/guide/carousel' },
  { text: 'الشريط المتحرّك', link: '/ar/guide/marquee' },
  { text: 'أعمدة الجداول', link: '/ar/guide/table-columns' },
  { text: 'منزلق مقارنة الصور', link: '/ar/guide/image-compare' },
  { text: 'أدوات الخطوات وشريط التقدم', link: '/ar/guide/stepper' },
  { text: 'التقييم بالنجوم', link: '/ar/guide/rating' },
  { text: 'مسار التنقّل', link: '/ar/guide/breadcrumb' },
  { text: 'القوائم والقوائم الفرعية', link: '/ar/guide/menu' },
  { text: 'الإشعارات المنبثقة', link: '/ar/guide/toast' },
  { text: 'الأدراج والألواح المنزلقة', link: '/ar/guide/drawer' },
  { text: 'مفاتيح التبديل في RTL', link: '/ar/guide/toggle-switch' },
  { text: 'صفوف السحب في RTL', link: '/ar/guide/swipe-row' },
  { text: 'البحث بالكتابة في القوائم', link: '/ar/guide/typeahead' },
  { text: 'الإكمال التلقائي بالعربية', link: '/ar/guide/combobox' },
  { text: 'القوائم الافتراضية', link: '/ar/guide/virtual-list' },
  { text: 'اختصارات لوحة المفاتيح', link: '/ar/guide/shortcuts' },
  { text: 'أدوات CSS', link: '/ar/guide/css-utilities' },
  { text: 'دعم المتصفحات', link: '/ar/guide/browser-support' },
  { text: 'وحدة Nuxt', link: '/ar/guide/nuxt-module' },
  { text: 'SSR بدون Nuxt', link: '/ar/guide/ssr' },
]

export default defineConfig({
  ...seo,
  base: siteBase,
  title: 'vue-rtl-kit',
  description: 'Direction state, logical styles, and bidirectional text for Vue and Nuxt.',
  cleanUrls: true,
  markdown: {
    theme: {
      light: 'github-light-high-contrast',
      dark: 'github-dark-high-contrast',
    },
    config(md) {
      md.renderer.rules.table_open = (tokens, idx, options, env, self) => {
        const isArabic = String((env as { relativePath?: string })?.relativePath || '').startsWith('ar/')
        const inlineText = (token: { children?: Array<{ type: string, content: string }> | null, content?: string } | undefined) =>
          token?.children
            ? token.children
                .filter(child => child.type === 'text' || child.type === 'code_inline')
                .map(child => child.content)
                .join('')
                .trim()
            : (token?.content || '').trim()

        const baseLabelFor = (tableIdx: number) => {
          let headingText = ''
          for (let i = tableIdx - 1; i >= 0; i--) {
            if (tokens[i].type === 'heading_open' && tokens[i].tag !== 'h1') {
              headingText = inlineText(tokens[i + 1])
              break
            }
          }
          const headers: string[] = []
          for (let j = tableIdx + 1; j < tokens.length && tokens[j].type !== 'thead_close'; j++) {
            if (tokens[j].type === 'th_open') {
              const thText = inlineText(tokens[j + 1])
              if (thText) headers.push(thText)
            }
          }
          const headerList = headers.join(isArabic ? '، ' : ', ')
          if (headingText && headerList) return `${headingText}: ${headerList}`
          return headingText || headerList
        }

        const baseLabel = baseLabelFor(idx)
        if (baseLabel) {
          let duplicateCount = 0
          let occurrence = 0
          for (let k = 0; k < tokens.length; k++) {
            if (tokens[k].type === 'table_open' && baseLabelFor(k) === baseLabel) {
              duplicateCount++
              if (k <= idx) occurrence = duplicateCount
            }
          }
          const label = duplicateCount > 1
            ? `${baseLabel} (${isArabic ? `جدول ${occurrence}` : `Table ${occurrence}`})`
            : baseLabel
          tokens[idx].attrSet('aria-label', label)
        }
        tokens[idx].attrSet('tabindex', '0')
        return self.renderToken(tokens, idx, options)
      }
    },
  },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${siteBase}favicon.svg` }],
    ['link', { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: `${siteBase}fonts/Manrope-latin.woff2` }],
    ['meta', { name: 'theme-color', content: '#f8f8f3', media: '(prefers-color-scheme: light)' }],
    ['meta', { name: 'theme-color', content: '#171c20', media: '(prefers-color-scheme: dark)' }],
  ],
  locales: {
    root: {
      label: 'English',
      lang: 'en',
      dir: 'ltr',
      themeConfig: {
        nav: [
          { text: 'Getting started', link: '/getting-started' },
          { text: 'Guide', link: '/guide/direction-store' },
          { text: 'API', link: '/api' },
        ],
        sidebar: [
          {
            text: 'Introduction',
            items: [
              { text: 'Why vue-rtl-kit?', link: '/' },
              { text: 'Getting started', link: '/getting-started' },
            ],
          },
          { text: 'Guide', items: guide },
          {
            text: 'Reference',
            items: [{ text: 'API reference', link: '/api' }],
          },
        ],
      },
    },
    ar: {
      label: 'العربية',
      lang: 'ar',
      dir: 'rtl',
      head: [
        ['link', { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: `${siteBase}fonts/NotoSansArabic-arabic.woff2` }],
      ],
      title: 'vue-rtl-kit',
      description: 'إدارة الاتجاه والتنسيقات المنطقية والنص ثنائي الاتجاه لـ Vue وNuxt.',
      link: '/ar/',
      themeConfig: {
        nav: [
          { text: 'الرئيسية', link: '/ar/' },
          { text: 'ابدأ الآن', link: '/ar/getting-started' },
          { text: 'الدليل', link: '/ar/guide/direction-store' },
          { text: 'مرجع API', link: '/ar/api' },
        ],
        sidebar: [
          {
            text: 'مقدمة',
            items: [
              { text: 'لماذا vue-rtl-kit؟', link: '/ar/' },
              { text: 'ابدأ الآن', link: '/ar/getting-started' },
            ],
          },
          { text: 'الدليل', items: arabicGuide },
          {
            text: 'المرجع',
            items: [{ text: 'مرجع API', link: '/ar/api' }],
          },
        ],
        outline: { label: 'في هذه الصفحة' },
        docFooter: { prev: 'السابق', next: 'التالي' },
        darkModeSwitchLabel: 'المظهر',
        sidebarMenuLabel: 'القائمة',
        returnToTopLabel: 'العودة إلى الأعلى',
        langMenuLabel: 'تغيير اللغة',
        darkModeSwitchTitle: 'التبديل إلى المظهر الداكن',
        lightModeSwitchTitle: 'التبديل إلى المظهر الفاتح',
        editLink: {
          pattern: 'https://github.com/MarwanMaher0/vue-rtl-kit/edit/main/site/:path',
          text: 'عدّل هذه الصفحة على GitHub',
        },
        footer: {
          message: 'متاح بترخيص MIT.',
          copyright: 'لواجهات تُقرأ بطبيعتها في كل اتجاه.',
        },
      },
    },
  },
  themeConfig: {
    siteTitle: 'vue-rtl-kit',
    socialLinks: [
      { icon: 'github', link: 'https://github.com/MarwanMaher0/vue-rtl-kit' },
    ],
    editLink: {
      pattern: 'https://github.com/MarwanMaher0/vue-rtl-kit/edit/main/site/:path',
      text: 'Edit this page on GitHub',
    },
    search: {
      provider: 'local',
      options: {
        locales: {
          ar: {
            translations: {
              button: {
                buttonText: 'بحث',
                buttonAriaLabel: 'البحث في التوثيق',
              },
              modal: {
                displayDetails: 'عرض التفاصيل',
                resetButtonTitle: 'مسح البحث',
                backButtonTitle: 'إغلاق البحث',
                noResultsText: 'لا توجد نتائج لـ',
                footer: {
                  selectText: 'للاختيار',
                  selectKeyAriaLabel: 'مفتاح الإدخال',
                  navigateText: 'للتنقل',
                  navigateUpKeyAriaLabel: 'السهم إلى الأعلى',
                  navigateDownKeyAriaLabel: 'السهم إلى الأسفل',
                  closeText: 'للإغلاق',
                  closeKeyAriaLabel: 'مفتاح الهروب',
                },
              },
            },
          },
        },
      },
    },
    outline: { level: [2, 3], label: 'On this page' },
    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Built for interfaces that read naturally in every direction.',
    },
  },
  vite: {
    resolve: {
      alias: [
        {
          find: 'vue-rtl-kit/styles.css',
          replacement: fileURLToPath(new URL('../../src/styles/logical.css', import.meta.url)),
        },
        {
          find: /^vue-rtl-kit$/,
          replacement: fileURLToPath(new URL('../../src/index.ts', import.meta.url)),
        },
      ],
    },
  },
})
