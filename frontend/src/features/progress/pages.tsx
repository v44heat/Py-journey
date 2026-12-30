import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState, Page } from '@/components/shared/Page'
import { Button } from '@/components/ui/button'
import { api, ApiError } from '@/lib/api'
import { enqueue } from '@/offline/queue'

type Tally = { total: number; completed: number; percent: number }
type RoadDay = Tally & {
  id: number
  day_number: number
  in_progress: number
  needs_revision: number
}
type Road = Tally & {
  stages: (Tally & { id: number; title: string; days: RoadDay[] })[]
}
type Exercise = {
  id: number
  title: string
  description: string
  status: string
  difficulty: string
  estimated_minutes: number
  concepts: string[]
  acceptance_criteria: string[]
}
type Day = Tally & {
  programme_id: number
  day_number: number
  exercises: Exercise[]
}
type Record_ = Record<string, string | number | null>

const statuses = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'NEEDS_REVISION']
const label = (s: string) =>
  (s[0] + s.slice(1).toLowerCase()).replace(/_/g, ' ')
const input = 'mt-1 w-full rounded-md border border-border bg-card px-3 py-2'

function Bar({ name, value }: { name: string; value: Tally }) {
  return (
    <label className="block text-sm">
      {name}: {value.completed} of {value.total} completed ({value.percent}%)
      <progress className="block h-2 w-full" max={100} value={value.percent} />
    </label>
  )
}

const tone = (d: RoadDay) => {
  if (d.needs_revision) return 'border-warning'
  if (d.total && d.completed === d.total) return 'border-success bg-success/20'
  return d.completed || d.in_progress ? 'border-accent' : 'border-border'
}

export function Roadmap() {
  const list = useQuery({
    queryKey: ['programmes'],
    queryFn: () =>
      api<{ id: number; title: string; status: string }[]>('/programmes'),
  })
  const programmes = Array.isArray(list.data) ? list.data : []
  const [picked, setPicked] = useState<number>()
  const id =
    picked ??
    (programmes.find((p) => p.status === 'ACTIVE') ?? programmes[0])?.id
  const road = useQuery({
    queryKey: ['roadmap', id],
    queryFn: () => api<Road>(`/programmes/${id}/roadmap`),
    enabled: !!id,
  })
  const error = list.error ?? road.error
  return (
    <Page title="Challenge roadmap">
      {error && <p role="alert">{error.message}</p>}
      {list.data && !programmes.length && (
        <EmptyState message="No programmes yet. Add one under Programmes." />
      )}
      {programmes.length > 1 && (
        <select
          aria-label="Programme"
          className={input}
          value={id}
          onChange={(e) => setPicked(Number(e.target.value))}
        >
          {programmes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      )}
      {road.data?.stages && (
        <div className="space-y-6">
          <Bar name="Programme" value={road.data} />
          <p className="text-sm text-muted">
            Green: day complete. Blue: started. Amber: needs revision.
          </p>
          {road.data.stages.map((stage) => (
            <section key={stage.id} className="space-y-2">
              <h2 className="font-medium">{stage.title}</h2>
              <Bar name="Stage" value={stage} />
              <div className="grid grid-cols-5 gap-1 sm:grid-cols-10">
                {stage.days.map((d) => (
                  <Link
                    key={d.id}
                    to={`/days/${d.id}`}
                    aria-label={`Day ${d.day_number}, ${d.completed} of ${d.total} completed${d.needs_revision ? ', needs revision' : ''}`}
                    className={`rounded border py-2 text-center font-mono text-xs ${tone(d)}`}
                  >
                    {d.day_number}
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </Page>
  )
}

export function DayPage() {
  const { id } = useParams()
  const { data, error } = useQuery({
    queryKey: ['day', id],
    queryFn: () => api<Day>(`/days/${id}`),
  })
  return (
    <Page title={data?.exercises ? `Day ${data.day_number}` : 'Challenge day'}>
      {error && <p role="alert">{error.message}</p>}
      {data?.exercises && (
        <div className="space-y-4">
          <Bar name="Day" value={data} />
          {data.exercises.map((e) => (
            <Link
              key={e.id}
              to={`/days/${id}/exercises/${e.id}`}
              className="block rounded-lg border border-border bg-card p-4 hover:border-accent"
            >
              <p>{e.description || e.title}</p>
              <p className="mt-1 text-sm text-muted">{label(e.status)}</p>
            </Link>
          ))}
          <Link to="/roadmap" className="text-sm underline">
            Back to roadmap
          </Link>
        </div>
      )}
    </Page>
  )
}

const areas = [
  ['remarks', 'Personal remarks'],
  ['challenges_faced', 'Challenges faced'],
  ['solution_approach', 'Solution approach'],
  ['improvement_notes', 'Improvement notes'],
]
const links = [
  ['github_repository_url', 'GitHub repository link'],
  ['github_commit_url', 'GitHub commit link'],
  ['github_branch', 'Branch'],
]

function ProgressForm({ id, record }: { id: number; record: Record_ }) {
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: async (body: Record_) => {
      try {
        await api(`/exercises/${id}/progress`, 'PUT', body)
        return 'saved'
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 0)) throw error
        await enqueue('progress', id, body)
        return 'queued'
      }
    },
    onSuccess: () => client.invalidateQueries(),
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = Object.fromEntries(
      new FormData(event.currentTarget),
    ) as Record<string, string>
    save.mutate({
      ...form,
      time_spent_minutes: Number(form.time_spent_minutes),
      difficulty_rating: form.difficulty_rating
        ? Number(form.difficulty_rating)
        : null,
    })
  }
  const value = (name: string) => String(record[name] ?? '')
  return (
    <form onSubmit={submit} onChange={() => save.reset()} className="space-y-3">
      <label className="block">
        Status
        <select name="status" className={input} defaultValue={value('status')}>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        Time spent (minutes)
        <input
          name="time_spent_minutes"
          type="number"
          min={0}
          className={input}
          defaultValue={value('time_spent_minutes')}
        />
      </label>
      <label className="block">
        How hard was it? (1 easy, 5 very hard)
        <input
          name="difficulty_rating"
          type="number"
          min={1}
          max={5}
          className={input}
          defaultValue={value('difficulty_rating')}
        />
      </label>
      {areas.map(([name, text]) => (
        <label key={name} className="block">
          {text}
          <textarea
            name={name}
            rows={3}
            className={input}
            defaultValue={value(name)}
          />
        </label>
      ))}
      {links.map(([name, text]) => (
        <label key={name} className="block">
          {text}
          <input
            name={name}
            type={name === 'github_branch' ? 'text' : 'url'}
            className={input}
            defaultValue={value(name)}
          />
        </label>
      ))}
      {(['github_repository_url', 'github_commit_url'] as const).map(
        (name) =>
          value(name).startsWith('https://github.com/') && (
            <a
              key={name}
              href={value(name)}
              target="_blank"
              rel="noopener noreferrer"
              className="mr-4 text-sm text-accent underline"
            >
              Open {name === 'github_commit_url' ? 'commit' : 'repository'}
            </a>
          ),
      )}
      {save.error && (
        <p role="alert" className="text-error">
          {save.error.message}
        </p>
      )}
      {save.isSuccess && (
        <p role="status" className="text-success">
          {save.data === 'queued'
            ? 'Saved on this device. It will sync later.'
            : 'Progress saved.'}
        </p>
      )}
      <Button type="submit" disabled={save.isPending}>
        Save progress
      </Button>
    </form>
  )
}

export function Workspace() {
  const { dayId, id } = useParams()
  const day = useQuery({
    queryKey: ['day', dayId],
    queryFn: () => api<Day>(`/days/${dayId}`),
  })
  // gcTime 0: always load the saved record before showing an editable form.
  const progress = useQuery({
    queryKey: ['progress', id],
    queryFn: () => api<Record_>(`/exercises/${id}/progress`),
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  const exercise = day.data?.exercises?.find((e) => e.id === Number(id))
  const error = day.error ?? progress.error
  return (
    <Page title="Exercise">
      {error && <p role="alert">{error.message}</p>}
      {exercise && progress.data && (
        <div className="space-y-4">
          <p className="text-lg">{exercise.description || exercise.title}</p>
          <p className="text-sm text-muted">
            {exercise.difficulty}, about {exercise.estimated_minutes} minutes.{' '}
            {exercise.concepts.join(', ')}
          </p>
          <ul className="list-disc pl-5 text-sm">
            {exercise.acceptance_criteria.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <ProgressForm key={id} id={exercise.id} record={progress.data} />
          <p className="space-x-4 text-sm">
            <Link
              to={`/journal?exercise=${id}&programme=${day.data!.programme_id}`}
              className="underline"
            >
              Write about this exercise
            </Link>
            <Link
              to={`/timer?exercise=${id}&programme=${day.data!.programme_id}`}
              className="underline"
            >
              Study this exercise
            </Link>
          </p>
          <Link to={`/days/${dayId}`} className="text-sm underline">
            Back to day
          </Link>
        </div>
      )}
    </Page>
  )
}
