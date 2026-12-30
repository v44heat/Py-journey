import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import Markdown from 'react-markdown'
import { EmptyState, Page } from '@/components/shared/Page'
import { Button } from '@/components/ui/button'
import { api, ApiError } from '@/lib/api'
import { enqueue } from '@/offline/queue'

export const input =
  'mt-1 w-full rounded-md border border-border bg-card px-3 py-2'
export const useProgrammes = () => {
  const { data } = useQuery({
    queryKey: ['programmes'],
    queryFn: () => api<{ id: number; title: string }[]>('/programmes'),
  })
  return Array.isArray(data) ? data : []
}

type Entry = {
  id: number
  programme_id: number
  exercise_id: number | null
  title: string
  content: string
  tags: string[]
  created_at: string
}

export function Journal() {
  const [params] = useSearchParams()
  const exercise = Number(params.get('exercise')) || null
  const [editing, setEditing] = useState<Entry | 'new' | null>(
    exercise ? 'new' : null,
  )
  const [filter, setFilter] = useState({
    q: '',
    tag: '',
    programme_id: '',
    start: '',
    end: '',
  })
  const programmes = useProgrammes()
  const client = useQueryClient()
  const query = new URLSearchParams(
    Object.entries(filter).filter(([, v]) => v),
  ).toString()
  const list = useQuery({
    queryKey: ['journal', query],
    queryFn: () => api<Entry[]>(`/journal?${query}`),
  })
  const change = useMutation({
    mutationFn: async ([path, method, body]: [string, string, object?]) => {
      try {
        await api(path, method, body)
      } catch (error) {
        // Only new entries are drafted offline; edits and deletes need a connection.
        const draftable =
          method === 'POST' && error instanceof ApiError && error.status === 0
        if (!draftable) throw error
        await enqueue('journal', null, body as Record<string, unknown>)
      }
    },
    onSuccess: () => {
      setEditing(null)
      return client.invalidateQueries({ queryKey: ['journal'] })
    },
  })
  const current = editing === 'new' ? null : editing
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const f = Object.fromEntries(new FormData(event.currentTarget)) as Record<
      string,
      string
    >
    const body = {
      title: f.title,
      content: f.content,
      programme_id: Number(f.programme_id),
      exercise_id: current ? current.exercise_id : exercise,
      tags: f.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    }
    change.mutate([
      current ? `/journal/${current.id}` : '/journal',
      current ? 'PUT' : 'POST',
      body,
    ])
  }
  const [draft, setDraft] = useState('')
  const start = (entry: Entry | 'new') => {
    change.reset()
    setDraft(entry === 'new' ? '' : entry.content)
    setEditing(entry)
  }
  const options = programmes.map((p) => (
    <option key={p.id} value={p.id}>
      {p.title}
    </option>
  ))
  return (
    <Page title="Learning journal">
      {editing && programmes.length ? (
        <form key={current?.id ?? 'new'} onSubmit={save} className="space-y-3">
          <label className="block">
            Programme
            <select
              name="programme_id"
              className={input}
              defaultValue={
                current?.programme_id ??
                (Number(params.get('programme')) || undefined)
              }
            >
              {options}
            </select>
          </label>
          <label className="block">
            Title
            <input
              name="title"
              required
              maxLength={200}
              className={input}
              defaultValue={current?.title}
            />
          </label>
          <label className="block">
            Entry (Markdown)
            <textarea
              name="content"
              rows={8}
              className={input}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <div
            className="rounded-md border border-border p-3"
            aria-label="Preview"
          >
            <Markdown>{draft}</Markdown>
          </div>
          <label className="block">
            Tags (comma separated)
            <input
              name="tags"
              className={input}
              defaultValue={current?.tags.join(', ')}
            />
          </label>
          {change.error && (
            <p role="alert" className="text-error">
              {change.error.message}
            </p>
          )}
          <Button type="submit" disabled={change.isPending}>
            Save entry
          </Button>
          <button
            type="button"
            className="ml-4"
            onClick={() => setEditing(null)}
          >
            Cancel
          </button>
        </form>
      ) : (
        <>
          <Button onClick={() => start('new')} disabled={!programmes.length}>
            New entry
          </Button>
          <div className="my-4 grid gap-2 sm:grid-cols-2">
            {(['q', 'tag', 'start', 'end'] as const).map((key) => (
              <label key={key} className="text-sm">
                {{ q: 'Search', tag: 'Tag', start: 'From', end: 'To' }[key]}
                <input
                  type={key === 'start' || key === 'end' ? 'date' : 'search'}
                  className={input}
                  value={filter[key]}
                  onChange={(e) =>
                    setFilter({ ...filter, [key]: e.target.value })
                  }
                />
              </label>
            ))}
            <label className="text-sm">
              Programme
              <select
                className={input}
                value={filter.programme_id}
                onChange={(e) =>
                  setFilter({ ...filter, programme_id: e.target.value })
                }
              >
                <option value="">All</option>
                {options}
              </select>
            </label>
          </div>
          {(list.error ?? change.error) && (
            <p role="alert">{(list.error ?? change.error)!.message}</p>
          )}
          {Array.isArray(list.data) && !list.data.length && (
            <EmptyState message="No entries match." />
          )}
          {Array.isArray(list.data) &&
            list.data.map((e) => (
              <article
                key={e.id}
                className="mb-3 rounded-lg border border-border bg-card p-4"
              >
                <h2 className="font-semibold">{e.title}</h2>
                <p className="text-sm text-muted">
                  {new Date(e.created_at).toLocaleString()} {e.tags.join(', ')}
                </p>
                <Markdown>{e.content}</Markdown>
                <button
                  className="mr-4 text-sm underline"
                  onClick={() => start(e)}
                >
                  Edit
                </button>
                <button
                  className="text-sm text-error underline"
                  onClick={() =>
                    window.confirm(`Delete "${e.title}"?`) &&
                    change.mutate([`/journal/${e.id}`, 'DELETE'])
                  }
                >
                  Delete
                </button>
              </article>
            ))}
        </>
      )}
    </Page>
  )
}
