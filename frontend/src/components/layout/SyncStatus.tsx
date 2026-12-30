import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import {
  discard,
  flush,
  keepMine,
  pendingOperations,
  type Operation,
} from '@/offline/queue'

export function SyncStatus() {
  const [items, setItems] = useState<Operation[]>([])
  const [problem, setProblem] = useState('')
  const client = useQueryClient()
  const sync = useCallback(
    async (includeFailed = false) => {
      const before = (await pendingOperations()).length
      await flush(includeFailed)
      if ((await pendingOperations()).length < before)
        await client.invalidateQueries()
    },
    [client],
  )
  useEffect(() => {
    const load = () => void pendingOperations().then(setItems, () => {})
    const online = () => void sync().catch(() => {})
    window.addEventListener('queue-changed', load)
    window.addEventListener('online', online)
    load()
    online()
    return () => {
      window.removeEventListener('queue-changed', load)
      window.removeEventListener('online', online)
    }
  }, [sync])
  if (!items.length) return null
  const run = (task: Promise<unknown>) => {
    setProblem('')
    void task.catch((e: Error) => setProblem(e.message))
  }
  return (
    <section
      aria-label="Sync status"
      className="border-b border-border px-4 py-2 text-sm"
    >
      <p role="status">
        {items.length} change(s) waiting to sync.{' '}
        <button className="underline" onClick={() => run(sync(true))}>
          Sync now
        </button>
      </p>
      {items
        .filter((i) => i.status !== 'pending')
        .map((i) => (
          <p key={i.operation_id} className="text-warning">
            {i.type === 'journal'
              ? `Journal entry “${String(i.payload.title)}”`
              : `Progress for exercise ${i.target_id}`}
            : {i.error}{' '}
            {i.status === 'conflict' && (
              <button
                className="mr-2 underline"
                onClick={() =>
                  run(keepMine(i).then(() => client.invalidateQueries()))
                }
              >
                Keep my version
              </button>
            )}
            <button
              className="underline"
              onClick={() =>
                window.confirm('Discard this offline change?') &&
                run(discard(i.operation_id))
              }
            >
              Discard mine
            </button>
          </p>
        ))}
      {problem && (
        <p role="alert" className="text-error">
          {problem}
        </p>
      )}
    </section>
  )
}
