import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, ref, toValue, watch, watchPostEffect } from 'vue'
import { isClient } from '../env'
import { justifyLine } from '../kashida'

export interface KashidaJustifyOptions {
  /** Optional maximum line width in CSS pixels, capped by the content box. */
  targetUnits?: number
}

/** Render a justified line as the target's plain text and expose the same line
 * as a readonly ref. Bind the ref for SSR, where it preserves the source text.
 */
export function useKashidaJustify(
  elRef: MaybeRefOrGetter<HTMLElement | null | undefined>,
  textRef: MaybeRefOrGetter<string>,
  options: KashidaJustifyOptions = {},
): ComputedRef<string> {
  if (!isClient) return computed(() => toValue(textRef))

  const width = ref(0)
  watch(() => toValue(elRef), (el, _previous, onCleanup) => {
    if (!el) return
    const style = getComputedStyle(el)
    width.value = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(([entry]) => { width.value = entry!.contentRect.width })
      observer.observe(el)
      onCleanup(() => observer.disconnect())
    }
  }, { immediate: true, flush: 'post' })

  let canvas: CanvasRenderingContext2D | null | undefined
  const line = computed(() => {
    const text = toValue(textRef)
    const el = toValue(elRef)
    if (!el || !(width.value > 0)) return text
    try {
      const ctx = canvas ??= el.ownerDocument.createElement('canvas').getContext('2d')
      if (!ctx) return text
      const style = getComputedStyle(el)
      ctx.font = style.font || `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      ctx.direction = style.direction as CanvasDirection
      ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
      ctx.wordSpacing = style.wordSpacing === 'normal' ? '0px' : style.wordSpacing
      const target = Math.min(width.value, options.targetUnits ?? Infinity)
      return justifyLine(text, target, candidate => ctx.measureText(candidate).width).text
    }
    catch {
      // Canvas access can be blocked or unavailable; keep the heading readable.
      return text
    }
  })
  watchPostEffect(() => {
    const el = toValue(elRef)
    if (el && el.textContent !== line.value) el.textContent = line.value
  })
  return line
}
