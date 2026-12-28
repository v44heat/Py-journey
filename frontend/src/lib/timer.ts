export type Timer = {
  type: string
  minutes: number
  programme_id: number
  exercise_id: number | null
  startedAt: number
  runningSince: number | null
  elapsedMs: number // banked before the current run
}

export const elapsed = (t: Timer, now: number) =>
  Math.min(
    t.minutes * 60_000,
    t.elapsedMs + (t.runningSince !== null ? now - t.runningSince : 0),
  )
export const pause = (t: Timer, now: number): Timer => ({
  ...t,
  elapsedMs: elapsed(t, now),
  runningSince: null,
})
export const resume = (t: Timer, now: number): Timer => ({
  ...t,
  runningSince: now,
})
export const endTime = (t: Timer, now: number) =>
  t.runningSince !== null
    ? Math.min(now, t.runningSince + t.minutes * 60_000 - t.elapsedMs)
    : now
