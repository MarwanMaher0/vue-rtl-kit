import type { Ref } from 'vue'
import { getCurrentInstance, getCurrentScope, nextTick, onMounted, onScopeDispose, ref, shallowReadonly } from 'vue'
import type { ArabicFontFaceOptions, ArabicFontStackOptions, DetectFontSupportOptions } from '../fontstack'
import { arabicFontFaceCss, arabicFontStack, detectFontSupport, fallbackName, fontFaceDescriptors, fontFormat } from '../fontstack'

export interface UseArabicFontOptions extends ArabicFontFaceOptions, ArabicFontStackOptions, DetectFontSupportOptions {
  /** Preload only the preferred source of each face. Off by default. */
  preload?: boolean
}

export interface FontPreload {
  rel: 'preload'
  as: 'font'
  href: string
  type?: string
  crossorigin: 'anonymous'
}

export type FontHeadTag = { tag: 'style', innerHTML: string } | ({ tag: 'link' } & FontPreload)

export interface UseArabicFontReturn {
  ready: Readonly<Ref<boolean>>
  stack: string
  css: string
  head: { style: { innerHTML: string }[], link: FontPreload[] }
  headTags: FontHeadTag[]
}

/** Prepare head data during SSR; let the app's head manager install the rules. */
export function useArabicFont(options: UseArabicFontOptions): UseArabicFontReturn {
  const { family, files, preload, fallback } = options
  const css = arabicFontFaceCss(options)
  const stack = arabicFontStack(fallback ? [family, fallbackName(family)] : family, options)
  const links = new Map<string, FontPreload>()
  if (preload) {
    const seen = new Set<string>()
    for (const file of files) {
      const face = fontFaceDescriptors(file)
      if (seen.has(face)) continue
      seen.add(face)
      const href = file.src.trim()
      if (links.has(href)) continue
      const link: FontPreload = { rel: 'preload', as: 'font', href, crossorigin: 'anonymous' }
      const format = fontFormat(file)
      if (format) link.type = `font/${format === 'truetype' ? 'ttf' : format === 'opentype' ? 'otf' : format}`
      links.set(href, link)
    }
  }
  const head = { style: [{ innerHTML: css }], link: [...links.values()] }
  const headTags: FontHeadTag[] = [{ tag: 'style', innerHTML: css }]
  for (const link of head.link) headTags.push({ tag: 'link', ...link })

  const ready = ref(false)
  let active = true
  if (getCurrentScope()) onScopeDispose(() => { active = false })
  async function probe() {
    const { loaded } = await detectFontSupport(family, options)
    if (active) ready.value = loaded
  }
  if (getCurrentInstance()) {
    // Give head managers called later in setup a chance to install the style.
    onMounted(async () => {
      await nextTick()
      if (active) await probe()
    })
  }
  else if (typeof document !== 'undefined') void probe()

  return { ready: shallowReadonly(ready), stack, css, head, headTags }
}
