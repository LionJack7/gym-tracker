import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import type { Exercise, Session, Workout } from './types'

export function useExercises(): Exercise[] | undefined {
  return useLiveQuery(async () =>
    (await db.exercises.toArray()).filter((e) => !e.deleted).sort((a, b) => a.order - b.order),
  )
}

/** Alle Übungen inkl. gelöschter, als Map – für Namen in alten Trainings. */
export function useExerciseMap(): Map<string, Exercise> | undefined {
  return useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])))
}

export function useWorkouts(): Workout[] | undefined {
  return useLiveQuery(async () =>
    (await db.workouts.toArray()).filter((w) => !w.deleted).sort((a, b) => a.order - b.order),
  )
}

/** null = kein laufendes Training, undefined = lädt noch. */
export function useActiveSession(): Session | null | undefined {
  return useLiveQuery(async () => {
    const s = await db.sessions.where('status').equals('active').filter((x) => !x.deleted).first()
    return s ?? null
  })
}

/** Abgeschlossene Trainings, neueste zuerst. */
export function useDoneSessions(): Session[] | undefined {
  return useLiveQuery(async () =>
    (await db.sessions.where('status').equals('done').toArray())
      .filter((s) => !s.deleted)
      .sort((a, b) => b.startedAt - a.startedAt),
  )
}

export function useSession(id: string | undefined): Session | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.sessions.get(id)) ?? null) : null), [id])
}

/** Muskelgruppen in Anzeigereihenfolge. */
export function groupExercises(list: Exercise[]): [string, Exercise[]][] {
  const map = new Map<string, Exercise[]>()
  for (const e of list) {
    if (!map.has(e.group)) map.set(e.group, [])
    map.get(e.group)!.push(e)
  }
  return [...map.entries()]
}
