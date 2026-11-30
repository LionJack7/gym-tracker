import { db, getMeta, setMeta } from '../db/db'
import { emitLocalChange } from '../db/events'
import type { Exercise, Session, Workout } from '../db/types'

interface BackupFile {
  app: 'gym-tracker'
  version: 1
  createdAt: number
  exercises: Exercise[]
  workouts: Workout[]
  sessions: Session[]
}

/** Erstellt eine Backup-Datei mit allen Daten und lädt sie herunter. */
export async function downloadBackup(): Promise<void> {
  const data: BackupFile = {
    app: 'gym-tracker',
    version: 1,
    createdAt: Date.now(),
    exercises: await db.exercises.toArray(),
    workouts: await db.workouts.toArray(),
    sessions: (await db.sessions.toArray()).filter((s) => s.status === 'done'),
  }
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const d = new Date()
  const name = `gym-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`
  const file = new File([blob], name, { type: 'application/json' })

  // Auf dem Handy: Teilen-Menü (z. B. in Google Drive speichern); sonst normaler Download
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      await setMeta('lastBackupAt', Date.now())
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  await setMeta('lastBackupAt', Date.now())
}

/** Liest eine Backup-Datei und gibt den Inhalt zurück (wirft bei ungültiger Datei). */
export async function readBackup(file: File): Promise<BackupFile> {
  let data: BackupFile
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error('Die Datei ist keine gültige Backup-Datei.')
  }
  if (data?.app !== 'gym-tracker' || !Array.isArray(data.exercises) || !Array.isArray(data.workouts) || !Array.isArray(data.sessions)) {
    throw new Error('Die Datei ist keine Backup-Datei dieser App.')
  }
  return data
}

/** Ersetzt alle Daten (außer einem laufenden Training) durch das Backup. */
export async function restoreBackup(data: BackupFile): Promise<void> {
  const mark = <T extends { dirty: 0 | 1 }>(list: T[]) => list.map((r) => ({ ...r, dirty: 1 as const }))
  await db.transaction('rw', [db.exercises, db.workouts, db.sessions, db.meta], async () => {
    await db.exercises.clear()
    await db.workouts.clear()
    await db.sessions.where('status').equals('done').delete()
    await db.exercises.bulkPut(mark(data.exercises))
    await db.workouts.bulkPut(mark(data.workouts))
    await db.sessions.bulkPut(mark(data.sessions.filter((s) => s.status === 'done')))
    await setMeta('seeded', true)
  })
  emitLocalChange()
}

export function getLastBackupAt(): Promise<number | undefined> {
  return getMeta<number>('lastBackupAt')
}

/** Bittet den Browser, die Daten nie automatisch zu löschen. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

export async function isPersistent(): Promise<boolean> {
  try {
    return (await navigator.storage?.persisted?.()) ?? false
  } catch {
    return false
  }
}
