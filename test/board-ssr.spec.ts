// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports the board helpers and renders the board without a DOM', async () => {
  expect(typeof document).toBe('undefined')
  const { boardAnnounce, boardDropTarget, boardMove, boardMoveCard, createRtl, KanbanBoard, useBoard } = await import('../src')

  expect(boardMove('ArrowLeft', { col: 0, row: 0, counts: [2, 1], dir: 'rtl' })).toEqual({ col: 1, row: 0 })
  expect(boardMoveCard([['a', 'b'], ['c']], { col: 0, row: 1 }, { col: 1, row: 0 })).toEqual([['a'], ['b', 'c']])
  expect(boardDropTarget({ x: 250, y: 15 }, [
    { left: 200, width: 100, cards: [{ top: 0, height: 20 }] },
    { left: 0, width: 100, cards: [] },
  ], 'rtl')).toEqual({ col: 0, index: 1 })
  expect(boardAnnounce({ type: 'drop', card: 'a', from: { col: 0, row: 0 }, to: { col: 1, row: 0 }, total: 2 }, { names: ['Backlog', 'Doing'] }))
    .toContain('Placed')

  // The composable keeps its state without a document.
  const columns = ref([['a', '<b>'], []])
  const board = useBoard<string>({ columns, dir: () => 'rtl' })
  board.onKeydown({ key: ' ' })
  board.onKeydown({ key: 'ArrowLeft' })
  expect(board.board.value).toEqual([['<b>'], ['a']])
  board.onKeydown({ key: 'Escape' })
  expect(board.board.value).toEqual([['a', '<b>'], []])

  const app = createSSRApp({
    render: () => h(KanbanBoard, { columns: [['a', '<b>'], []], names: ['Backlog', 'Doing'], dir: 'rtl' }),
  })
  app.use(createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' }))
  const html = await renderToString(app)
  expect(html).toContain('class="rtl-board" dir="rtl"')
  expect(html).toContain('role="group" aria-label="Backlog"')
  expect(html).toContain('role="listitem"')
  expect(html).toContain('&lt;b&gt;')
  expect(html.match(/tabindex="0"/g)).toHaveLength(1)
  expect(html).toContain('role="status" aria-live="polite" aria-atomic="true"')
})
