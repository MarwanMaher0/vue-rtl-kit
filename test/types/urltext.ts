import type { ComputedRef } from 'vue'
import { ref } from 'vue'
import type {
  DisplayUrlOptions,
  LinkifyLinkSegment,
  LinkifyOptions,
  LinkifyProtocol,
  LinkifySegment,
  LinkifyTextSegment,
  UrlMatch,
  UrlMatchKind,
} from 'vue-rtl-kit'
import {
  displayUrl,
  findUrls,
  isMixedScriptHost,
  linkifyArabic,
  useLinkify,
} from 'vue-rtl-kit'

const matches: UrlMatch[] = findUrls('انظر https://example.com،')
const kind: UrlMatchKind = matches[0]!.kind
void kind

const displayOpts: DisplayUrlOptions = { decode: true, maxLength: 40 }
const formatted: string = displayUrl('https://xn--mgbh0fb.xn--mgberp4a5d4ar', displayOpts)
void formatted

const spoof: boolean = isMixedScriptHost('xn--pple-43d.com')
void spoof

const protocols: LinkifyProtocol[] = ['http', 'https', 'mailto']
const linkifyOpts: LinkifyOptions = { protocols, decode: true, maxLength: 80 }
const segments: LinkifySegment[] = linkifyArabic('https://example.com', linkifyOpts)

for (const seg of segments) {
  if (seg.type === 'link') {
    const linkSeg: LinkifyLinkSegment = seg
    const href: string = linkSeg.href
    void href
  }
  else {
    const textSeg: LinkifyTextSegment = seg
    const undef: undefined = textSeg.href
    void undef
  }
}

const textRef = ref('راجع https://example.com')
const reactiveSegments: ComputedRef<LinkifySegment[]> = useLinkify(textRef, linkifyOpts)
const reactiveFromGetter: ComputedRef<LinkifySegment[]> = useLinkify(() => textRef.value, () => ({ protocols: ['https'] }))
void reactiveSegments
void reactiveFromGetter

// @ts-expect-error javascript is not an allowed protocol
const badProtocol: LinkifyProtocol = 'javascript'
void badProtocol
