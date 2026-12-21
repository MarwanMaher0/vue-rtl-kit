/**
 * Runs the code blocks of the image compare guides (EN and AR) for real: each
 * `vue` block is compiled as an SFC and mounted, each `ts` block is evaluated
 * line by line. A wrong import, prop or comment in a guide fails this suite.
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileScript, parse } from '@vue/compiler-sfc'
import { mount } from '@vue/test-utils'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import * as Vue from 'vue'
import { nextTick } from 'vue'
import type { Component } from 'vue'
import * as kit from '../src/index'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function blocks(file: string, lang: string): string[] {
  const text = readFileSync(resolve(root, file), 'utf8')
  return [...text.matchAll(new RegExp('```' + lang + '\\n([\\s\\S]*?)```', 'g'))].map(match => match[1]!)
}

function run(code: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  const js = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const modules: Record<string, unknown> = { 'vue': Vue, 'vue-rtl-kit': kit }
  const module = { exports: {} as Record<string, unknown> }
  new Function('require', 'module', 'exports', ...Object.keys(extra), js)(
    (id: string) => {
      if (!(id in modules)) throw new Error(`Guide imports an unknown module: ${id}`)
      return modules[id]
    },
    module,
    module.exports,
    ...Object.values(extra),
  )
  return module.exports
}

function sfc(source: string): Component {
  const { descriptor, errors } = parse(source, { filename: 'guide.vue' })
  expect(errors).toEqual([])
  const script = compileScript(descriptor, { id: 'guide', inlineTemplate: true })
  return run(script.content).default as Component
}

const GUIDES = ['site/guide/image-compare.md', 'site/ar/guide/image-compare.md']

describe.each(GUIDES)('%s', (file) => {
  const vueBlocks = blocks(file, 'vue')

  it('has the component example, the custom markup example and the helpers example', () => {
    expect(vueBlocks).toHaveLength(2)
    expect(blocks(file, 'ts')).toHaveLength(1)
  })

  it('mounts the component example: a mirrored RTL slider that follows the keyboard', async () => {
    const wrapper = mount(sfc(vueBlocks[0]!), { attachTo: document.body })
    try {
      const handle = wrapper.get('[role="slider"]')
      expect(wrapper.get('.rtl-compare').attributes('dir')).toBe('rtl')
      expect(handle.attributes('aria-valuenow')).toBe('50')
      await handle.trigger('keydown', { key: 'ArrowRight' })
      // ArrowRight lowers the position in RTL.
      expect(handle.attributes('aria-valuenow')).toBe('45')
      await handle.trigger('keydown', { key: 'ArrowLeft' })
      await handle.trigger('keydown', { key: 'ArrowLeft' })
      expect(handle.attributes('aria-valuenow')).toBe('55')
      expect(wrapper.get('.rtl-compare-before').attributes('style')).toContain('inset(0 0 0 45%)')
      expect(wrapper.findAll('img')).toHaveLength(2)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('mounts the useImageCompare example: a slider that moves and clips both layers', async () => {
    const wrapper = mount(sfc(vueBlocks[1]!), { attachTo: document.body })
    try {
      const handle = wrapper.get('[role="slider"]')
      expect(handle.attributes('tabindex')).toBe('0')
      expect(handle.attributes('style')).toContain('inset-inline-start: 50%')
      await handle.trigger('keydown', { key: 'ArrowRight' })
      await nextTick()
      expect(handle.attributes('aria-valuenow')).toBe('55')
      expect(handle.attributes('style')).toContain('inset-inline-start: 55%')
      const layers = wrapper.findAll('.layer')
      expect(layers).toHaveLength(2)
      expect(layers[0]!.attributes('style')).toContain('clip-path: inset(0 0 0 55%)')
      expect(layers[1]!.attributes('style')).toContain('clip-path: inset(0 45% 0 0)')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('evaluates the helper snippet and its trailing result comments', () => {
    const lines = blocks(file, 'ts')[0]!.split('\n')
    const imports = lines.filter(line => line.startsWith('import ')).join('\n')
    const calls = lines.filter(line => line.trim() && !line.startsWith('import '))
    expect(calls.length).toBeGreaterThan(2)
    let checked = 0
    for (const line of calls) {
      const [expression, expected] = line.split(/\s+\/\/\s+/) as [string, string | undefined]
      const exports = run(`${imports}\nexport const result = ${expression}`)
      if (expected === undefined) {
        expect(exports.result).toBeDefined()
        continue
      }
      const value = new Function(`return (${expected})`)()
      expect(exports.result).toEqual(value)
      checked++
    }
    expect(checked).toBeGreaterThanOrEqual(3)
  })
})
