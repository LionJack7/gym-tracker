import type { SyncTable } from '../db/types'
import { API_URL } from '../lib/config'

export interface RemoteChange {
  table: SyncTable
  id: string
  updatedAt: number
  deleted: boolean
  data: Record<string, unknown>
}

export class SyncUnavailable extends Error {}

async function request<T>(path: string, key: string | null, init: RequestInit = {}): Promise<T> {
  if (!navigator.onLine) throw new SyncUnavailable('Offline')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 20_000)
  let res: Response
  try {
    res = await fetch(`${API_URL}/api/${path}`, {
      ...init,
      cache: 'no-store',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', ...(key ? { 'x-sync-key': key } : {}), ...init.headers },
    })
  } catch {
    throw new SyncUnavailable('Server nicht erreichbar')
  } finally {
    clearTimeout(timer)
  }
  const type = res.headers.get('content-type') ?? ''
  // Ohne Functions (z. B. lokale Vorschau) kommt HTML zurück
  if (!type.includes('application/json')) throw new SyncUnavailable('Server nicht erreichbar')
  const body = (await res.json()) as T & { error?: string }
  if (res.status === 503) throw new SyncUnavailable(body.error ?? 'Datenbank nicht eingerichtet')
  if (!res.ok) throw new Error(body.error ?? `Fehler ${res.status}`)
  return body
}

export function push(key: string, changes: RemoteChange[]) {
  return request<{ ok: boolean; applied: number }>('push', key, { method: 'POST', body: JSON.stringify({ changes }) })
}

export function pull(key: string, since: number) {
  return request<{ cursor: number; changes: RemoteChange[] }>(`pull?since=${since}`, key)
}
