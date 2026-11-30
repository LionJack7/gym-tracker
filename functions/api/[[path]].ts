/**
 * Sync-API für den Gym Tracker (Cloudflare Pages Function).
 *
 *   GET  /api/health          – prüft, ob die D1-Datenbank (Binding "DB") verfügbar ist
 *   POST /api/push            – lädt geänderte Datensätze hoch
 *   GET  /api/pull?since=N    – liefert alle Änderungen seit Cursor N
 *
 * Die API erlaubt Aufrufe von anderen Adressen (CORS), damit auch die Version auf GitHub Pages
 * synchronisieren kann. Geschützt sind die Daten allein durch den Sync-Schlüssel (keine Cookies).
 *
 * Jede Anfrage (außer health) braucht den Sync-Schlüssel im Header "X-Sync-Key".
 * Gespeichert wird nur dessen SHA-256-Hash; Daten werden ausschließlich zu diesem Hash
 * gelesen und geschrieben. Die Tabellen werden beim ersten Aufruf automatisch angelegt.
 */

interface Env {
  DB?: D1Database
}

const TABLES = new Set(['exercises', 'workouts', 'sessions'])
const MAX_CHANGES = 40
const MAX_RECORD_BYTES = 256 * 1024
const KEY_PATTERN = /^[A-Za-z0-9_-]{32,128}$/

interface Change {
  table: string
  id: string
  updatedAt: number
  deleted: boolean
  data: unknown
}

let schemaReady = false

async function ensureSchema(db: D1Database): Promise<void> {
  if (schemaReady) return
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS records (
        user_hash  TEXT    NOT NULL,
        tbl        TEXT    NOT NULL,
        id         TEXT    NOT NULL,
        updated_at INTEGER NOT NULL,
        deleted    INTEGER NOT NULL DEFAULT 0,
        data       TEXT    NOT NULL,
        seq        INTEGER NOT NULL,
        PRIMARY KEY (user_hash, tbl, id)
      )`,
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS records_user_seq ON records (user_hash, seq)'),
    db.prepare('CREATE TABLE IF NOT EXISTS counters (user_hash TEXT PRIMARY KEY, seq INTEGER NOT NULL)'),
  ])
  schemaReady = true
}

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, x-sync-key',
  'access-control-max-age': '86400',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS_HEADERS },
  })
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function isChange(c: unknown): c is Change {
  if (!c || typeof c !== 'object') return false
  const x = c as Record<string, unknown>
  return (
    typeof x.table === 'string' &&
    TABLES.has(x.table) &&
    typeof x.id === 'string' &&
    x.id.length > 0 &&
    x.id.length <= 64 &&
    typeof x.updatedAt === 'number' &&
    Number.isFinite(x.updatedAt) &&
    typeof x.deleted === 'boolean' &&
    typeof x.data === 'object' &&
    x.data !== null
  )
}

async function handlePush(db: D1Database, userHash: string, request: Request): Promise<Response> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Ungültiges JSON' }, 400)
  }
  const changes = (body as { changes?: unknown })?.changes
  if (!Array.isArray(changes) || changes.length > MAX_CHANGES || !changes.every(isChange)) {
    return json({ error: `Ungültige Änderungen (max. ${MAX_CHANGES} pro Anfrage)` }, 400)
  }
  if (changes.length === 0) return json({ ok: true, applied: 0 })

  const rows = changes.map((c) => ({ ...c, json: JSON.stringify(c.data) }))
  if (rows.some((r) => r.json.length > MAX_RECORD_BYTES)) return json({ error: 'Datensatz zu groß' }, 413)

  // Alles in einem Batch = eine Transaktion: Zähler erhöhen und Datensätze mit dieser Sequenznummer schreiben.
  // Ein Datensatz wird nur überschrieben, wenn das neue updatedAt größer ist (neuere Änderung gewinnt).
  const statements = [
    db.prepare('INSERT INTO counters (user_hash, seq) VALUES (?1, 1) ON CONFLICT (user_hash) DO UPDATE SET seq = seq + 1').bind(userHash),
    ...rows.map((r) =>
      db
        .prepare(
          `INSERT INTO records (user_hash, tbl, id, updated_at, deleted, data, seq)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, (SELECT seq FROM counters WHERE user_hash = ?1))
           ON CONFLICT (user_hash, tbl, id) DO UPDATE SET
             updated_at = excluded.updated_at,
             deleted    = excluded.deleted,
             data       = excluded.data,
             seq        = excluded.seq
           WHERE excluded.updated_at > records.updated_at`,
        )
        .bind(userHash, r.table, r.id, Math.floor(r.updatedAt), r.deleted ? 1 : 0, r.json),
    ),
  ]
  const results = await db.batch(statements)
  const applied = results.slice(1).reduce((n, res) => n + (res.meta.changes ?? 0), 0)
  return json({ ok: true, applied })
}

async function handlePull(db: D1Database, userHash: string, url: URL): Promise<Response> {
  const since = Number(url.searchParams.get('since') ?? '0')
  if (!Number.isInteger(since) || since < 0) return json({ error: 'Ungültiger Cursor' }, 400)
  const { results } = await db
    .prepare('SELECT tbl, id, updated_at, deleted, data, seq FROM records WHERE user_hash = ?1 AND seq > ?2 ORDER BY seq')
    .bind(userHash, since)
    .all<{ tbl: string; id: string; updated_at: number; deleted: number; data: string; seq: number }>()
  let cursor = since
  const changes: Change[] = results.map((r) => {
    cursor = Math.max(cursor, r.seq)
    return { table: r.tbl, id: r.id, updatedAt: r.updated_at, deleted: r.deleted === 1, data: JSON.parse(r.data) }
  })
  return json({ cursor, changes })
}

export const onRequest: PagesFunction<Env> = async ({ request, env, params }) => {
  const path = Array.isArray(params.path) ? params.path.join('/') : (params.path ?? '')
  const url = new URL(request.url)

  // CORS-Vorabanfrage des Browsers
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS })

  if (!env.DB) return json({ error: 'Datenbank nicht eingerichtet (D1-Binding "DB" fehlt)' }, 503)
  try {
    await ensureSchema(env.DB)
  } catch (e) {
    return json({ error: 'Datenbank nicht erreichbar', detail: String(e) }, 503)
  }

  if (path === 'health' && request.method === 'GET') return json({ ok: true })

  const key = request.headers.get('x-sync-key') ?? ''
  if (!KEY_PATTERN.test(key)) return json({ error: 'Fehlender oder ungültiger Sync-Schlüssel' }, 401)
  const userHash = await sha256Hex(key)

  try {
    if (path === 'push' && request.method === 'POST') return await handlePush(env.DB, userHash, request)
    if (path === 'pull' && request.method === 'GET') return await handlePull(env.DB, userHash, url)
  } catch (e) {
    return json({ error: 'Serverfehler', detail: String(e) }, 500)
  }
  return json({ error: 'Nicht gefunden' }, 404)
}
