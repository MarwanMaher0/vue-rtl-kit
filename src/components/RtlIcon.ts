import type { PropType } from 'vue'
import { defineComponent, h } from 'vue'
import { useIconMirror } from '../composables/useIconMirror'
import type { Direction } from '../types'

/**
 * Wrap an icon so it flips in RTL when its name says it points along the
 * reading direction.
 *
 * Renders `<span aria-hidden="true">` around the default slot. The span is
 * `inline-flex` because `transform` has no effect on an inline box; it gets
 * `transform: scaleX(-1)` when the icon is mirrored. The icon itself comes
 * from the slot, so any SVG, icon font or icon component works.
 *
 * @example
 * <RtlIcon name="arrow-left"><ArrowLeftIcon /></RtlIcon>
 */
export const RtlIcon = /*#__PURE__*/ defineComponent({
  name: 'RtlIcon',
  props: {
    /** Icon name to look up, in any case style and with any set prefix. */
    name: { type: String, default: undefined },
    /** Direction to use instead of the current direction scope. */
    dir: {
      type: String as PropType<Direction | undefined>,
      default: undefined,
      validator: (value: string) => value === 'rtl' || value === 'ltr',
    },
    /** Replace the name lookup: `true` flips in RTL, `false` never flips. */
    mirror: { type: Boolean as PropType<boolean | undefined>, default: undefined },
  },
  setup(props, { slots }) {
    const { style } = useIconMirror(() => props.name, {
      dir: () => props.dir,
      mirror: () => props.mirror,
    })
    return () => h('span', { 'aria-hidden': 'true', style: [{ display: 'inline-flex' }, style.value] }, slots.default?.())
  },
})
