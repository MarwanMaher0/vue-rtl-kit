import type { SlotsType } from 'vue'
import { defineComponent, h, shallowRef, watch } from 'vue'
import { createSmsCounterState } from '../composables/useSmsCounter'
import type { SmsInfo } from '../sms'

export interface SmsCounterSlotProps {
  info: SmsInfo
  overLimit: boolean
  label: string
}

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const

/** A headless SMS counter with a separate, segment-only live region. */
export const SmsCounter = /*#__PURE__*/ defineComponent({
  name: 'SmsCounter',
  inheritAttrs: false,
  props: {
    text: { type: String, required: true },
    maxSegments: { type: Number, default: undefined },
    locale: { type: String, default: undefined },
  },
  slots: Object as SlotsType<{ default: SmsCounterSlotProps }>,
  setup(props, { attrs, slots }) {
    const { info, overLimit, label, segmentLabel, language } = createSmsCounterState(() => props.text, {
      maxSegments: () => props.maxSegments,
      locale: () => props.locale,
    })
    const announcement = shallowRef({ text: '', lang: undefined as string | undefined })
    watch(() => info.value.segments, () => {
      announcement.value = { text: segmentLabel.value, lang: language.value }
    })

    return () => [
      slots.default?.({ info: info.value, overLimit: overLimit.value, label: label.value })
        ?? h('span', { lang: language.value, dir: 'auto', ...attrs }, label.value),
      h('span', {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        lang: announcement.value.lang,
        dir: 'auto',
        style: visuallyHidden,
      }, announcement.value.text),
    ]
  },
})

export default SmsCounter
