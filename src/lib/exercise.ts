import type { Exercise, ExerciseType, SetEntry } from '../db/types'
import { fmtNum } from './format'

export const TYPE_LABELS: Record<ExerciseType, { title: string; hint: string }> = {
  weight: { title: 'Gewicht + Wiederholungen', hint: 'Normale Übung mit Gewicht' },
  bodyweight: { title: 'Körpergewicht', hint: 'Wiederholungen, Zusatzgewicht optional' },
  reps: { title: 'Wiederholungen', hint: 'Gewicht optional, z. B. Bauchübungen' },
}

type ExLike = Pick<Exercise, 'type' | 'perSide'> | undefined

export const DEFAULT_SETS = 3

/** Geplante Anzahl Sätze einer Übung */
export function targetSets(ex: Pick<Exercise, 'targetSets'> | undefined): number {
  return ex?.targetSets ?? DEFAULT_SETS
}

/** Einheit für das Gewichtsfeld */
export function weightUnit(ex: ExLike): string {
  if (ex?.type === 'bodyweight') return 'kg Zusatz'
  if (ex?.perSide) return 'kg pro Seite'
  return 'kg'
}

export function weightOptional(ex: ExLike): boolean {
  return ex?.type === 'bodyweight' || ex?.type === 'reps'
}

/** Kurzform eines Satzes, z. B. "40 × 10", "KG × 8", "+10 × 6" */
export function fmtSet(ex: ExLike, s: SetEntry): string {
  const reps = fmtNum(s.reps)
  const w = s.weight ?? 0
  if (ex?.type === 'bodyweight') return w > 0 ? `+${fmtNum(w)} kg × ${reps}` : `${reps} Wdh`
  if (ex?.type === 'reps' && w <= 0) return `${reps} Wdh`
  return `${fmtNum(s.weight)} kg × ${reps}`
}

/** Effektives Gewicht fürs Volumen (pro Seite ×2) */
export function effectiveWeight(ex: ExLike, w: number | null): number {
  const v = w ?? 0
  return ex?.perSide && ex.type !== 'bodyweight' ? v * 2 : v
}

export function setVolume(ex: ExLike, s: SetEntry): number {
  return effectiveWeight(ex, s.weight) * (s.reps ?? 0)
}

/** Ein Satz zählt, wenn Wiederholungen eingetragen sind. */
export function isValidSet(s: SetEntry): boolean {
  return (s.reps ?? 0) > 0
}
