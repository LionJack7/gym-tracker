import { db, getMeta, setMeta } from './db'
import type { Exercise, ExerciseType, Workout } from './types'
import { uuid } from '../lib/id'

interface SeedExercise {
  name: string
  type?: ExerciseType
  perSide?: boolean
}

const SEED_EXERCISES: Record<string, SeedExercise[]> = {
  Rücken: [{ name: 'Klimmzüge', type: 'bodyweight' }, { name: 'Breites Rudern', perSide: true }, { name: 'Enges Rudern' }],
  Brust: [{ name: 'Dips', type: 'bodyweight' }, { name: 'Butterfly' }, { name: 'Schrägbankdrücken', perSide: true }],
  Bizeps: [{ name: 'Curls im Sitzen', perSide: true }, { name: 'Preacher Curls' }],
  Schulter: [{ name: 'Reverse Butterfly' }, { name: 'Schulterdrücken' }, { name: 'Seitheben', perSide: true }],
  Trizeps: [{ name: 'Pushdowns' }, { name: 'Überkopf-Trizepsdrücken' }],
  Beine: [{ name: 'Beinpresse' }, { name: 'Beinstrecker' }, { name: 'Beinbeuger' }, { name: 'Wadenheben' }],
  Bauch: [{ name: 'Crunches', type: 'reps' }, { name: 'Russian Twists', type: 'reps' }],
  Unterarm: [{ name: 'Unterarm-Curls' }, { name: 'Reverse Curls' }],
}

const SEED_WORKOUTS: [string, string[]][] = [
  ['Push', ['Dips', 'Butterfly', 'Schrägbankdrücken', 'Pushdowns', 'Überkopf-Trizepsdrücken', 'Schulterdrücken', 'Seitheben']],
  ['Pull', ['Reverse Butterfly', 'Klimmzüge', 'Breites Rudern', 'Enges Rudern', 'Curls im Sitzen', 'Preacher Curls', 'Unterarm-Curls', 'Reverse Curls']],
  ['Brust & Rücken', ['Dips', 'Butterfly', 'Schrägbankdrücken', 'Klimmzüge', 'Breites Rudern', 'Enges Rudern', 'Reverse Butterfly']],
  ['Arme', ['Curls im Sitzen', 'Preacher Curls', 'Pushdowns', 'Überkopf-Trizepsdrücken', 'Unterarm-Curls', 'Reverse Curls', 'Schulterdrücken', 'Seitheben']],
  ['Bauch & Beine', ['Beinpresse', 'Beinstrecker', 'Beinbeuger', 'Wadenheben', 'Crunches', 'Russian Twists']],
]

/** Legt Standard-Übungen und -Workouts an. Muss innerhalb einer Transaktion auf exercises/workouts laufen. */
export async function insertDefaults(): Promise<void> {
  const now = Date.now()
  const byName = new Map<string, string>()
  const exercises: Exercise[] = []
  let order = 0
  for (const [group, list] of Object.entries(SEED_EXERCISES)) {
    for (const ex of list) {
      const id = uuid()
      byName.set(ex.name, id)
      exercises.push({
        id,
        name: ex.name,
        group,
        type: ex.type ?? 'weight',
        perSide: ex.perSide ?? false,
        targetSets: 3,
        order: order++,
        updatedAt: now,
        deleted: false,
        dirty: 1,
      })
    }
  }
  const workouts: Workout[] = SEED_WORKOUTS.map(([name, names], i) => ({
    id: uuid(),
    name,
    exerciseIds: names.map((n) => byName.get(n)!),
    order: i,
    updatedAt: now,
    deleted: false,
    dirty: 1,
  }))
  await db.exercises.bulkPut(exercises)
  await db.workouts.bulkPut(workouts)
}

/** Beim allerersten Start: Standarddaten anlegen (nur einmal pro Gerät). */
export async function ensureSeeded(): Promise<void> {
  await db.transaction('rw', db.exercises, db.workouts, db.meta, async () => {
    if (await getMeta<boolean>('seeded')) return
    if ((await db.exercises.count()) === 0) await insertDefaults()
    await setMeta('seeded', true)
  })
}
