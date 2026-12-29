import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, Page } from '@/components/shared/Page'
import { input } from '@/features/journal'
import { api } from '@/lib/api'

const card = 'rounded-lg border border-border bg-card p-4'

export function MilestoneNotice() {
  const tz = encodeURIComponent(
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  )
  const client = useQueryClient()
  const { data } = useQuery({
    queryKey: ['milestones'],
    queryFn: () => api<string[]>(`/achievements/check?tz=${tz}`, 'POST'),
  })
  const [names, setNames] = useState<string[]>([])
  useEffect(() => {
    if (!Array.isArray(data) || !data.length) return
    setNames((old) => [...new Set([...old, ...data])])
    void client.invalidateQueries({ queryKey: ['achievements'] })
  }, [data, client])
  if (!names.length) return null
  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-10 max-w-xs rounded-lg border border-success bg-card p-4 shadow-lg"
    >
      <p className="font-medium">Achievement unlocked: {names.join(', ')}</p>
      <button className="text-sm underline" onClick={() => setNames([])}>
        Dismiss
      </button>
    </div>
  )
}

type Award = {
  id: number
  name: string
  description: string
  unlocked_at: string | null
}

export function Achievements() {
  const { data, error } = useQuery({
    queryKey: ['achievements'],
    queryFn: () => api<Award[]>('/achievements'),
  })
  return (
    <Page title="Achievements">
      {error && <p role="alert">{error.message}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.isArray(data) &&
          data.map((a) => (
            <article
              key={a.id}
              className={`${card} ${a.unlocked_at ? 'border-success' : 'text-muted'}`}
            >
              <h2 className="font-medium">{a.name}</h2>
              <p className="text-sm">{a.description}</p>
              <p className="text-sm">
                {a.unlocked_at
                  ? `Unlocked ${new Date(a.unlocked_at).toLocaleDateString()}`
                  : 'Locked'}
              </p>
            </article>
          ))}
      </div>
    </Page>
  )
}

type Due = {
  id: number
  day_id: number
  title: string
  programme: string
  difficulty: string
  remarks: string | null
  challenges_faced: string | null
}
type Past = {
  id: number
  title: string
  note: string
  outcome: string
  created_at: string
}
const outcomes: Record<string, string> = {
  NEEDS_REVISION: 'Still needs revision',
  IN_PROGRESS: 'Back to in progress',
  COMPLETED: 'Reviewed and completed',
}

function ReviewCard({ item }: { item: Due }) {
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: (body: object) => api(`/revision/${item.id}`, 'POST', body),
    onSuccess: () => client.invalidateQueries(),
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    save.mutate(Object.fromEntries(new FormData(form)), {
      onSuccess: () => form.reset(),
    })
  }
  return (
    <article className={`${card} space-y-2`}>
      <h2>
        <Link
          className="underline"
          to={`/days/${item.day_id}/exercises/${item.id}`}
        >
          {item.title}
        </Link>
      </h2>
      <p className="text-sm text-muted">
        {item.programme}, {item.difficulty}
      </p>
      {item.remarks && (
        <p className="whitespace-pre-wrap text-sm">
          Your remarks: {item.remarks}
        </p>
      )}
      {item.challenges_faced && (
        <p className="whitespace-pre-wrap text-sm">
          Challenges: {item.challenges_faced}
        </p>
      )}
      <form onSubmit={submit} className="space-y-2">
        <label className="block text-sm">
          Revision note
          <textarea name="note" rows={2} className={input} />
        </label>
        <label className="block text-sm">
          Result
          <select name="outcome" className={input}>
            {Object.entries(outcomes).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {save.error && (
          <p role="alert" className="text-error">
            {save.error.message}
          </p>
        )}
        <button className="text-sm underline" disabled={save.isPending}>
          Save review
        </button>
      </form>
    </article>
  )
}

export function Revision() {
  const [programme, setProgramme] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const { data, error } = useQuery({
    queryKey: ['revision'],
    queryFn: () => api<{ due: Due[]; history: Past[] }>('/revision'),
  })
  const due = data?.due ?? []
  const shown = due.filter(
    (d) =>
      (!programme || d.programme === programme) &&
      (!difficulty || d.difficulty === difficulty),
  )
  const filter = (
    label: string,
    value: string,
    set: (v: string) => void,
    all: string[],
  ) => (
    <label className="text-sm">
      {label}
      <select
        className={input}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">All</option>
        {[...new Set(all)].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  )
  return (
    <Page title="Revision centre">
      {error && <p role="alert">{error.message}</p>}
      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        {filter(
          'Programme',
          programme,
          setProgramme,
          due.map((d) => d.programme),
        )}
        {filter(
          'Difficulty',
          difficulty,
          setDifficulty,
          due.map((d) => d.difficulty),
        )}
      </div>
      {data?.due && !shown.length && (
        <EmptyState message="Nothing to revise here." />
      )}
      <div className="space-y-3">
        {shown.map((item) => (
          <ReviewCard key={item.id} item={item} />
        ))}
      </div>
      {!!data?.history?.length && (
        <section className="mt-8">
          <h2 className="font-semibold">Revision history</h2>
          {data.history.map((h) => (
            <p key={h.id} className="whitespace-pre-wrap py-1 text-sm">
              {new Date(h.created_at).toLocaleDateString()}, {h.title}:{' '}
              {outcomes[h.outcome]}. {h.note}
            </p>
          ))}
        </section>
      )}
    </Page>
  )
}
