/** Felder, die jeder synchronisierte Datensatz hat. */
export interface SyncFields {
  id: string
  /** Zeitpunkt der letzten Änderung (ms seit 1970). Bei Konflikten gewinnt der neuere Wert. */
  updatedAt: number
  /** Soft Delete: gelöschte Datensätze bleiben als "Grabstein" erhalten, damit das Löschen synchronisiert wird. */
  deleted: boolean
  /** Nur lokal: 1 = Änderung wurde noch nicht hochgeladen. */
  dirty: 0 | 1
}

/**
 * weight     – Gewicht (kg) + Wiederholungen
 * bodyweight – Körpergewicht, Zusatzgewicht optional (leer = 0)
 * reps       – Wiederholungen, Gewicht optional (z. B. Bauchübungen)
 */
export type ExerciseType = 'weight' | 'bodyweight' | 'reps'

export interface Exercise extends SyncFields {
  name: string
  group: string
  type: ExerciseType
  /** Gewicht wird pro Seite/Hand eingetragen; fürs Volumen ×2. */
  perSide: boolean
  /** Geplante Anzahl Sätze (fehlt bei alten Datensätzen → Standard 3) */
  targetSets?: number
  order: number
}

export interface Workout extends SyncFields {
  name: string
  exerciseIds: string[]
  order: number
}

export interface SetEntry {
  id: string
  weight: number | null
  reps: number | null
}

export interface SessionExercise {
  exerciseId: string
  /** Name zum Zeitpunkt des Trainings – Fallback, falls die Übung gelöscht wurde. */
  name: string
  done: boolean
  sets: SetEntry[]
}

export interface Session extends SyncFields {
  workoutId: string | null
  workoutName: string
  startedAt: number
  endedAt: number | null
  status: 'active' | 'done'
  exercises: SessionExercise[]
}

export interface MetaEntry {
  key: string
  value: unknown
}

export type SyncTable = 'exercises' | 'workouts' | 'sessions'
export const SYNC_TABLES: SyncTable[] = ['exercises', 'workouts', 'sessions']
