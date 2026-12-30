import 'fake-indexeddb/auto'
import { afterEach, expect, test, vi } from 'vitest'
import { api, clearToken } from '../src/lib/api'

afterEach(() => vi.unstubAllGlobals())
const down = () =>
  vi.stubGlobal('fetch', async () => {
    throw new TypeError('offline')
  })

test('reads are served offline, writes are refused, sign-out clears', async () => {
  vi.stubGlobal('fetch', async () => new Response('{"day":1}'))
  await api('/days/1')
  down()
  expect(await api('/days/1')).toEqual({ day: 1 })
  await expect(api('/journal', 'POST', {})).rejects.toThrow('offline')
  clearToken()
  await new Promise((r) => setTimeout(r, 20))
  await expect(api('/days/1')).rejects.toThrow('Not available offline')
})
