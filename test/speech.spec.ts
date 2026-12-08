import { describe, expect, it } from 'vitest'
import { MAX_SPEECH_CHUNK_LENGTH, pickArabicVoice, prepareForSpeech } from '../src/speech'
import { numberToArabicWords } from '../src/words'

describe('pickArabicVoice', () => {
  const english = { name: 'Google US English', lang: 'en-US', default: true, localService: false }

  it('Chrome: skips an English default and ranks exact locale above a preferred service', () => {
    const saudi = { name: 'Google العربية', lang: 'ar-SA', localService: false }
    const egypt = { name: 'Arabic Egypt', lang: 'ar-EG', localService: true }
    const voices = Object.freeze([english, egypt, saudi])
    expect(pickArabicVoice(voices)).toBe(egypt)
    expect(pickArabicVoice(voices, { prefer: 'remote' })).toBe(saudi)
    expect(pickArabicVoice(voices, { prefer: 'local' })).toBe(egypt)
    expect(pickArabicVoice(voices, { locale: 'ar-SA', prefer: 'local' })).toBe(saudi)
    expect(pickArabicVoice(voices, { locale: 'ar-EG', prefer: 'remote' })).toBe(egypt)
    expect(pickArabicVoice(voices, { locale: 'ar-KW', prefer: 'remote' })).toBe(saudi)
    expect(pickArabicVoice(voices, { locale: 'en-US' })).toBe(egypt)
  })

  it('Safari: matches underscore and mixed-case tags and known voice names', () => {
    const local = { name: 'Maged (Enhanced)', lang: 'ar_001', localService: true }
    const other = { name: 'Laila', lang: 'AR-001', localService: true }
    const remoteMale = { ...local, localService: false }
    const saudi = { ...other, lang: 'ar-SA' }
    expect(pickArabicVoice([saudi, remoteMale], { prefer: 'male' })).toBe(remoteMale)
    expect(pickArabicVoice([saudi, remoteMale], { prefer: 'remote' })).toBe(remoteMale)
    const voices = [other, local, english]
    expect(pickArabicVoice(voices, { locale: 'ar-001', prefer: 'male' })).toBe(local)
    expect(pickArabicVoice(voices, { locale: 'AR_001', prefer: 'female' })).toBe(other)
  })

  it('Edge: online and offline voices may share a language tag', () => {
    const offline = { name: 'Microsoft Hoda Desktop - Arabic (Egypt)', lang: 'ar-EG', localService: true }
    const online = { name: 'Microsoft SalmaNeural - Arabic (Egypt)', lang: 'ar-EG', localService: false }
    const male = { ...online, name: 'Microsoft Shakir (Male)' }
    expect(pickArabicVoice([online, offline], { prefer: 'local' })).toBe(offline)
    expect(pickArabicVoice([offline, online], { prefer: 'remote' })).toBe(online)
    expect(pickArabicVoice([male, online], { prefer: 'female' })).toBe(online)
    expect(pickArabicVoice([online, male], { prefer: 'male' })).toBe(male)
  })

  it('Android: accepts generic ar and keeps input order if metadata cannot distinguish voices', () => {
    const voices = [{ name: 'ar-xa-x-arc-local', lang: 'ar' }, { lang: 'ar-AE' }]
    expect(pickArabicVoice(voices, { locale: 'ar-EG', prefer: 'female' })).toBe(voices[0])
    expect(pickArabicVoice(voices, { locale: 'ar-AE' })).toBe(voices[1])
  })

  it('returns null for a missing list, empty list or no Arabic language tag, regardless of the names', () => {
    expect(pickArabicVoice(undefined)).toBeNull()
    expect(pickArabicVoice([])).toBeNull()
    expect(pickArabicVoice([english, { lang: 'arn-CL', name: 'Arabic' }, { lang: '' }])).toBeNull()
  })
})

describe('prepareForSpeech', () => {
  it('strips tatweel and bidi controls without altering letters or their tashkeel', () => {
    const decorated = '\u061C\u200E\u202B\u2068مَرْحَــبًا\u2069\u202C\u200F'
    expect(prepareForSpeech(decorated)).toEqual(['مَرْحَبًا'])
    expect(prepareForSpeech(decorated, { keepTashkeel: false })).toEqual(['مرحبا'])
    expect(prepareForSpeech('مُدَرِّس déjà', { keepTashkeel: false })).toEqual(['مدرس déjà'])
  })

  it('removes complete emoji sequences without joining adjacent words or removing ordinary digits', () => {
    expect(prepareForSpeech('أهلا👨‍👩‍👧‍👦🇸🇦👩🏽‍💻1️⃣☀️بكم 1')).toEqual(['أهلا بكم واحد'])
    expect(prepareForSpeech('  \t\n🙂👋🏻🇪🇬 ـ\u2067\u2069')).toEqual([])
  })

  it('spells ASCII, Arabic-Indic and Persian digits, signs, grouped thousands and fractions', () => {
    expect(prepareForSpeech('لدي 12 صندوقا و٤٢ كتابا و۹ مقاعد')).toEqual(['لدي اثنا عشر صندوقا واثنان وأربعون كتابا وتسعة مقاعد'])
    expect(prepareForSpeech('−١٬٢٣٤٫٠٥')).toEqual([`سالب ${numberToArabicWords(1234)} فاصلة صفر خمسة`])
    expect(prepareForSpeech('1,234,567')).toEqual([numberToArabicWords(1234567)])
  })

  it('reads leading zeroes and out-of-range integers digit by digit without rounding', () => {
    expect(prepareForSpeech('٠٠١٣')).toEqual(['صفر صفر واحد ثلاثة'])
    expect(prepareForSpeech('1' + '0'.repeat(15))).toEqual([`واحد${' صفر'.repeat(15)}`])
  })

  it('uses Gregorian dates, currency names and common standalone abbreviations', () => {
    const options = { locale: 'ar-SA' }
    expect(prepareForSpeech('٢٠٢٤-٠٢-٢٩، 29/2/2024', options)).toEqual([
      'تسعة وعشرون فبراير ألفان وأربعة وعشرون، تسعة وعشرون فبراير ألفان وأربعة وعشرون',
    ])
    expect(prepareForSpeech('د. علي دفع ٥٠ SAR', options)).toEqual(['دكتور علي دفع خمسون ريال سعودي'])
    expect(prepareForSpeech('أ.د. علي، ص.ب. ١٢')).toEqual(['أستاذ دكتور علي، صندوق بريد اثنا عشر'])
    expect(prepareForSpeech('2023-02-29').join(' ')).not.toContain('فبراير')
  })

  it('keeps numbers attached to Latin letters but spells neighboring standalone numbers', () => {
    expect(prepareForSpeech('iPhone15 وVue3 و5G وA123B و12 هاتف')).toEqual(['iPhone15 وVue3 و5G وA123B واثنا عشر هاتف'])
    expect(prepareForSpeech('Vue٣ وCafé۲ و٥٠٪.')).toEqual(['Vue٣ وCafé۲ وخمسون بالمئة.'])
  })

  it('reads both percent signs as بالمئة in words mode', () => {
    expect(prepareForSpeech('خصم 15% أو ٢٥٪')).toEqual(['خصم خمسة عشر بالمئة أو خمسة وعشرون بالمئة'])
  })

  it('digits mode transliterates digits while preserving signs, separators, dates and percent notation', () => {
    expect(prepareForSpeech('−١٬٢٣٤٫٥٪ أو +1,234.50% في ۲۰۲۴-۰۲-۲۹.', { numbers: 'digits' }))
      .toEqual(['−1٬234٫5٪ أو +1,234.50% في 2024-02-29.'])
  })

  it('packs short clauses, keeping punctuation and collapsing only existing whitespace', () => {
    expect(prepareForSpeech('مرحبا،كيف حالك؟!\nبخير؛\t  شكرا. إلى اللقاء…'))
      .toEqual(['مرحبا،كيف حالك؟! بخير؛ شكرا. إلى اللقاء…'])
    expect(prepareForSpeech('أول\r\n\nثان')).toEqual(['أول ثان'])
  })

  it.each(['؟! ', '،', '\r\n'])('prefers clause boundary %j over a later space on overflow', (boundary) => {
    const first = 'أهلا، مرحبا'
    const rest = 'كلمة '.repeat(23).trimEnd()
    expect(prepareForSpeech(first + boundary + rest)).toEqual([first + boundary.trimEnd(), rest])
  })

  it('bounds utterances after expansion, preferring word breaks to cutting words', () => {
    expect(MAX_SPEECH_CHUNK_LENGTH).toBe(120)
    const words = 'العربية '.repeat(100).trimEnd()
    const expanded = prepareForSpeech(`${words} ٩٩!`)
    expect(expanded.every(chunk => chunk.length > 0 && chunk.length <= MAX_SPEECH_CHUNK_LENGTH)).toBe(true)
    expect(expanded.join(' ')).toBe(`${words} تسعة وتسعون!`)
    const exact = 'س'.repeat(MAX_SPEECH_CHUNK_LENGTH)
    expect(prepareForSpeech(exact)).toEqual([exact])
  })

  it('hard-splits unbroken tokens without losing characters or bisecting surrogate pairs', () => {
    const prefix = 'س'.repeat(MAX_SPEECH_CHUNK_LENGTH - 1)
    const token = prefix + '𞸀'.repeat(MAX_SPEECH_CHUNK_LENGTH + 5)
    const chunks = prepareForSpeech(token)
    expect(chunks.every(chunk => chunk.length <= MAX_SPEECH_CHUNK_LENGTH && !/[\uD800-\uDBFF]$/.test(chunk))).toBe(true)
    expect(chunks.join('')).toBe(token)
    expect(prepareForSpeech(prefix + 'مُحَمَّد')).toEqual([prefix, 'مُحَمَّد'])
  })
})
