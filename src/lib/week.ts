import type { Session } from '../db/types'
import { addDays, isoWeek, startOfWeek } from './date'
import { fmtDate } from './format'

/** IDs der Workouts, die in der Woche von ts erledigt wurden. */
export function workoutsDoneInWeek(sessions: Session[], ts: number): Set<string> {
  const start = startOfWeek(ts)
  const end = addDays(start, 7)
  const done = new Set<string>()
  for (const s of sessions) {
    if (s.status === 'done' && !s.deleted && s.workoutId && s.startedAt >= start && s.startedAt < end) done.add(s.workoutId)
  }
  return done
}

export function weekLabel(ts: number): string {
  const start = startOfWeek(ts)
  const end = addDays(start, 6)
  return `KW ${isoWeek(ts)}, ${fmtDate(start, { day: 'numeric', month: 'short' })} bis ${fmtDate(end, { day: 'numeric', month: 'short' })}`
}
