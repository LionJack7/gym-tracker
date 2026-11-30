import { useEffect, useState } from 'react'
import { Button, Card, Confirm, Sheet, SectionTitle } from './ui'
import { IconCopy, IconSync } from './Icons'
import { getSyncKey, normalizeKey } from '../sync/key'
import { importKey, syncNow, useSyncState } from '../sync/sync'
import { fmtDateTime, fmtTime } from '../lib/format'
import { startOfDay } from '../lib/date'

function fmtLast(ts: number | null): string {
  if (!ts) return 'noch nie'
  if (ts >= startOfDay(Date.now())) return `heute, ${fmtTime(ts)}`
  return fmtDateTime(ts)
}

export function SyncSettings() {
  const sync = useSyncState()
  const [key, setKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [copied, setCopied] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [input, setInput] = useState('')
  const [confirmImport, setConfirmImport] = useState(false)
  const [importState, setImportState] = useState<{ busy?: boolean; error?: string; done?: string }>({})

  useEffect(() => {
    getSyncKey().then(setKey)
  }, [importState.done])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(key)
    } catch {
      // Fallback für ältere Browser
      const ta = document.createElement('textarea')
      ta.value = key
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const doImport = async () => {
    setImportState({ busy: true })
    try {
      const { count } = await importKey(normalizeKey(input))
      setImportState({ done: count ? `${count} Datensätze geladen.` : 'Zu diesem Schlüssel gibt es noch keine Daten. Die Standard-Workouts wurden angelegt.' })
      setInput('')
    } catch (e) {
      setImportState({ error: e instanceof Error && e.message !== 'Offline' ? e.message : 'Server nicht erreichbar. Der Schlüssel wurde nicht übernommen.' })
    }
  }

  const statusText =
    sync.status === 'syncing'
      ? 'Synchronisiere …'
      : sync.status === 'unavailable'
        ? 'Sync nicht verfügbar'
        : sync.status === 'error'
          ? 'Sync fehlgeschlagen'
          : sync.status === 'ok'
            ? 'Synchronisiert'
            : 'Bereit'
  const dot = sync.status === 'ok' ? 'bg-accent' : sync.status === 'unavailable' || sync.status === 'error' ? 'bg-danger' : 'bg-muted'

  return (
    <>
      <SectionTitle>Synchronisierung</SectionTitle>
      <Card className="p-4">
        <div className="flex items-center gap-3">
          <span className={`size-2.5 shrink-0 rounded-full ${dot} ${sync.status === 'syncing' ? 'animate-pulse' : ''}`} />
          <div className="min-w-0 flex-1">
            <div className="font-medium">{statusText}</div>
            <div className="text-sm text-muted">Zuletzt synchronisiert: {fmtLast(sync.lastSyncAt)}</div>
            {(sync.status === 'unavailable' || sync.status === 'error') && sync.message && <div className="text-sm text-muted">{sync.message}</div>}
          </div>
        </div>
        <Button className="mt-4 w-full" disabled={sync.status === 'syncing'} onClick={() => void syncNow()}>
          <IconSync size={20} className={sync.status === 'syncing' ? 'animate-spin' : ''} /> Jetzt synchronisieren
        </Button>
      </Card>

      <SectionTitle>Sync-Schlüssel</SectionTitle>
      <Card className="p-4">
        <p className="text-sm text-muted">
          Mit diesem Schlüssel sind deine Daten auf dem Server gespeichert und geschützt. Speichere ihn an einem sicheren Ort (z. B. als Notiz oder im Passwortmanager). Nach dem Löschen der Browserdaten oder auf einem neuen Handy gibst du ihn unten ein und hast sofort alle Daten wieder. Gib ihn niemandem.
        </p>
        <button
          type="button"
          onClick={() => setShowKey((s) => !s)}
          className="mt-3 w-full rounded-xl bg-bg px-4 py-3 text-left font-mono text-sm break-all text-ink"
          aria-label={showKey ? 'Schlüssel verbergen' : 'Schlüssel anzeigen'}
        >
          {showKey ? key : '•'.repeat(Math.min(key.length, 43))}
        </button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button onClick={() => setShowKey((s) => !s)}>{showKey ? 'Verbergen' : 'Anzeigen'}</Button>
          <Button onClick={copy}>
            <IconCopy size={20} /> {copied ? 'Kopiert' : 'Kopieren'}
          </Button>
        </div>
        <Button
          variant="ghost"
          className="mt-2 w-full border border-line"
          onClick={() => {
            setImportState({})
            setImportOpen(true)
          }}
        >
          Schlüssel von anderem Gerät eingeben
        </Button>
      </Card>

      <Sheet open={importOpen} onClose={() => !importState.busy && setImportOpen(false)} title="Schlüssel eingeben">
        {importState.done ? (
          <>
            <p className="mb-5">{importState.done}</p>
            <Button big variant="primary" className="w-full" onClick={() => setImportOpen(false)}>
              Fertig
            </Button>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setConfirmImport(true)
            }}
          >
            <label className="block">
              <span className="mb-1 block text-sm text-muted">Sync-Schlüssel vom anderen Gerät</span>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                rows={3}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className="w-full rounded-xl border border-line bg-bg px-4 py-3 font-mono text-sm text-ink outline-none focus:border-accent"
              />
            </label>
            {importState.error && <p className="mt-2 text-sm text-danger">{importState.error}</p>}
            <Button big variant="primary" type="submit" className="mt-4 w-full" disabled={!input.trim() || importState.busy}>
              {importState.busy ? 'Lade Daten …' : 'Übernehmen und Daten laden'}
            </Button>
          </form>
        )}
      </Sheet>
      <Confirm
        open={confirmImport}
        onClose={() => setConfirmImport(false)}
        title="Daten ersetzen?"
        text="Die Übungen, Workouts und Trainings auf diesem Gerät werden durch die Daten des eingegebenen Schlüssels ersetzt."
        confirmLabel="Ersetzen"
        danger
        onConfirm={doImport}
      />
    </>
  )
}
