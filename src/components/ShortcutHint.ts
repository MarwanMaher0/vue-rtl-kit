import type { PropType, VNode } from 'vue'
import { defineComponent, h, onMounted, shallowRef } from 'vue'
import { useDirection } from '../composables/useDirection'
import type { ParsedShortcut, ShortcutPlatform } from '../shortcuts'
import { detectShortcutPlatform, shortcutLabels } from '../shortcuts'
import type { Direction } from '../types'

/** Render a chord as a left-to-right isolate in a menu or help message. */
export const ShortcutHint = /*#__PURE__*/ defineComponent({
  name: 'ShortcutHint',
  props: {
    shortcut: { type: [String, Object] as PropType<string | ParsedShortcut>, required: true },
    locale: { type: String, default: undefined },
    platform: { type: String as PropType<ShortcutPlatform>, default: undefined },
    dir: { type: String as PropType<Direction>, default: undefined },
  },
  setup(props) {
    const scope = useDirection()
    // Start with the same platform on server and client to avoid hydration
    // mismatches. An explicit prop can give the intended label on the server.
    const detected = shallowRef<ShortcutPlatform>('windows')
    onMounted(() => { detected.value = detectShortcutPlatform() })

    return () => {
      const { keys, separator, language, accessibleLabel } = shortcutLabels(props.shortcut, {
        locale: props.locale ?? scope.locale.value,
        platform: props.platform ?? detected.value,
        dir: props.dir ?? scope.dir.value,
      })
      const children: (string | VNode)[] = []
      for (const key of keys) {
        if (children.length && separator) children.push(separator)
        children.push(h('kbd', { dir: 'ltr' }, key))
      }
      return h('bdi', { dir: 'ltr', lang: language, role: 'group', 'aria-label': accessibleLabel }, [
        h('span', { 'aria-hidden': 'true' }, children),
      ])
    }
  },
})
