import { GlobalWindow } from 'happy-dom-test'
import type { Environment } from 'vitest/environments'
import { populateGlobal } from 'vitest/environments'

// Use the current happy-dom under a test-only alias: the pinned Nuxt test
// utilities declare an older, optional happy-dom peer.
export default {
  name: 'happy-dom',
  transformMode: 'web',
  setup(global) {
    const window = new GlobalWindow({ url: 'http://localhost' })
    const { keys, originals } = populateGlobal(global, window, { bindFunctions: true })
    return {
      async teardown() {
        await window.happyDOM.close()
        for (const key of keys) delete global[key]
        for (const [key, value] of originals) global[key] = value
      },
    }
  },
} satisfies Environment
