import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  test: {
    include: ['test/browser/**/*.browser.ts'],
    browser: {
      enabled: true,
      provider: 'playwright',
      providerOptions: {
        context: { permissions: ['clipboard-read', 'clipboard-write'] },
      },
      name: 'chromium',
      headless: true,
      screenshotFailures: false,
    },
  },
})
