import { useQuery } from '@tanstack/react-query'
import {
  eachDayOfInterval,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from 'date-fns'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { EmptyState, Page } from '@/components/shared/Page'
import { input, useProgrammes } from '@/features/journal'
import { api } from '@/lib/api'

type Tally = {
  total: number
  completed: number
  percent: number
  needs_revision: number
  in_progress: number
}
type Activity = { date: string; completed: number; minutes: number }
type Data = {
  today: string
  current_streak: number
  longest_streak: number
  focus_minutes: number
  activity: Activity[]
  progress: Tally & { stages: (Tally & { id: number; title: string })[] }
  difficulty: (Tally & { name: string })[]
  upcoming: {
    id: number
    day_id: number
    day_number: number
    title: string
    status: string
  }[]
  recent: { at: string; text: string }[]
}

function useAnalytics() {
  const programmes = useProgrammes()
  const [picked, setPicked] = useState<number>()
  const id = picked ?? programmes[0]?.id
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const query = useQuery({
    queryKey: ['analytics', id, tz],
    queryFn: () =>
      api<Data>(`/programmes/${id}/analytics?tz=${encodeURIComponent(tz)}`),
    enabled: !!id,
    staleTime: 0,
  })
  const picker = programmes.length > 1 && (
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
  )
  return {
    data: query.data?.progress ? query.data : undefined,
    error: query.error,
    picker,
  }
}

const card = 'min-w-0 rounded-lg border border-border bg-card p-4'

function Stats({ data }: { data: Data }) {
  const p = data.progress
  const items = [
    ['Completed', `${p.completed} of ${p.total} (${p.percent}%)`],
    ['In progress', p.in_progress],
    ['Needs revision', p.needs_revision],
    [
      'Current streak',
      `${data.current_streak} ${data.current_streak === 1 ? 'day' : 'days'}`,
    ],
    [
      'Longest streak',
      `${data.longest_streak} ${data.longest_streak === 1 ? 'day' : 'days'}`,
    ],
    ['Focus hours', (data.focus_minutes / 60).toFixed(1)],
  ]
  return (
    <dl className="my-4 grid grid-cols-2 gap-3 md:grid-cols-3">
      {items.map(([name, value]) => (
        <div key={name} className={card}>
          <dt className="text-sm text-muted">{name}</dt>
          <dd className="font-mono text-xl">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Chart({
  title,
  rows,
  keys,
}: {
  title: string
  rows: object[]
  keys: [string, string][]
}) {
  return (
    <section className={card}>
      <h2 className="mb-2 font-medium">{title}</h2>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={rows}>
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }}
          />
          <YAxis
            allowDecimals={false}
            width={32}
            tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }}
          />
          <Tooltip
            contentStyle={{
              background: 'rgb(var(--card))',
              border: '1px solid rgb(var(--border))',
            }}
          />
          {keys.map(([key, label], i) => (
            <Bar
              key={key}
              dataKey={key}
              name={label}
              isAnimationActive={false}
              fill={`rgb(var(--${i ? 'accent' : 'primary'}))`}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </section>
  )
}

// Every period is listed, including those with no activity.
function periods(
  data: Data,
  starts: Date[],
  startOf: (d: Date) => Date,
  label: string,
) {
  return starts.map((start) => {
    const found = data.activity.filter(
      (a) => startOf(parseISO(a.date)).getTime() === startOf(start).getTime(),
    )
    return {
      name: format(start, label),
      completed: found.reduce((n, a) => n + a.completed, 0),
      minutes: found.reduce((n, a) => n + a.minutes, 0),
    }
  })
}

function Heatmap({ data }: { data: Data }) {
  const today = parseISO(data.today)
  const byDate = new Map(data.activity.map((a) => [a.date, a]))
  const days = eachDayOfInterval({
    start: startOfWeek(subDays(today, 364)),
    end: today,
  })
  return (
    <section className={card}>
      <h2 className="mb-2 font-medium">Contributions in the past year</h2>
      <div className="overflow-x-auto">
        <div className="grid w-max grid-flow-col grid-rows-7 gap-1">
          {days.map((day) => {
            const a = byDate.get(format(day, 'yyyy-MM-dd'))
            const text = `${format(day, 'd MMM yyyy')}: ${a?.completed ?? 0} completed, ${a?.minutes ?? 0} focus minutes`
            const level = !a
              ? 'bg-border'
              : a.completed >= 2
                ? 'bg-success'
                : a.completed
                  ? 'bg-success/70'
                  : 'bg-success/40'
            return (
              <div
                key={text}
                title={text}
                role="img"
                aria-label={text}
                className={`h-3 w-3 rounded-sm ${level}`}
              />
            )
          })}
        </div>
      </div>
    </section>
  )
}

export function Dashboard() {
  const { data, error, picker } = useAnalytics()
  return (
    <Page title="Dashboard">
      {picker}
      {error && <p role="alert">{error.message}</p>}
      {!data && !error && (
        <EmptyState message="Your statistics appear here once you have a programme." />
      )}
      {data && (
        <>
          <Stats data={data} />
          <div className="grid gap-4 md:grid-cols-2">
            <section className={card}>
              <h2 className="mb-2 font-medium">Pick up where you left off</h2>
              {data.upcoming.map((e) => (
                <Link
                  key={e.id}
                  to={`/days/${e.day_id}/exercises/${e.id}`}
                  className="block py-1 text-sm underline"
                >
                  Day {e.day_number}: {e.title}
                  {e.status === 'IN_PROGRESS' && ' (in progress)'}
                </Link>
              ))}
              {!data.upcoming.length && (
                <p className="text-sm text-muted">Nothing is waiting.</p>
              )}
            </section>
            <section className={card}>
              <h2 className="mb-2 font-medium">Recent activity</h2>
              {data.recent.map((r) => (
                <p key={r.at + r.text} className="py-1 text-sm">
                  {r.text}{' '}
                  <span className="text-muted">
                    ({new Date(r.at).toLocaleDateString()})
                  </span>
                </p>
              ))}
              {!data.recent.length && (
                <p className="text-sm text-muted">
                  No activity yet. Complete an exercise or save a focus session.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </Page>
  )
}

export function Analytics() {
  const { data, error, picker } = useAnalytics()
  const today = data ? parseISO(data.today) : new Date()
  return (
    <Page title="Analytics">
      {picker}
      {error && <p role="alert">{error.message}</p>}
      {data && (
        <>
          <Stats data={data} />
          <p className="mb-4 text-sm text-muted">
            Activity, streaks and hours cover all programmes. Stage and
            difficulty charts cover the selected one.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {!data.activity.length && (
              <EmptyState message="No activity recorded yet." />
            )}
            {!!data.activity.length && (
              <>
                <Chart
                  title="Completions, last 14 days"
                  keys={[['completed', 'Completed']]}
                  rows={periods(
                    data,
                    Array.from({ length: 14 }, (_, i) =>
                      subDays(today, 13 - i),
                    ),
                    (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()),
                    'd MMM',
                  )}
                />
                <Chart
                  title="Weekly completions"
                  keys={[['completed', 'Completed']]}
                  rows={periods(
                    data,
                    Array.from({ length: 12 }, (_, i) =>
                      subWeeks(today, 11 - i),
                    ),
                    startOfWeek,
                    'd MMM',
                  )}
                />
                <Chart
                  title="Monthly completions"
                  keys={[['completed', 'Completed']]}
                  rows={periods(
                    data,
                    Array.from({ length: 12 }, (_, i) =>
                      subMonths(today, 11 - i),
                    ),
                    startOfMonth,
                    'MMM',
                  )}
                />
                <Chart
                  title="Weekly focus minutes"
                  keys={[['minutes', 'Minutes']]}
                  rows={periods(
                    data,
                    Array.from({ length: 12 }, (_, i) =>
                      subWeeks(today, 11 - i),
                    ),
                    startOfWeek,
                    'd MMM',
                  )}
                />
              </>
            )}
            <Chart
              title="Stage completion (%)"
              keys={[['percent', 'Percent']]}
              rows={data.progress.stages.map((s, i) => ({
                name: `S${i + 1}`,
                percent: s.percent,
              }))}
            />
            <Chart
              title="Exercises by difficulty"
              keys={[
                ['total', 'Total'],
                ['completed', 'Completed'],
              ]}
              rows={data.difficulty}
            />
          </div>
          <div className="mt-4">
            <Heatmap data={data} />
          </div>
        </>
      )}
    </Page>
  )
}
