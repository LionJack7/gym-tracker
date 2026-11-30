import { db } from './db'
import { emitLocalChange } from './events'
import type { Exercise, ExerciseType, Session, SessionExercise, SetEntry, Workout } from './types'
import { uuid } from '../lib/id'

const stamp = () => ({ updatedAt: Date.now(), dirty: 1 as const })

// ---------- Übungen ----------

export interface ExerciseInput {
  name: string
  group: string
  type: ExerciseType
  perSide: boolean
  targetSets: number
}

export async function createExercise(input: ExerciseInput): Promise<string> {
  const all = await db.exercises.toArray()
  const id = uuid()
  await db.exercises.add({
    id,
    ...input,
    order: all.reduce((m, e) => Math.max(m, e.order), -1) + 1,
    deleted: false,
    ...stamp(),
  })
  emitLocalChange()
  return id
}

export async function updateExercise(id: string, changes: Partial<ExerciseInput>): Promise<void> {
  await db.exercises.update(id, { ...changes, ...stamp() })
  emitLocalChange()
}

export async function deleteExercise(id: string): Promise<void> {
  await db.exercises.update(id, { deleted: true, ...stamp() })
  emitLocalChange()
}

/** Tauscht die Position mit dem Nachbarn innerhalb derselben Muskelgruppe. */
export async function moveExercise(id: string, dir: -1 | 1): Promise<void> {
  await db.transaction('rw', db.exercises, async () => {
    const ex = await db.exercises.get(id)
    if (!ex) return
    const group = (await db.exercises.toArray())
      .filter((e) => !e.deleted && e.group === ex.group)
      .sort((a, b) => a.order - b.order)
    const i = group.findIndex((e) => e.id === id)
    const other = group[i + dir]
    if (!other) return
    const s = stamp()
    await db.exercises.update(ex.id, { order: other.order, ...s })
    await db.exercises.update(other.id, { order: ex.order, ...s })
  })
  emitLocalChange()
}

/** Verschiebt eine ganze Muskelgruppe nach oben/unten. */
export async function moveGroup(group: string, dir: -1 | 1): Promise<void> {
  await db.transaction('rw', db.exercises, async () => {
    const list = (await db.exercises.toArray()).filter((e) => !e.deleted).sort((a, b) => a.order - b.order)
    const groups: string[] = []
    for (const e of list) if (!groups.includes(e.group)) groups.push(e.group)
    const i = groups.indexOf(group)
    const j = i + dir
    if (i < 0 || j < 0 || j >= groups.length) return
    ;[groups[i], groups[j]] = [groups[j], groups[i]]
    const s = stamp()
    let order = 0
    for (const g of groups) {
      for (const e of list.filter((x) => x.group === g)) {
        if (e.order !== order) await db.exercises.update(e.id, { order, ...s })
        order++
      }
    }
  })
  emitLocalChange()
}

export async function renameGroup(from: string, to: string): Promise<void> {
  const s = stamp()
  await db.exercises.filter((e) => e.group === from && !e.deleted).modify({ group: to, ...s })
  emitLocalChange()
}

// ---------- Workouts ----------

export async function createWorkout(name: string): Promise<string> {
  const all = await db.workouts.toArray()
  const id = uuid()
  await db.workouts.add({
    id,
    name,
    exerciseIds: [],
    order: all.reduce((m, w) => Math.max(m, w.order), -1) + 1,
    deleted: false,
    ...stamp(),
  })
  emitLocalChange()
  return id
}

export async function updateWorkout(id: string, changes: Partial<Pick<Workout, 'name' | 'exerciseIds'>>): Promise<void> {
  await db.workouts.update(id, { ...changes, ...stamp() })
  emitLocalChange()
}

export async function deleteWorkout(id: string): Promise<void> {
  await db.workouts.update(id, { deleted: true, ...stamp() })
  emitLocalChange()
}

export async function moveWorkout(id: string, dir: -1 | 1): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const list = (await db.workouts.toArray()).filter((w) => !w.deleted).sort((a, b) => a.order - b.order)
    const i = list.findIndex((w) => w.id === id)
    const other = list[i + dir]
    if (i < 0 || !other) return
    const s = stamp()
    await db.workouts.update(list[i].id, { order: other.order, ...s })
    await db.workouts.update(other.id, { order: list[i].order, ...s })
  })
  emitLocalChange()
}

// ---------- Trainings ----------

export async function getActiveSession(): Promise<Session | undefined> {
  return db.sessions.where('status').equals('active').filter((s) => !s.deleted).first()
}

export async function startSession(workout: Workout): Promise<string> {
  const existing = await getActiveSession()
  if (existing) return existing.id
  const exercises = await db.exercises.bulkGet(workout.exerciseIds)
  const id = uuid()
  await db.sessions.add({
    id,
    workoutId: workout.id,
    workoutName: workout.name,
    startedAt: Date.now(),
    endedAt: null,
    status: 'active',
    exercises: exercises
      .filter((e): e is Exercise => !!e && !e.deleted)
      .map((e) => ({ exerciseId: e.id, name: e.name, done: false, sets: [] })),
    deleted: false,
    ...stamp(),
  })
  return id
}

/** Ändert ein Training über eine Funktion; wird sofort lokal gespeichert. */
export async function mutateSession(id: string, fn: (exercises: SessionExercise[]) => SessionExercise[]): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(id)
    if (!s) return
    await db.sessions.update(id, { exercises: fn(structuredClone(s.exercises)), ...stamp() })
  })
  if ((await db.sessions.get(id))?.status === 'done') emitLocalChange()
}

export function newSet(weight: number | null, reps: number | null): SetEntry {
  return { id: uuid(), weight, reps }
}

export async function finishSession(id: string): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(id)
    if (!s) return
    await db.sessions.update(id, {
      status: 'done',
      endedAt: Date.now(),
      // Übungen ohne Sätze werden nicht gespeichert
      exercises: s.exercises.filter((e) => e.sets.length > 0),
      ...stamp(),
    })
  })
  emitLocalChange()
}

/** Laufendes Training verwerfen (wurde nie synchronisiert, daher hart löschen). */
export async function discardSession(id: string): Promise<void> {
  await db.sessions.delete(id)
}

export async function updateSessionTimes(id: string, startedAt: number, endedAt: number): Promise<void> {
  await db.sessions.update(id, { startedAt, endedAt, ...stamp() })
  emitLocalChange()
}

export async function deleteSession(id: string): Promise<void> {
  await db.sessions.update(id, { deleted: true, ...stamp() })
  emitLocalChange()
}
