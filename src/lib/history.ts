import type { Exercise, Session, SetEntry } from '../db/types'
import { fmtNum } from './format'
import { isValidSet } from './exercise'

export interface LastPerformance {
  session: Session
  sets: SetEntry[]
}

/** Die Sätze einer Übung aus dem letzten abgeschlossenen Training (ohne das aktuelle). */
export function lastPerformance(sessions: Session[], exerciseId: string, excludeId?: string): LastPerformance | null {
  let best: LastPerformance | null = null
  for (const s of sessions) {
    if (s.deleted || s.status !== 'done' || s.id === excludeId) continue
    if (best && s.startedAt <= best.session.startedAt) continue
    const sets = s.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter(isValidSet))
    if (sets.length) best = { session: s, sets }
  }
  return best
}

export interface Bests {
  /** Höchstes Gewicht (>0) und die meisten Wdh. bei diesem Gewicht */
  maxWeight: number | null
  repsAtMaxWeight: number
  /** Meiste Wdh. ohne Gewicht (Körpergewicht/Bauch) */
  maxRepsNoWeight: number | null
  /** Meiste Wdh. überhaupt */
  maxReps: number | null
}

export function computeBests(sets: SetEntry[]): Bests {
  const b: Bests = { maxWeight: null, repsAtMaxWeight: 0, maxRepsNoWeight: null, maxReps: null }
  for (const s of sets) {
    if (!isValidSet(s)) continue
    const w = s.weight ?? 0
    const r = s.reps!
    b.maxReps = Math.max(b.maxReps ?? 0, r)
    if (w > 0) {
      if (b.maxWeight === null || w > b.maxWeight) {
        b.maxWeight = w
        b.repsAtMaxWeight = r
      } else if (w === b.maxWeight) b.repsAtMaxWeight = Math.max(b.repsAtMaxWeight, r)
    } else {
      b.maxRepsNoWeight = Math.max(b.maxRepsNoWeight ?? 0, r)
    }
  }
  return b
}

/** Alle gültigen Sätze einer Übung aus abgeschlossenen Trainings. */
export function allSetsOf(sessions: Session[], exerciseId: string, excludeId?: string): SetEntry[] {
  return sessions
    .filter((s) => !s.deleted && s.status === 'done' && s.id !== excludeId)
    .flatMap((s) => s.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets))
    .filter(isValidSet)
}

/**
 * Prüft, ob ein neuer Satz ein persönlicher Rekord ist.
 * Gibt einen Text zurück oder null. Ohne Vorgeschichte gibt es keinen Rekord.
 */
export function checkRecord(ex: Exercise | undefined, set: SetEntry, previous: SetEntry[]): string | null {
  if (!isValidSet(set)) return null
  const b = computeBests(previous)
  const w = set.weight ?? 0
  const r = set.reps!
  const unit = ex?.type === 'bodyweight' ? 'kg Zusatzgewicht' : ex?.perSide ? 'kg pro Seite' : 'kg'
  if (w > 0) {
    if (b.maxWeight === null) return null
    if (w > b.maxWeight) return `${fmtNum(w)} ${unit}`
    if (w === b.maxWeight && r > b.repsAtMaxWeight) return `${fmtNum(w)} ${unit} × ${r}`
    return null
  }
  if (ex?.type === 'weight') return null
  if (b.maxRepsNoWeight === null) return null
  return r > b.maxRepsNoWeight ? `${r} Wiederholungen` : null
}
