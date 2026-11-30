import type { Exercise, Session, Workout } from '../db/types'
import { addDays, addWeeks, dayKey, isoWeek, startOfDay, startOfMonth, startOfWeek } from './date'
import { isValidSet, setVolume } from './exercise'

export function weeklyCounts(sessions: Session[], now: number, weeks = 12) {
  const current = startOfWeek(now)
  const out: { start: number; label: string; count: number }[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addWeeks(current, -i)
    const end = addWeeks(start, 1)
    out.push({ start, label: `KW ${isoWeek(start)}`, count: sessions.filter((s) => s.startedAt >= start && s.startedAt < end).length })
  }
  return out
}

export function countThisMonth(sessions: Session[], now: number): number {
  const start = startOfMonth(now)
  return sessions.filter((s) => s.startedAt >= start).length
}

/** Wochen in Folge, in denen alle Workouts erledigt wurden. Die laufende Woche zählt nur, wenn sie schon voll ist. */
export function weekStreak(sessions: Session[], workouts: Workout[], now: number): number {
  const total = workouts.length
  if (!total) return 0
  const ids = new Set(workouts.map((w) => w.id))
  const byWeek = new Map<number, Set<string>>()
  for (const s of sessions) {
    if (!s.workoutId || !ids.has(s.workoutId)) continue
    const wk = startOfWeek(s.startedAt)
    if (!byWeek.has(wk)) byWeek.set(wk, new Set())
    byWeek.get(wk)!.add(s.workoutId)
  }
  const full = (wk: number) => (byWeek.get(wk)?.size ?? 0) >= total
  let wk = startOfWeek(now)
  let streak = 0
  if (full(wk)) streak++
  wk = addWeeks(wk, -1)
  while (full(wk)) {
    streak++
    wk = addWeeks(wk, -1)
  }
  return streak
}

export function avgDuration(sessions: Session[]): number | null {
  const d = sessions.filter((s) => s.endedAt).map((s) => s.endedAt! - s.startedAt)
  return d.length ? d.reduce((a, b) => a + b, 0) / d.length : null
}

export interface HeatDay {
  ts: number
  key: string
  sessions: Session[]
  future: boolean
}

/** Raster der letzten `weeks` Wochen, Spalten = Wochen (Mo–So). */
export function heatmap(sessions: Session[], now: number, weeks: number): HeatDay[][] {
  const byDay = new Map<string, Session[]>()
  for (const s of sessions) {
    const k = dayKey(s.startedAt)
    if (!byDay.has(k)) byDay.set(k, [])
    byDay.get(k)!.push(s)
  }
  const today = startOfDay(now)
  const first = addWeeks(startOfWeek(now), -(weeks - 1))
  const cols: HeatDay[][] = []
  for (let w = 0; w < weeks; w++) {
    const col: HeatDay[] = []
    for (let d = 0; d < 7; d++) {
      const ts = addDays(addWeeks(first, w), d)
      const key = dayKey(ts)
      col.push({ ts, key, sessions: byDay.get(key) ?? [], future: ts > today })
    }
    cols.push(col)
  }
  return cols
}

export type Metric = 'weight' | 'volume' | 'reps' | 'extra'

export const METRIC_LABELS: Record<Metric, string> = {
  weight: 'Bestes Gewicht',
  volume: 'Volumen',
  reps: 'Max. Wdh',
  extra: 'Zusatzgewicht',
}

export function metricsFor(ex: Exercise): Metric[] {
  if (ex.type === 'bodyweight') return ['reps', 'extra', 'volume']
  if (ex.type === 'reps') return ['reps', 'weight', 'volume']
  return ['weight', 'volume', 'reps']
}

export interface ProgressPoint {
  ts: number
  weight: number | null
  volume: number | null
  reps: number | null
  extra: number | null
}

/** Ein Punkt pro Training. Bei Körpergewicht zählen für "Max. Wdh" nur Sätze ohne Zusatzgewicht. */
export function exerciseProgress(sessions: Session[], ex: Exercise): ProgressPoint[] {
  const pts: ProgressPoint[] = []
  for (const s of [...sessions].sort((a, b) => a.startedAt - b.startedAt)) {
    const sets = s.exercises.filter((e) => e.exerciseId === ex.id).flatMap((e) => e.sets).filter(isValidSet)
    if (!sets.length) continue
    const weighted = sets.filter((x) => (x.weight ?? 0) > 0)
    const unweighted = sets.filter((x) => (x.weight ?? 0) <= 0)
    const maxOf = (arr: number[]) => (arr.length ? Math.max(...arr) : null)
    const volume = sets.reduce((v, x) => v + setVolume(ex, x), 0)
    pts.push({
      ts: s.startedAt,
      weight: maxOf(weighted.map((x) => x.weight!)),
      extra: ex.type === 'bodyweight' ? maxOf(weighted.map((x) => x.weight!)) : null,
      reps: ex.type === 'bodyweight' || ex.type === 'reps' ? maxOf(unweighted.map((x) => x.reps!)) : maxOf(sets.map((x) => x.reps!)),
      volume: volume > 0 ? Math.round(volume) : null,
    })
  }
  return pts
}

export interface RecordRow {
  exercise: Exercise
  /** Höchstes Gewicht mit Wdh und Datum */
  weight: { value: number; reps: number; ts: number } | null
  /** Meiste Wdh ohne Gewicht (bzw. überhaupt bei normalen Übungen) */
  reps: { value: number; ts: number } | null
  /** Bestes Volumen in einem Training */
  volume: { value: number; ts: number } | null
}

export function personalRecords(sessions: Session[], exercises: Exercise[]): RecordRow[] {
  const rows: RecordRow[] = []
  for (const ex of exercises) {
    const row: RecordRow = { exercise: ex, weight: null, reps: null, volume: null }
    for (const s of sessions) {
      const sets = s.exercises.filter((e) => e.exerciseId === ex.id).flatMap((e) => e.sets).filter(isValidSet)
      if (!sets.length) continue
      let vol = 0
      for (const x of sets) {
        const w = x.weight ?? 0
        const r = x.reps!
        vol += setVolume(ex, x)
        if (w > 0 && (!row.weight || w > row.weight.value || (w === row.weight.value && r > row.weight.reps))) row.weight = { value: w, reps: r, ts: s.startedAt }
        const countsForReps = ex.type === 'weight' || w <= 0
        if (countsForReps && (!row.reps || r > row.reps.value)) row.reps = { value: r, ts: s.startedAt }
      }
      if (vol > 0 && (!row.volume || vol > row.volume.value)) row.volume = { value: Math.round(vol), ts: s.startedAt }
    }
    if (row.weight || row.reps) rows.push(row)
  }
  return rows
}

export function workoutCounts(sessions: Session[], workouts: Workout[]): { id: string; name: string; count: number }[] {
  const map = new Map<string, { id: string; name: string; count: number }>()
  for (const w of workouts) map.set(w.id, { id: w.id, name: w.name, count: 0 })
  for (const s of sessions) {
    const key = s.workoutId ?? `name:${s.workoutName}`
    if (!map.has(key)) map.set(key, { id: key, name: s.workoutName, count: 0 })
    map.get(key)!.count++
  }
  return [...map.values()].filter((x) => x.count > 0 || workouts.some((w) => w.id === x.id))
}
