import { expect, test } from 'vitest'
import { elapsed, endTime, pause, resume, type Timer } from '../src/lib/timer'

const timer: Timer = {
  type: 'FOCUS',
  minutes: 25,
  programme_id: 1,
  exercise_id: null,
  startedAt: 0,
  runningSince: 0,
  elapsedMs: 0,
}

test('paused time is not counted', () => {
  const resumed = resume(pause(timer, 60_000), 600_000)
  expect(elapsed(resumed, 660_000)).toBe(120_000)
})

test('time is capped when the page was closed past the end', () => {
  expect(elapsed(timer, 9_000_000)).toBe(1_500_000)
  expect(endTime(timer, 9_000_000)).toBe(1_500_000)
})
