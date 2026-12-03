import { describe, expect, it } from 'vitest'
import {
  formatAddress,
  formatAddressText,
  LRI,
  parseSaudiShortAddress,
  PDI,
  RLI,
  stripBidiControls,
  validatePostalCode,
} from '../src'
import type { AddressCountry, PostalAddress } from '../src'

describe('formatAddress — national line orders (Arabic and Latin locales)', () => {
  it('formats SA (Saudi Arabia) with National Address short address and 5+4 postal code', () => {
    const arAddress: PostalAddress = {
      recipient: 'عبدالله العتيبي',
      shortAddress: 'rrrd ٢٩٢٩',
      buildingNumber: '8228',
      street: 'طريق الملك فهد',
      unit: 'مكتب 4',
      district: 'العليا',
      city: 'الرياض',
      postalCode: '12214',
      secondaryNumber: '2345',
      region: 'منطقة الرياض',
      countryName: 'المملكة العربية السعودية',
    }
    expect(formatAddress(arAddress, { country: 'SA', locale: 'ar-SA', isolate: false })).toEqual([
      'عبدالله العتيبي',
      'RRRD2929',
      '٨٢٢٨ طريق الملك فهد، مكتب ٤',
      'العليا',
      'الرياض ١٢٢١٤-٢٣٤٥',
      'منطقة الرياض',
      'المملكة العربية السعودية',
    ])

    const enAddress: PostalAddress = {
      recipient: 'Abdullah Al-Otaibi',
      shortAddress: 'rrrd 2929',
      buildingNumber: '8228',
      street: 'King Fahd Rd',
      unit: 'Office 4',
      district: 'Al-Olaya',
      city: 'Riyadh',
      postalCode: '12214',
      secondaryNumber: '2345',
      region: 'Riyadh Province',
      countryName: 'Saudi Arabia',
    }
    expect(formatAddress(enAddress, { country: 'SA', locale: 'en', isolate: false })).toEqual([
      'Abdullah Al-Otaibi',
      'RRRD2929',
      '8228 King Fahd Rd, Office 4',
      'Al-Olaya',
      'Riyadh 12214-2345',
      'Riyadh Province',
      'Saudi Arabia',
    ])
  })

  it('formats AE (United Arab Emirates) without a postal code line', () => {
    const ar: PostalAddress = {
      recipient: 'مريم المنصوري',
      unit: 'شقة 1204',
      buildingNumber: '18',
      street: 'شارع الشيخ زايد',
      district: 'الخليج التجاري',
      poBox: '12345',
      city: 'دبي',
      region: 'دبي',
      postalCode: '00000',
    }
    expect(formatAddress(ar, { country: 'AE', locale: 'ar-AE', isolate: false })).toEqual([
      'مريم المنصوري',
      'شقة 1204، 18 شارع الشيخ زايد',
      'الخليج التجاري',
      'ص.ب. 12345',
      'دبي',
    ])

    const en: PostalAddress = {
      recipient: 'Mariam Al-Mansoori',
      unit: 'Apt 1204',
      buildingNumber: '18',
      street: 'Sheikh Zayed Rd',
      district: 'Business Bay',
      poBox: '12345',
      city: 'Dubai',
      region: 'Dubai',
    }
    expect(formatAddress(en, { country: 'AE', locale: 'en', isolate: false })).toEqual([
      'Mariam Al-Mansoori',
      'Apt 1204, 18 Sheikh Zayed Rd',
      'Business Bay',
      'P.O. Box 12345',
      'Dubai',
    ])
  })

  it('formats EG (Egypt) with labeled 5-digit postal code on its own line and Arabic-Indic digits for ar-EG', () => {
    const ar: PostalAddress = {
      recipient: 'أحمد محمود',
      buildingNumber: '15',
      street: 'شارع التحرير',
      unit: 'الدور 3، شقة 7',
      district: 'الدقي',
      city: 'الجيزة',
      region: 'محافظة الجيزة',
      postalCode: '12311',
    }
    expect(formatAddress(ar, { country: 'EG', locale: 'ar-EG', isolate: false })).toEqual([
      'أحمد محمود',
      '١٥ شارع التحرير',
      'الدور ٣، شقة ٧',
      'الدقي',
      'الجيزة، محافظة الجيزة',
      'الرمز البريدي ١٢٣١١',
    ])

    const en: PostalAddress = {
      recipient: 'Ahmed Mahmoud',
      buildingNumber: '١٥',
      street: 'El-Tahrir St',
      unit: 'Floor 3, Apt 7',
      district: 'Dokki',
      city: 'Giza',
      postalCode: '١٢٣١١',
    }
    expect(formatAddress(en, { country: 'EG', locale: 'en', isolate: false })).toEqual([
      'Ahmed Mahmoud',
      '15 El-Tahrir St',
      'Floor 3, Apt 7',
      'Dokki',
      'Giza',
      'Postal Code 12311',
    ])
  })

  it('formats JO (Jordan) with 5-digit postal code after city', () => {
    expect(formatAddress({
      recipient: 'سارة الحديدي',
      buildingNumber: '42',
      street: 'شارع زهران',
      district: 'جبل عمان',
      city: 'عمّان',
      postalCode: '11118',
    }, { country: 'JO', locale: 'ar-JO', isolate: false })).toEqual([
      'سارة الحديدي',
      '٤٢ شارع زهران',
      'جبل عمان',
      'عمّان ١١١١٨',
    ])

    expect(formatAddress({
      recipient: 'Sara Al-Hadidi',
      buildingNumber: '42',
      street: 'Zahran St',
      district: 'Jabal Amman',
      city: 'Amman',
      postalCode: '11118',
    }, { country: 'JO', locale: 'en', isolate: false })).toEqual([
      'Sara Al-Hadidi',
      '42 Zahran St',
      'Jabal Amman',
      'Amman 11118',
    ])
  })

  it('formats KW (Kuwait) with district + block (قطعة), street + building, and postal code before city', () => {
    expect(formatAddress({
      recipient: 'فهد العنزي',
      district: 'السالمية',
      block: '10',
      street: 'شارع الخليج العربي',
      buildingNumber: '5',
      unit: 'شقة 2',
      postalCode: '20010',
      city: 'حولي',
    }, { country: 'KW', locale: 'ar-KW', isolate: false })).toEqual([
      'فهد العنزي',
      'السالمية، قطعة ١٠',
      'شارع الخليج العربي، مبنى ٥، شقة ٢',
      '٢٠٠١٠ حولي',
    ])

    expect(formatAddress({
      recipient: 'Fahad Al-Enezi',
      district: 'Salmiya',
      block: '10',
      street: 'Arabian Gulf St',
      buildingNumber: '5',
      unit: 'Apt 2',
      postalCode: '20010',
      city: 'Hawalli',
    }, { country: 'KW', locale: 'en', isolate: false })).toEqual([
      'Fahad Al-Enezi',
      'Salmiya, Block 10',
      'Arabian Gulf St, Building 5, Apt 2',
      '20010 Hawalli',
    ])
  })

  it('formats QA (Qatar) with zone (منطقة), street, building, and no postal code', () => {
    expect(formatAddress({
      recipient: 'نورة الكواري',
      block: '61',
      street: 'شارع 850',
      buildingNumber: '24',
      district: 'الدفنة',
      poBox: '2200',
      city: 'الدوحة',
    }, { country: 'QA', locale: 'ar-QA', isolate: false })).toEqual([
      'نورة الكواري',
      'منطقة ٦١، شارع ٨٥٠، مبنى ٢٤',
      'الدفنة',
      'ص.ب. ٢٢٠٠',
      'الدوحة',
    ])

    expect(formatAddress({
      recipient: 'Noura Al-Kuwari',
      block: '61',
      street: 'Street 850',
      buildingNumber: '24',
      district: 'Al Dafna',
      poBox: '2200',
      city: 'Doha',
    }, { country: 'QA', locale: 'en', isolate: false })).toEqual([
      'Noura Al-Kuwari',
      'Zone 61, Street 850, Building 24',
      'Al Dafna',
      'P.O. Box 2200',
      'Doha',
    ])
  })

  it('formats BH (Bahrain) with unit/building/road, district + block (مجمع), and 3-4 digit postal code', () => {
    expect(formatAddress({
      recipient: 'علي الخليفة',
      unit: 'شقة 11',
      buildingNumber: '120',
      street: 'طريق 2803',
      district: 'السيف',
      block: '428',
      city: 'المنامة',
      postalCode: '428',
    }, { country: 'BH', locale: 'ar-BH', isolate: false })).toEqual([
      'علي الخليفة',
      'شقة ١١، مبنى ١٢٠، طريق ٢٨٠٣',
      'السيف، مجمع ٤٢٨',
      'المنامة ٤٢٨',
    ])

    expect(formatAddress({
      recipient: 'Ali Al-Khalifa',
      unit: 'Flat 11',
      buildingNumber: '120',
      street: 'Road 2803',
      district: 'Seef',
      block: '428',
      city: 'Manama',
      postalCode: '428',
    }, { country: 'BH', locale: 'en', isolate: false })).toEqual([
      'Ali Al-Khalifa',
      'Flat 11, Building 120, Road 2803',
      'Seef, Block 428',
      'Manama 428',
    ])
  })

  it('formats OM (Oman) with P.O. Box, labeled 3-digit postal code, and city', () => {
    expect(formatAddress({
      recipient: 'سالم البلوشي',
      street: 'شارع السلطان قابوس',
      district: 'القرم',
      poBox: '500',
      postalCode: '112',
      city: 'مسقط',
    }, { country: 'OM', locale: 'ar-OM', isolate: false })).toEqual([
      'سالم البلوشي',
      'شارع السلطان قابوس',
      'القرم',
      'ص.ب. ٥٠٠',
      'الرمز البريدي ١١٢',
      'مسقط',
    ])

    expect(formatAddress({
      recipient: 'Salim Al-Balushi',
      street: 'Sultan Qaboos St',
      district: 'Al Qurum',
      poBox: '500',
      postalCode: '112',
      city: 'Muscat',
    }, { country: 'OM', locale: 'en', isolate: false })).toEqual([
      'Salim Al-Balushi',
      'Sultan Qaboos St',
      'Al Qurum',
      'P.O. Box 500',
      'Postal Code 112',
      'Muscat',
    ])
  })

  it('formats MA (Morocco) with 5-digit postal code before city and Latin digits for ar-MA', () => {
    expect(formatAddress({
      recipient: 'يوسف بنعلي',
      buildingNumber: '25',
      street: 'شارع محمد الخامس',
      district: 'المعاريف',
      postalCode: '20000',
      city: 'الدار البيضاء',
    }, { country: 'MA', locale: 'ar-MA', isolate: false })).toEqual([
      'يوسف بنعلي',
      '25 شارع محمد الخامس',
      'المعاريف',
      '20000 الدار البيضاء',
    ])

    expect(formatAddress({
      recipient: 'Youssef Benali',
      buildingNumber: '25',
      street: 'Boulevard Mohammed V',
      district: 'Maarif',
      postalCode: '20000',
      city: 'Casablanca',
    }, { country: 'MA', locale: 'fr-MA', isolate: false })).toEqual([
      'Youssef Benali',
      '25 Boulevard Mohammed V',
      'Maarif',
      '20000 Casablanca',
    ])
  })

  it('uses the generic fallback line order for unlisted countries', () => {
    expect(formatAddress({
      recipient: 'ليلى حداد',
      buildingNumber: '12',
      street: 'شارع الحمرا',
      unit: 'طابق 4',
      district: 'الحمرا',
      city: 'بيروت',
      postalCode: '1103',
      countryName: 'لبنان',
    }, { country: 'LB', locale: 'ar-LB', isolate: false })).toEqual([
      'ليلى حداد',
      '١٢ شارع الحمرا، طابق ٤',
      'الحمرا',
      'بيروت ١١٠٣',
      'لبنان',
    ])
  })
})

describe('formatAddress — missing fields, P.O. Box only, digits, mixed script, and lines', () => {
  it('omits missing or whitespace-only optional fields with no empty lines or stray separators', () => {
    expect(formatAddress({}, { country: 'SA', locale: 'ar-SA' })).toEqual([])
    expect(formatAddress(null, { country: 'SA' })).toEqual([])
    expect(formatAddress(undefined, { country: 'SA' })).toEqual([])

    const sparse = formatAddress({
      recipient: '  خالد  ',
      street: '   ',
      unit: '\u2066\u2069',
      city: 'الرياض',
      secondaryNumber: '2345', // ignored when postalCode is absent
    }, { country: 'SA', locale: 'ar-SA', isolate: false })
    expect(sparse).toEqual(['خالد', 'الرياض'])
  })

  it('formats P.O. Box only addresses cleanly in Arabic and Latin locales', () => {
    expect(formatAddress(
      { recipient: 'شركة النور', poBox: '4501', city: 'أبوظبي' },
      { country: 'AE', locale: 'ar-AE', isolate: false },
    )).toEqual(['شركة النور', 'ص.ب. 4501', 'أبوظبي'])

    expect(formatAddress(
      { organization: 'Al Noor Trading', poBox: '4501', postalCode: '112', city: 'Muscat' },
      { country: 'OM', locale: 'en', isolate: false },
    )).toEqual(['Al Noor Trading', 'P.O. Box 4501', 'Postal Code 112', 'Muscat'])
  })

  it('converts Arabic-Indic digits in and out via locale and numberingSystem', () => {
    const addr: PostalAddress = {
      buildingNumber: '١٢',
      street: 'شارع النيل',
      city: 'القاهرة',
      postalCode: '١١٥١١',
    }
    // ar-EG defaults to Arabic-Indic digits
    expect(formatAddress(addr, { country: 'EG', locale: 'ar-EG', isolate: false })).toEqual([
      '١٢ شارع النيل',
      'القاهرة',
      'الرمز البريدي ١١٥١١',
    ])
    // numberingSystem: 'latn' overrides ar-EG to Western digits
    expect(formatAddress(addr, { country: 'EG', locale: 'ar-EG', numberingSystem: 'latn', isolate: false })).toEqual([
      '12 شارع النيل',
      'القاهرة',
      'الرمز البريدي 11511',
    ])
    // en converts Arabic-Indic input digits to Western digits
    expect(formatAddress(addr, { country: 'EG', locale: 'en', isolate: false })).toEqual([
      '12 شارع النيل',
      'القاهرة',
      'Postal Code 11511',
    ])
    // numberingSystem: 'arabext' outputs Eastern Arabic-Indic (Persian) digits
    expect(formatAddress(addr, { country: 'EG', locale: 'ar-EG', numberingSystem: 'arabext', isolate: false })).toEqual([
      '۱۲ شارع النيل',
      'القاهرة',
      'الرمز البريدي ۱۱۵۱۱',
    ])
  })

  it('wraps each line and opposite-direction spans for mixed Arabic and Latin street names', () => {
    const rtlLines = formatAddress({
      shortAddress: 'rrrd ٢٩٢٩',
      street: 'شارع Sheikh Zayed',
      city: 'الرياض',
      postalCode: '12214',
    }, { country: 'SA', locale: 'ar-SA' })

    expect(rtlLines).toEqual([
      `${RLI}${LRI}RRRD2929${PDI}${PDI}`,
      `${RLI}شارع ${LRI}Sheikh Zayed${PDI}${PDI}`,
      `${RLI}الرياض ١٢٢١٤${PDI}`,
    ])

    const ltrLines = formatAddress({
      buildingNumber: '42',
      street: 'شارع الملك فهد',
      unit: 'شقة 5',
      city: 'Riyadh',
    }, { country: 'SA', locale: 'en' })

    expect(ltrLines).toEqual([
      `${LRI}42 ${RLI}شارع الملك فهد${PDI}, ${RLI}شقة${PDI} 5${PDI}`,
      `${LRI}Riyadh${PDI}`,
    ])

    // Stripping bidi controls recovers clean plain text
    expect(rtlLines.map(stripBidiControls)).toEqual([
      'RRRD2929',
      'شارع Sheikh Zayed',
      'الرياض ١٢٢١٤',
    ])
  })

  it('labels standalone postal-code lines (EG, OM) and leaves inline city-line postal codes bare (SA, JO, KW, BH, MA, fallback)', () => {
    for (const [country, postalCode] of [['EG', '11511'], ['OM', '112']] as const) {
      const ar = formatAddress({ city: 'المدينة', postalCode }, { country, locale: 'ar-EG', isolate: false })
      const en = formatAddress({ city: 'City', postalCode }, { country, locale: 'en', isolate: false })
      expect(ar.some(line => line.startsWith('الرمز البريدي '))).toBe(true)
      expect(en.some(line => line.startsWith('Postal Code '))).toBe(true)
    }

    for (const [country, postalCode] of [
      ['SA', '12214'],
      ['JO', '11118'],
      ['KW', '20010'],
      ['BH', '428'],
      ['MA', '20000'],
      ['LB', '1103'],
    ] as const) {
      const ar = formatAddress({ city: 'المدينة', postalCode }, { country, locale: 'ar-EG', isolate: false })
      const en = formatAddress({ city: 'City', postalCode }, { country, locale: 'en', isolate: false })
      expect(ar).toHaveLength(1)
      expect(ar[0]).not.toContain('الرمز البريدي')
      expect(en).toHaveLength(1)
      expect(en[0]).not.toContain('Postal Code')
    }
  })

  it('merges overflow lines with the locale comma when lines limit is set', () => {
    const addr: PostalAddress = {
      recipient: 'أحمد',
      street: 'شارع التحرير',
      district: 'الدقي',
      city: 'الجيزة',
      postalCode: '12311',
    }
    expect(formatAddress(addr, { country: 'EG', locale: 'ar-EG', lines: 2, isolate: false })).toEqual([
      'أحمد',
      'شارع التحرير، الدقي، الجيزة، الرمز البريدي ١٢٣١١',
    ])
    expect(formatAddress(addr, { country: 'EG', locale: 'en', lines: 1, isolate: false })).toEqual([
      'أحمد, شارع التحرير, الدقي, الجيزة, Postal Code 12311',
    ])
    expect(formatAddress(addr, { country: 'EG', lines: 0 })).toEqual([])
    expect(formatAddress(addr, { country: 'EG', lines: -2 })).toEqual([])
    expect(formatAddress(addr, { country: 'EG', lines: Number.NaN })).toEqual([])
  })

  it('joins lines via formatAddressText with default newline or custom separator', () => {
    const addr: PostalAddress = { street: 'King Fahd Rd', city: 'Riyadh', postalCode: '12214' }
    expect(formatAddressText(addr, { country: 'SA', locale: 'en', isolate: false })).toBe(
      'King Fahd Rd\nRiyadh 12214',
    )
    expect(formatAddressText(addr, { country: 'SA', locale: 'en', isolate: false, separator: ' | ' })).toBe(
      'King Fahd Rd | Riyadh 12214',
    )
  })
})

describe('parseSaudiShortAddress', () => {
  it('normalizes valid inputs with lower case, spaces, bidi controls, and Arabic-Indic or Persian digits', () => {
    expect(parseSaudiShortAddress('RRRD2929')).toEqual({
      valid: true,
      normalized: 'RRRD2929',
      region: 'RRRD',
      digits: '2929',
    })
    expect(parseSaudiShortAddress('  rrrd 2929  ')).toEqual({
      valid: true,
      normalized: 'RRRD2929',
      region: 'RRRD',
      digits: '2929',
    })
    expect(parseSaudiShortAddress('rrrd ٢٩٢٩')).toEqual({
      valid: true,
      normalized: 'RRRD2929',
      region: 'RRRD',
      digits: '2929',
    })
    expect(parseSaudiShortAddress(`${LRI}EmAa ۲۳۴۵${PDI}`)).toEqual({
      valid: true,
      normalized: 'EMAA2345',
      region: 'EMAA',
      digits: '2345',
    })
  })

  it('rejects wrong lengths, non-Latin letters, misplaced characters, and punctuation', () => {
    for (const bad of [
      '',
      '   ',
      'RRRD292',
      'RRRD29290',
      'RRR2929',
      'RRR12929',
      'RRRD292A',
      'RRRD-2929',
      'رررد2929',
      '12345678',
      'ABCDEFGH',
    ]) {
      expect(parseSaudiShortAddress(bad)).toEqual({
        valid: false,
        normalized: '',
        region: '',
        digits: '',
      })
    }
    expect(parseSaudiShortAddress(null as unknown as string).valid).toBe(false)
  })
})

describe('validatePostalCode', () => {
  const validCases: Array<[AddressCountry, string, string]> = [
    ['SA', '12214', '12214'],
    ['SA', '١٢٢١٤', '12214'],
    ['SA', ' 13 337 ', '13337'],
    ['SA', '١٣٣\u00A0٣٧', '13337'],
    ['SA', '13337-1234', '13337-1234'],
    ['SA', ' 13337 - 1234 ', '13337-1234'],
    ['SA', '١٣٣٣٧-١٢٣٤', '13337-1234'],
    ['EG', '11511', '11511'],
    ['EG', ' ١١٥ ١١ ', '11511'],
    ['JO', '11118', '11118'],
    ['KW', '13001', '13001'],
    ['MA', '20 000', '20000'],
    ['BH', '317', '317'],
    ['BH', '1014', '1014'],
    ['BH', '٣١٧', '317'],
    ['OM', '112', '112'],
    ['OM', '۱۱۲', '112'],
  ]

  it.each(validCases)('accepts valid %s code "%s" -> "%s"', (country, input, expected) => {
    expect(validatePostalCode(input, country)).toEqual({
      valid: true,
      required: true,
      normalized: expected,
      country,
    })
  })

  it('reports AE and QA as not-required regardless of input', () => {
    for (const country of ['AE', 'QA', 'ae', ' qa '] as const) {
      for (const code of ['', '00000', '12345']) {
        expect(validatePostalCode(code, country)).toEqual({
          valid: true,
          required: false,
          normalized: '',
          country: country.trim().toUpperCase(),
          reason: 'not-required',
        })
      }
    }
  })

  it('rejects empty, malformed, and unknown-country inputs with specific reasons', () => {
    expect(validatePostalCode('', 'SA')).toEqual({
      valid: false,
      required: true,
      normalized: '',
      country: 'SA',
      reason: 'empty',
    })
    expect(validatePostalCode('   ', 'eg')).toEqual({
      valid: false,
      required: true,
      normalized: '',
      country: 'EG',
      reason: 'empty',
    })

    for (const [country, bad] of [
      ['SA', '1221'],
      ['SA', '122145'],
      ['SA', '12A14'],
      ['SA', '13337-123'],
      ['SA', '13337-12345'],
      ['SA', '13337-'],
      ['EG', '1151'],
      ['EG', '13337-1234'],
      ['JO', '111180'],
      ['KW', '1300'],
      ['MA', '2000'],
      ['BH', '31'],
      ['BH', '12345'],
      ['OM', '11'],
      ['OM', '1123'],
    ] as const) {
      expect(validatePostalCode(bad, country)).toEqual({
        valid: false,
        required: true,
        normalized: '',
        country,
        reason: 'format',
      })
    }

    expect(validatePostalCode('10001', 'US')).toEqual({
      valid: false,
      required: false,
      normalized: '',
      country: 'US',
      reason: 'unknown-country',
    })
  })
})
