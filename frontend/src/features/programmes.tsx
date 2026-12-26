import { useQuery } from '@tanstack/react-query'
import { EmptyState, Page } from '@/components/shared/Page'
import { api } from '@/lib/api'

type Summary = {
  id: number
  title: string
  duration_days: number
  total_exercises: number
}
type Detail = {
  stages: {
    id: number
    title: string
    days: {
      id: number
      day_number: number
      exercises: { id: number; description: string }[]
    }[]
  }[]
}

function Stages({ id }: { id: number }) {
  const { data, error } = useQuery({
    queryKey: ['programme', id],
    queryFn: () => api<Detail>(`/programmes/${id}`),
  })
  if (error) return <p role="alert">{error.message}</p>
  if (!data) return <p role="status">Loading…</p>
  return data.stages.map((stage) => (
    <details
      key={stage.id}
      className="mt-2 rounded-lg border border-border bg-card p-3"
    >
      <summary className="cursor-pointer font-medium">{stage.title}</summary>
      {stage.days.map((day) => (
        <section key={day.id} className="mt-3">
          <h3 className="font-mono text-sm text-accent">
            Day {day.day_number}
          </h3>
          <ol className="list-decimal pl-5 text-sm">
            {day.exercises.map((e) => (
              <li key={e.id}>{e.description}</li>
            ))}
          </ol>
        </section>
      ))}
    </details>
  ))
}

export function Programmes() {
  const { data, error } = useQuery({
    queryKey: ['programmes'],
    queryFn: () => api<Summary[]>('/programmes'),
  })
  return (
    <Page title="Programmes">
      {error && <p role="alert">{error.message}</p>}
      {Array.isArray(data) && data.length === 0 && (
        <EmptyState message="No programmes yet. In backend, run: python -m app.seed" />
      )}
      {Array.isArray(data) &&
        data.map((p) => (
          <section key={p.id} className="mb-6">
            <h2 className="text-lg font-semibold">{p.title}</h2>
            <p className="text-sm text-muted">
              {p.duration_days} days, {p.total_exercises} exercises
            </p>
            <Stages id={p.id} />
          </section>
        ))}
    </Page>
  )
}
