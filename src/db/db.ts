import Dexie, { type EntityTable } from 'dexie'
import type { Exercise, MetaEntry, Session, Workout } from './types'

export class GymDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  sessions!: EntityTable<Session, 'id'>
  meta!: EntityTable<MetaEntry, 'key'>

  constructor() {
    super('gym-tracker')
    this.version(1).stores({
      exercises: 'id, dirty',
      workouts: 'id, dirty',
      sessions: 'id, dirty, status, startedAt',
      meta: 'key',
    })
  }
}

export const db = new GymDB()

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const row = await db.meta.get(key)
  return row?.value as T | undefined
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value })
}
