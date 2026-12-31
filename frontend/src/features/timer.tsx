import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Page } from '@/components/shared/Page'
import { Button } from '@/components/ui/button'
import { input, useProgrammes } from '@/features/journal'
import { api } from '@/lib/api'
import { elapsed, endTime, pause, resume, type Timer } from '@/lib/timer'

const KEY = 'study-timer'
const load = (): Timer | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}
const presets = { FOCUS: 25, SHORT_BREAK: 5, LONG_BREAK: 15 }
const names = {
  FOCUS: 'Focus',
  SHORT_BREAK: 'Short break',
  LONG_BREAK: 'Long break',
}
type History = {
  focus_minutes: number
  items: {
    id: number
    started_at: string
    duration_minutes: number
    session_type: keyof typeof names
    exercise_id: number | null
  }[]
}

export function StudyTimer() {
  const [params] = useSearchParams()
  const [timer, setTimer] = useState(load)
  const [now, setNow] = useState(Date.now)
  const [type, setType] = useState<keyof typeof presets>('FOCUS')
  const [minutes, setMinutes] = useState(25)
  const [picked, setPicked] = useState<number>()
  const programmes = useProgrammes()
  const fromLink = Number(params.get('programme')) || undefined
  const programme = picked ?? fromLink ?? programmes[0]?.id
  const exercise =
    programme === fromLink ? Number(params.get('exercise')) || null : null
  const client = useQueryClient()
  const history = useQuery({
    queryKey: ['sessions'],
    queryFn: () => api<History>('/study-sessions'),
  })

  const update = (next: Timer | null) => {
    setTimer(next)
    setNow(Date.now())
    try {
      if (next) localStorage.setItem(KEY, JSON.stringify(next))
      else localStorage.removeItem(KEY)
    } catch {
      /* timer still works, but will not survive a refresh */
    }
  }
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(tick)
  }, [])

  const save = useMutation({
    mutationFn: (t: Timer) => {
      const at = Date.now()
      return api('/study-sessions', 'POST', {
        programme_id: t.programme_id,
        exercise_id: t.exercise_id,
        session_type: t.type,
        started_at: new Date(t.startedAt).toISOString(),
        ended_at: new Date(endTime(t, at)).toISOString(),
        duration_minutes: Math.floor(elapsed(t, at) / 60_000),
      })
    },
    onSuccess: () => {
      update(null)
      return client.invalidateQueries({ queryKey: ['sessions'] })
    },
  })

  const left = timer
    ? Math.ceil((timer.minutes * 60_000 - elapsed(timer, now)) / 1000)
    : minutes * 60
  const prefs = useQuery({
    queryKey: ['settings'],
    queryFn: () => api<{ notifications_enabled: boolean }>('/settings'),
  })
  const notify = !!prefs.data?.notifications_enabled
  const finished = !!timer && left === 0
  useEffect(() => {
    if (
      finished &&
      notify &&
      'Notification' in window &&
      Notification.permission === 'granted'
    )
      new Notification('PyJourney', {
        body: 'Your timer has finished.',
        tag: 'study-timer',
      })
  }, [finished, notify])
  const start = () => {
    save.reset()
    const at = Date.now()
    update({
      type,
      minutes,
      programme_id: programme!,
      exercise_id: exercise,
      startedAt: at,
      runningSince: at,
      elapsedMs: 0,
    })
  }
  return (
    <Page title="Study timer">
      <p className="my-4 font-mono text-6xl" role="timer">
        {String(Math.floor(left / 60)).padStart(2, '0')}:
        {String(left % 60).padStart(2, '0')}
      </p>
      {timer ? (
        <div className="space-x-4">
          <span>
            {names[timer.type as keyof typeof names]}
            {left === 0 && ' finished'}
          </span>
          {left > 0 && (
            <Button
              onClick={() =>
                update(
                  timer.runningSince
                    ? pause(timer, Date.now())
                    : resume(timer, Date.now()),
                )
              }
            >
              {timer.runningSince ? 'Pause' : 'Resume'}
            </Button>
          )}
          <Button
            onClick={() => save.mutate(timer)}
            disabled={save.isPending || elapsed(timer, now) < 60_000}
          >
            {left ? 'Finish and save' : 'Save session'}
          </Button>
          <button className="underline" onClick={() => update(null)}>
            Discard
          </button>
        </div>
      ) : (
        <div className="max-w-sm space-y-3">
          <label className="block">
            Mode
            <select
              className={input}
              value={type}
              onChange={(e) => {
                const t = e.target.value as keyof typeof presets
                setType(t)
                setMinutes(presets[t])
              }}
            >
              {Object.entries(names).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Minutes
            <input
              type="number"
              min={1}
              max={600}
              className={input}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
          </label>
          <label className="block">
            Programme
            <select
              className={input}
              value={programme}
              onChange={(e) => setPicked(Number(e.target.value))}
            >
              {programmes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
          {exercise && (
            <p className="text-sm text-muted">
              Linked to the exercise you came from.
            </p>
          )}
          <Button
            onClick={start}
            disabled={
              !programme ||
              !Number.isInteger(minutes) ||
              minutes < 1 ||
              minutes > 600
            }
          >
            Start
          </Button>
        </div>
      )}
      {save.error && (
        <p role="alert" className="mt-2 text-error">
          {save.error.message}
        </p>
      )}
      {history.data?.items && (
        <section className="mt-8">
          <h2 className="font-semibold">History</h2>
          <p className="text-sm text-muted">
            Total focus time: {history.data.focus_minutes} minutes
          </p>
          <ul className="text-sm">
            {history.data.items.map((s) => (
              <li key={s.id}>
                {new Date(s.started_at).toLocaleString()}:{' '}
                {names[s.session_type]}, {s.duration_minutes} min
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  )
}
