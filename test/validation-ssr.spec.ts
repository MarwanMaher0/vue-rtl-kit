// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports the renderer and composable and renders concurrent forms without a DOM or shared locale', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { validationMessage } = await import('../src/validation')
  const { useValidationMessages } = await import('../src/composables/useValidationMessages')
  const entry = await import('../src')
  expect(entry.validationMessage).toBe(validationMessage)
  expect(entry.useValidationMessages).toBe(useValidationMessages)
  const render = (locale: string) => renderToString(createSSRApp({
    async setup() {
      const { t } = useValidationMessages({ locale, labels: { id: 'ID' } })
      await Promise.resolve()
      return () => h('p', t('minLength', { min: 2 }, 'id'))
    },
  }))
  expect(await Promise.all([render('ar'), render('en')])).toEqual([
    '<p>حقل \u2068ID\u2069: الحد الأدنى حرفان</p>',
    '<p>\u2068ID\u2069: At least 2 characters</p>',
  ])
})
