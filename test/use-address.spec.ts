import { describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, isReadonly, isRef, nextTick, reactive, ref } from 'vue'
import { createRtl, RtlProvider, useAddress } from '../src'
import type { PostalAddress, UseAddressOptions } from '../src'

describe('useAddress', () => {
  it('returns read-only computed lines and text without a plugin or setup context', () => {
    const { lines, text } = useAddress(
      { buildingNumber: '8228', street: 'King Fahd Rd', city: 'Riyadh', postalCode: '12214' },
      { country: 'SA', isolate: false },
    )
    expect(isRef(lines)).toBe(true)
    expect(isReadonly(lines)).toBe(true)
    expect(isRef(text)).toBe(true)
    expect(isReadonly(text)).toBe(true)
    expect(lines.value).toEqual(['8228 King Fahd Rd', 'Riyadh 12214'])
    expect(text.value).toBe('8228 King Fahd Rd\nRiyadh 12214')
  })

  it('tracks reactive ref and reactive object address edits and option changes', () => {
    const address = reactive<PostalAddress>({
      buildingNumber: '15',
      street: 'شارع التحرير',
      city: 'القاهرة',
      postalCode: '11511',
    })
    const options = ref<UseAddressOptions>({
      country: 'EG',
      locale: 'ar-EG',
      isolate: false,
    })

    const { lines, text } = useAddress(address, options)
    expect(lines.value).toEqual(['١٥ شارع التحرير', 'القاهرة', 'الرمز البريدي ١١٥١١'])

    address.unit = 'الدور 3'
    expect(lines.value).toEqual(['١٥ شارع التحرير', 'الدور ٣', 'القاهرة', 'الرمز البريدي ١١٥١١'])

    options.value = { country: 'EG', locale: 'en', isolate: false, separator: ' | ' }
    expect(lines.value).toEqual(['15 شارع التحرير', 'الدور 3', 'القاهرة', 'Postal Code 11511'])
    expect(text.value).toBe('15 شارع التحرير | الدور 3 | القاهرة | Postal Code 11511')
  })

  it('accepts getters and null/undefined sources', () => {
    const source = ref<PostalAddress | null>(null)
    const { lines, text } = useAddress(() => source.value, () => ({ country: 'OM', locale: 'en', isolate: false }))
    expect(lines.value).toEqual([])
    expect(text.value).toBe('')

    source.value = { poBox: '500', postalCode: '112', city: 'Muscat' }
    expect(lines.value).toEqual(['P.O. Box 500', 'Postal Code 112', 'Muscat'])
    expect(text.value).toBe('P.O. Box 500\nPostal Code 112\nMuscat')
  })

  it('follows the active createRtl() locale and numberingSystem, and lets <RtlProvider> and explicit options override', async () => {
    const rtl = createRtl({
      defaultLocale: 'ar-EG',
      locales: { 'ar-EG': 'rtl', 'en': 'ltr' },
      numberingSystem: { 'ar-EG': 'arab', 'en': 'latn' },
    })

    const rootText = ref('')
    const scopedText = ref('')
    const explicitText = ref('')
    const sample: PostalAddress = { poBox: '500', postalCode: '112', city: 'مسقط' }

    const ScopedChild = defineComponent({
      setup() {
        const { text } = useAddress(sample, { country: 'OM', isolate: false })
        return () => {
          scopedText.value = text.value
          return h('pre', text.value)
        }
      },
    })

    const Root = defineComponent({
      setup() {
        const rootAddr = useAddress(sample, { country: 'OM', isolate: false })
        const explicitAddr = useAddress(sample, { country: 'OM', locale: 'en', isolate: false })
        return () => {
          rootText.value = rootAddr.text.value
          explicitText.value = explicitAddr.text.value
          return h('div', [
            h('pre', rootAddr.text.value),
            h(RtlProvider, { locale: 'en' }, () => h(ScopedChild)),
          ])
        }
      },
    })

    const host = document.createElement('div')
    const app = createApp(Root)
    app.use(rtl)
    app.mount(host)

    expect(rootText.value).toBe('ص.ب. ٥٠٠\nالرمز البريدي ١١٢\nمسقط')
    expect(scopedText.value).toBe('P.O. Box 500\nPostal Code 112\nمسقط')
    expect(explicitText.value).toBe('P.O. Box 500\nPostal Code 112\nمسقط')

    rtl.setLocale('en')
    await nextTick()
    expect(rootText.value).toBe('P.O. Box 500\nPostal Code 112\nمسقط')

    app.unmount()
    rtl.dispose()
  })
})
