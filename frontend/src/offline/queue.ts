import { createStore, del, set, values } from 'idb-keyval'
import { api, ApiError } from '@/lib/api'
import { recall, remember } from '@/offline/cache'

// A separate database: signing out clears cached reads but keeps unsent work.
let store: ReturnType<typeof createStore>
const queue = () => (store ??= createStore('pyjourney-queue', 'operations'))

export type Operation = {
  operation_id: string
  user_id: number
  type: 'progress' | 'journal'
  target_id: number | null
  base_updated_at: string | null
  payload: Record<string, unknown>
  created_at: string
  status: 'pending' | 'failed' | 'conflict'
  retries: number
  error?: string
}

const changed = () => window.dispatchEvent(new Event('queue-changed'))
const userId = async () => (await recall<{ id: number }>('/auth/me'))?.id

export async function pendingOperations() {
  const owner = await userId()
  const all = await values<Operation>(queue())
  return all
    .filter((o) => o.user_id === owner)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
}

export async function enqueue(
  type: Operation['type'],
  target: number | null,
  payload: Operation['payload'],
) {
  const owner = await userId()
  if (!owner) throw new Error('Sign in while online first.')
  // A newer edit of the same exercise replaces the unsent one, keeping its original base.
  const older =
    type === 'progress'
      ? (await pendingOperations()).find(
          (o) => o.type === type && o.target_id === target,
        )
      : undefined
  let base = older?.base_updated_at ?? null
  if (type === 'progress') {
    const path = `/exercises/${target}/progress`
    const saved = await recall<Record<string, unknown>>(path)
    if (!older) base = (saved?.updated_at as string) ?? null
    await remember(path, { ...saved, ...payload }) // so the form shows the queued values
  }
  const operation: Operation = {
    operation_id: crypto.randomUUID(),
    user_id: owner,
    type,
    target_id: target,
    base_updated_at: base,
    payload,
    created_at: new Date().toISOString(),
    status: 'pending',
    retries: 0,
  }
  await set(operation.operation_id, operation, queue())
  if (older) await del(older.operation_id, queue())
  changed()
}

export async function discard(id: string) {
  await del(id, queue())
  changed()
}

let running = false

export async function flush(includeFailed = false) {
  if (running) return
  running = true
  try {
    for (const op of await pendingOperations()) {
      if (
        op.status === 'conflict' ||
        (op.status === 'failed' && !includeFailed)
      )
        continue
      const { operation_id, type, target_id, base_updated_at, payload } = op
      try {
        await api('/sync', 'POST', {
          operation_id,
          type,
          target_id,
          base_updated_at,
          payload,
        })
        await del(operation_id, queue())
      } catch (error) {
        const status = error instanceof ApiError ? error.status : -1
        if (status === 0 || status === 401) break // offline or signed out: try later
        await set(
          operation_id,
          {
            ...op,
            status: status === 409 ? 'conflict' : 'failed',
            retries: op.retries + 1,
            error: (error as Error).message,
          },
          queue(),
        )
      }
    }
  } finally {
    running = false
    changed()
  }
}

// Only on the person's explicit choice: rebase onto the server's copy and resend.
export async function keepMine(op: Operation) {
  const current = await api<{ updated_at?: string }>(
    `/exercises/${op.target_id}/progress`,
  )
  await set(
    op.operation_id,
    { ...op, base_updated_at: current.updated_at ?? null, status: 'pending' },
    queue(),
  )
  await flush()
}
