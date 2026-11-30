import { useSyncExternalStore } from 'react'
import { db, getMeta, setMeta } from '../db/db'
import { onLocalChange } from '../db/events'
import { insertDefaults } from '../db/seed'
import { SYNC_TABLES, type SyncTable } from '../db/types'
import { SyncUnavailable, pull, push, type RemoteChange } from './api'
import { KEY_PATTERN, getSyncKey, setCachedKey } from './key'

// ---------- Status ----------

export interface SyncState {
  status: 'idle' | 'syncing' | 'ok' | 'unavailable' | 'error'
  message?: string
  lastSyncAt: number | null
}

let state: SyncState = { status: 'idle', lastSyncAt: null }
const listeners = new Set<() => void>()

function setState(patch: Partial<SyncState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export function useSyncState(): SyncState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

// ---------- Sync ----------

const CHUNK = 40

function tableOf(name: SyncTable) {
  return db[name] as unknown as import('dexie').Table<{ id: string; updatedAt: number; dirty: 0 | 1; status?: string }, string>
}

/** Lokale Änderungen hochladen. */
async function pushAll(key: string): Promise<void> {
  for (const name of SYNC_TABLES) {
    const table = tableOf(name)
    // Laufende Trainings bleiben lokal, bis sie beendet sind
    const dirty = (await table.where('dirty').equals(1).toArray()).filter((r) => r.status !== 'active')
    for (let i = 0; i < dirty.length; i += CHUNK) {
      const chunk = dirty.slice(i, i + CHUNK)
      const changes: RemoteChange[] = chunk.map(({ dirty: _d, ...data }) => ({
        table: name,
        id: data.id,
        updatedAt: data.updatedAt,
        deleted: Boolean((data as { deleted?: boolean }).deleted),
        data,
      }))
      await push(key, changes)
      // Nur als sauber markieren, wenn sich der Datensatz seitdem nicht geändert hat
      await db.transaction('rw', table, async () => {
        for (const r of chunk) {
          const cur = await table.get(r.id)
          if (cur && cur.updatedAt === r.updatedAt) await table.update(r.id, { dirty: 0 })
        }
      })
    }
  }
}

/** Server-Änderungen übernehmen. Bei Konflikten gewinnt das neuere updatedAt. */
async function applyRemote(changes: RemoteChange[]): Promise<void> {
  for (const name of SYNC_TABLES) {
    const list = changes.filter((c) => c.table === name)
    if (!list.length) continue
    const table = tableOf(name)
    await db.transaction('rw', table, async () => {
      for (const c of list) {
        const local = await table.get(c.id)
        if (!local || c.updatedAt > local.updatedAt || (c.updatedAt === local.updatedAt && local.dirty === 0)) {
          await table.put({ ...(c.data as object), id: c.id, updatedAt: c.updatedAt, deleted: c.deleted, dirty: 0 } as never)
        }
      }
    })
  }
}

let running: Promise<void> | null = null
let again = false

export async function syncNow(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    setState({ status: 'syncing' })
    try {
      do {
        again = false
        const key = await getSyncKey()
        await pushAll(key)
        const since = (await getMeta<number>('syncCursor')) ?? 0
        const res = await pull(key, since)
        await applyRemote(res.changes)
        await setMeta('syncCursor', res.cursor)
      } while (again)
      const now = Date.now()
      await setMeta('lastSyncAt', now)
      setState({ status: 'ok', lastSyncAt: now, message: undefined })
    } catch (e) {
      if (e instanceof SyncUnavailable) setState({ status: 'unavailable', message: e.message })
      else setState({ status: 'error', message: e instanceof Error ? e.message : String(e) })
    } finally {
      running = null
    }
  })()
  return running
}

let debounce: ReturnType<typeof setTimeout> | undefined

/** Sync anstoßen; nach lokalen Änderungen leicht verzögert, damit mehrere Änderungen gebündelt werden. */
export function requestSync(reason: 'start' | 'online' | 'training-finished' | 'change' | 'visible'): void {
  clearTimeout(debounce)
  if (reason === 'change') debounce = setTimeout(() => void syncNow(), 3000)
  else void syncNow()
}

let lastVisibleSync = 0

export async function initSync(): Promise<void> {
  setState({ lastSyncAt: (await getMeta<number>('lastSyncAt')) ?? null })
  onLocalChange(() => requestSync('change'))
  window.addEventListener('online', () => requestSync('online'))
  document.addEventListener('visibilitychange', () => {
    // App wieder geöffnet (aus dem Hintergrund): höchstens einmal pro Minute
    if (document.visibilityState === 'visible' && Date.now() - lastVisibleSync > 60_000) {
      lastVisibleSync = Date.now()
      requestSync('visible')
    }
  })
  lastVisibleSync = Date.now()
  requestSync('start')
}

/**
 * Schlüssel eines anderen Geräts übernehmen: Daten zu diesem Schlüssel vom Server laden
 * und die lokalen Daten damit ersetzen. Wirft einen Fehler, wenn der Server nicht erreichbar ist.
 */
export async function importKey(newKey: string): Promise<{ count: number }> {
  if (!KEY_PATTERN.test(newKey)) throw new Error('Der Schlüssel ist ungültig. Er besteht aus mindestens 32 Zeichen (A–Z, a–z, 0–9, - und _).')
  if (await db.sessions.where('status').equals('active').count()) throw new Error('Beende zuerst das laufende Training.')
  if (running) await running
  const res = await pull(newKey, 0)
  await db.transaction('rw', [db.exercises, db.workouts, db.sessions, db.meta], async () => {
    await db.exercises.clear()
    await db.workouts.clear()
    await db.sessions.clear()
    await setMeta('syncKey', newKey)
    await setMeta('syncCursor', res.cursor)
    await setMeta('seeded', true)
    await applyRemote(res.changes)
    // Leerer Schlüssel: mit den Standard-Übungen beginnen
    if ((await db.exercises.count()) === 0 && (await db.workouts.count()) === 0) await insertDefaults()
  })
  setCachedKey(newKey)
  await syncNow()
  return { count: res.changes.length }
}
