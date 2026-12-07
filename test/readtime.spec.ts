import { describe, expect, it } from 'vitest'
import {
  countWords,
  DEFAULT_WORDS_PER_MINUTE,
  formatReadingTime,
  readingTime,
} from '../src'

describe('countWords', () => {
  it('returns 0 for empty, whitespace-only, punctuation-only, and non-string input', () => {
    expect(countWords('')).toBe(0)
    expect(countWords('   \t\n\r\u00A0  ')).toBe(0)
    expect(countWords('،؛؟...!@#$%^&*()—–«»')).toBe(0)
    expect(countWords('ـــــَُِّْ')).toBe(0)
    expect(countWords(null)).toBe(0)
    expect(countWords(undefined)).toBe(0)
    expect(countWords(123 as unknown as string)).toBe(0)
  })

  it('gives the exact same count for Arabic with and without tashkeel', () => {
    const vocalized = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ، الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ'
    const plain = 'بسم الله الرحمن الرحيم، الحمد لله رب العالمين'
    expect(countWords(vocalized)).toBe(8)
    expect(countWords(plain)).toBe(8)
    expect(countWords(vocalized)).toBe(countWords(plain))

    const sentenceVocalized = 'مَرْحَبًا بِكُمْ فِي دَلِيلِ تَطْوِيرِ الوَاجِهَاتِ العَرَبِيَّةِ'
    const sentencePlain = 'مرحبا بكم في دليل تطوير الواجهات العربية'
    expect(countWords(sentenceVocalized)).toBe(countWords(sentencePlain))
    expect(countWords(sentenceVocalized)).toBe(7)
  })

  it('does not split or add words for tatweel (kashida)', () => {
    expect(countWords('كــــتــــاب')).toBe(1)
    expect(countWords('مــــرحــــبًا بِالـعَـالَـمِ')).toBe(2)
    expect(countWords('ـــ مرحبا ـــ بالعالم ـــ')).toBe(2)
    expect(countWords('ـ')).toBe(0)
    expect(countWords('ــــ')).toBe(0)
  })

  it('counts Arabic clitic-attached words once', () => {
    expect(countWords('وبالكتاب')).toBe(1)
    expect(countWords('وَبِالْكِتَابِ')).toBe(1)
    expect(countWords('والقمر والشمس')).toBe(2)
    expect(countWords('فسيكفيكهم الله')).toBe(2)
    expect(countWords('ولصاحبه فالمشروع كالبرق وبالعربية')).toBe(4)
  })

  it('treats Arabic comma, semicolon, question mark, and Urdu full stop as separators', () => {
    expect(countWords('مرحبا،كيف حالك؟جيد؛شكرا')).toBe(5)
    expect(countWords('أولا،ثانيا؛ثالثا؟')).toBe(3)
    expect(countWords('واحد،اثنان،ثلاثة')).toBe(3)
    expect(countWords('اردو ایک زبان ہے۔دوسرا جملہ')).toBe(6)
  })

  it('counts Persian, Urdu, Hebrew, and Latin words correctly', () => {
    // Persian with ZWNJ (half-space) inside compound/inflected words
    expect(countWords('من به مدرسه می‌روم و کتاب‌ها را می‌خوانم.', { locale: 'fa' })).toBe(8)
    // Urdu
    expect(countWords('اردو ایک خوبصورت زبان ہے۔ اس میں ۵۰ الفاظ ہیں۔', { locale: 'ur' })).toBe(10)
    // Hebrew with niqqud, gershayim, geresh, and maqaf
    expect(countWords('שָׁלוֹם עוֹלָם', { locale: 'he' })).toBe(countWords('שלום עולם', { locale: 'he' }))
    expect(countWords('ד״ר כהן מצה״ל בתל־אביב')).toBe(4)
    expect(countWords('צה"ל וג׳אז')).toBe(2)
    // Latin contractions, hyphens, dashes
    expect(countWords("Don't break right-to-left text—it matters.", { locale: 'en' })).toBe(6)
  })

  it('counts mixed Arabic and English paragraphs accurately', () => {
    const paragraph = 'تستخدم مكتبة vue-rtl-kit في تطبيقات Vue 3 وNuxt لدعم RTL، مثل 12-05-2024 و٢٠٢٦.'
    expect(countWords(paragraph)).toBe(13)

    const blog = 'نشرنا الإصدار الجديد من API اليوم، ويمكنك قراءة documentation في خمس دقائق.'
    expect(countWords(blog)).toBe(12)
  })

  it('counts Western, Arabic-Indic, and Persian numbers as one word each', () => {
    expect(countWords('٢٠٢٦')).toBe(1)
    expect(countWords('۲۰۲۶')).toBe(1)
    expect(countWords('1,234.56')).toBe(1)
    expect(countWords('١٬٢٣٤٫٥٦')).toBe(1)
    expect(countWords('۱۲٬۳۴۵٫۶۷')).toBe(1)
    expect(countWords('في عام ٢٠٢٦ بلغ العدد ١٬٢٣٤٫٥٠ بنسبة ٥٠٪')).toBe(8)
    // Arabic comma (U+060C) separates numbers, unlike Arabic thousands separator (U+066C)
    expect(countWords('١،٢،٣')).toBe(3)
  })

  it('counts URLs and email addresses as one word each', () => {
    expect(countWords('https://example.com')).toBe(1)
    expect(countWords('https://example.com/blog/post-1?ref=home&lang=ar#top')).toBe(1)
    expect(countWords('https://ar.wikipedia.org/wiki/اللغة_العربية')).toBe(1)
    expect(countWords('www.example.com/docs/rtl')).toBe(1)
    expect(countWords('user.name+tag@sub.example.co.uk')).toBe(1)
    expect(countWords('mailto:support@example.sa')).toBe(1)
    expect(countWords('تواصل معنا عبر info@example.com، أو زر https://example.com/ar.')).toBe(7)
    expect(countWords('Visit (https://example.com) or email team@example.org!')).toBe(5)
    // Bidi isolates around URLs do not split or alter counts
    expect(countWords('الرابط \u2066https://example.com/a/b\u2069 يعمل')).toBe(3)
  })

  it('ignores emoji including ZWJ sequences, skin tones, flags, and keycaps', () => {
    expect(countWords('😀 🎉 🚀 ❤️')).toBe(0)
    expect(countWords('👍🏽 👨‍👩‍👧‍👦 🇪🇬 🇸🇦 1️⃣ 2️⃣ #️⃣')).toBe(0)
    expect(countWords('مرحبا 👋 بالعالم 🌍!')).toBe(2)
    expect(countWords('أهلا🎉وسهلا')).toBe(2)
    expect(countWords('Hello👩‍💻World')).toBe(2)
  })
})

describe('formatReadingTime', () => {
  it('produces all Arabic CLDR plural categories for 0, 1, 2, 3, 10, 11, 100 minutes', () => {
    expect(formatReadingTime(0, 'ar')).toBe('أقل من دقيقة للقراءة')
    expect(formatReadingTime(1, 'ar')).toBe('دقيقة واحدة للقراءة')
    expect(formatReadingTime(2, 'ar')).toBe('دقيقتان للقراءة')
    expect(formatReadingTime(3, 'ar')).toBe('3 دقائق للقراءة')
    expect(formatReadingTime(10, 'ar')).toBe('10 دقائق للقراءة')
    expect(formatReadingTime(11, 'ar')).toBe('11 دقيقة للقراءة')
    expect(formatReadingTime(100, 'ar')).toBe('100 دقيقة للقراءة')
    expect(formatReadingTime(103, 'ar')).toBe('103 دقائق للقراءة')
    expect(formatReadingTime(111, 'ar')).toBe('111 دقيقة للقراءة')
  })

  it('respects Arabic regional numbering systems such as ar-EG', () => {
    expect(formatReadingTime(0, 'ar-EG')).toBe('أقل من دقيقة للقراءة')
    expect(formatReadingTime(1, 'ar-EG')).toBe('دقيقة واحدة للقراءة')
    expect(formatReadingTime(2, 'ar-EG')).toBe('دقيقتان للقراءة')
    expect(formatReadingTime(3, 'ar-EG')).toBe('٣ دقائق للقراءة')
    expect(formatReadingTime(10, 'ar-EG')).toBe('١٠ دقائق للقراءة')
    expect(formatReadingTime(11, 'ar-EG')).toBe('١١ دقيقة للقراءة')
    expect(formatReadingTime(100, 'ar-EG')).toBe('١٠٠ دقيقة للقراءة')
  })

  it('formats English reading time cleanly and handles edge values without throwing', () => {
    expect(formatReadingTime(0, 'en')).toBe('< 1 min read')
    expect(formatReadingTime(1, 'en')).toBe('1 min read')
    expect(formatReadingTime(2, 'en')).toBe('2 min read')
    expect(formatReadingTime(5, 'en')).toBe('5 min read')
    expect(formatReadingTime(100, 'en')).toBe('100 min read')
    expect(formatReadingTime(5)).toBe('5 min read')
    expect(formatReadingTime(-3, 'ar')).toBe('أقل من دقيقة للقراءة')
    expect(formatReadingTime(Number.NaN, 'en')).toBe('< 1 min read')
    expect(formatReadingTime(Number.POSITIVE_INFINITY, 'ar')).toBe('أقل من دقيقة للقراءة')
  })
})

describe('readingTime', () => {
  it('returns zero counts and less-than-one-minute label for empty or whitespace input', () => {
    expect(readingTime('')).toEqual({
      words: 0,
      minutes: 0,
      seconds: 0,
      text: '< 1 min read',
    })
    expect(readingTime('   \n\t  ', { locale: 'ar' })).toEqual({
      words: 0,
      minutes: 0,
      seconds: 0,
      text: 'أقل من دقيقة للقراءة',
    })
  })

  it('uses script-dependent default speeds (Arabic 180, Hebrew 195, Latin 238 WPM)', () => {
    expect(DEFAULT_WORDS_PER_MINUTE).toEqual({ arab: 180, hebr: 195, latn: 238 })

    const arabic180 = Array.from({ length: 180 }, () => 'كتاب').join(' ')
    expect(readingTime(arabic180)).toEqual({
      words: 180,
      minutes: 1,
      seconds: 60,
      text: 'دقيقة واحدة للقراءة',
    })

    const arabic360 = Array.from({ length: 360 }, () => 'كتاب').join(' ')
    expect(readingTime(arabic360)).toEqual({
      words: 360,
      minutes: 2,
      seconds: 120,
      text: 'دقيقتان للقراءة',
    })

    const english238 = Array.from({ length: 238 }, () => 'word').join(' ')
    expect(readingTime(english238)).toEqual({
      words: 238,
      minutes: 1,
      seconds: 60,
      text: '1 min read',
    })

    const hebrew195 = Array.from({ length: 195 }, () => 'שלום').join(' ')
    expect(readingTime(hebrew195, { locale: 'en' })).toEqual({
      words: 195,
      minutes: 1,
      seconds: 60,
      text: '1 min read',
    })

    // Same 200 words take longer in Arabic than in English
    const arabic200 = Array.from({ length: 200 }, () => 'مقال').join(' ')
    const english200 = Array.from({ length: 200 }, () => 'post').join(' ')
    expect(readingTime(arabic200).seconds).toBe(67)
    expect(readingTime(arabic200).minutes).toBe(2)
    expect(readingTime(english200).seconds).toBe(50)
    expect(readingTime(english200).minutes).toBe(1)
  })

  it('weights mixed Arabic and English paragraphs by script', () => {
    const mixed = [
      ...Array.from({ length: 90 }, () => 'كلمة'),
      ...Array.from({ length: 119 }, () => 'word'),
    ].join(' ')
    const res = readingTime(mixed, { locale: 'ar' })
    expect(res.words).toBe(209)
    // 90/180 + 119/238 = 0.5 + 0.5 = 1.0 minute = 60 seconds
    expect(res.seconds).toBe(60)
    expect(res.minutes).toBe(1)
    expect(res.text).toBe('دقيقة واحدة للقراءة')
  })

  it('respects custom wordsPerMinute and ignores invalid values', () => {
    const text = Array.from({ length: 300 }, () => 'كلمة').join(' ')
    expect(readingTime(text, { wordsPerMinute: 100, locale: 'ar' })).toEqual({
      words: 300,
      minutes: 3,
      seconds: 180,
      text: '3 دقائق للقراءة',
    })
    // Invalid wordsPerMinute falls back safely to script default (180 WPM)
    expect(readingTime(text, { wordsPerMinute: 0, locale: 'ar' }).seconds).toBe(100)
    expect(readingTime(text, { wordsPerMinute: -50, locale: 'ar' }).seconds).toBe(100)
    expect(readingTime(text, { wordsPerMinute: Number.NaN, locale: 'ar' }).seconds).toBe(100)
  })

  it('strips HTML tags, nested elements, comments, script, style, code, pre, and decodes entities', () => {
    const html = `
      <!DOCTYPE html>
      <!-- hidden comment with ten extra words that should never count -->
      <article data-rule="a > b">
        <h1>مقال <strong>تجريبي</strong></h1>
        <style>.hero > h1 { content: "ignored style words"; }</style>
        <script>const msg = "ignored script words"; if (a < b) { console.log(msg) }</script>
        <p>مرحبا&nbsp;بالعالم &amp; أهلاً</p>
        <p><span>ال<strong>كتاب</strong></span> المفيد</p>
        <pre><code>const x = 1; // ignored code block</code></pre>
        <p>مع <code>inlineCode()</code> و<code>outer <code>nested</code> code</code> هنا</p>
        <p>&#x0645;&#x0631;&#x062D;&#x0628;&#x0627; &#1576;&#1603;&#1605; &mdash; don&#39;t stop</p>
      </article>
    `
    // Visible words:
    // h1: مقال (1), تجريبي (2)
    // p1: مرحبا (3), بالعالم (4), أهلاً (5)
    // p2: الكتاب (6), المفيد (7)
    // p3: مع (8), و (9), هنا (10)
    // p4: مرحبا (11), بكم (12), don't (13), stop (14)
    const res = readingTime(html, { html: true, locale: 'ar' })
    expect(res.words).toBe(14)
    expect(res.minutes).toBe(1)
    expect(res.text).toBe('دقيقة واحدة للقراءة')
  })

  it('handles adjacent block tags, self-closing code tags, comments with tags, literal <, and entity-encoded tags', () => {
    expect(readingTime('<p>أول</p><p>ثان</p><li>ثالث</li>', { html: true }).words).toBe(3)
    expect(readingTime('<SCRIPT>ignored one two</SCRIPT><STYLE>.a{}</STYLE><CODE>foo()</CODE><P>مرحبا</P>', { html: true }).words).toBe(1)
    expect(readingTime('<p>مرحبا<br>بالعالم</p>', { html: true }).words).toBe(2)
    expect(readingTime('<code />مرحبا', { html: true }).words).toBe(1)
    expect(readingTime('<!-- <script> -->مرحبا بالعالم', { html: true }).words).toBe(2)
    expect(readingTime('<p>5 < 10 and 20 > 15</p>', { html: true }).words).toBe(5)
    // Entities decoded after tag stripping do not become ignored tags
    expect(readingTime('<p>&lt;script&gt;visible&lt;/script&gt;</p>', { html: true }).words).toBe(3)
    // Unclosed ignored block stops cleanly without throwing
    expect(readingTime('<p>مرحبا</p><script>unclosed words here', { html: true }).words).toBe(1)
    // With html: false (default), tags are treated as plain text
    expect(readingTime('<p>مرحبا</p>').words).toBeGreaterThan(1)
  })
})
