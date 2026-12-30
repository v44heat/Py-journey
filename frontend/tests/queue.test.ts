import 'fake-indexeddb/auto'
import { expect, test, vi } from 'vitest'
import { remember } from '../src/offline/cache'
import { enqueue, flush, pendingOperations } from '../src/offline/queue'

test('edits merge, then conflicts are kept rather than overwritten', async () => {
  await remember('/auth/me', { id: 1 })
  await remember('/exercises/5/progress', {
    status: 'NOT_STARTED',
    updated_at: 'base',
  })
  await enqueue('progress', 5, { status: 'IN_PROGRESS' })
  await enqueue('progress', 5, { status: 'COMPLETED' })
  const [only, ...rest] = await pendingOperations()
  expect(rest).toEqual([])
  expect(only.base_updated_at).toBe('base')

  vi.stubGlobal(
    'fetch',
    async () => new Response('{"detail":"changed"}', { status: 409 }),
  )
  await flush()
  expect((await pendingOperations())[0].status).toBe('conflict')
  vi.unstubAllGlobals()
})
