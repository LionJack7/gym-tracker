import { useEffect, useRef, useState } from 'react'
import { Button, Card, Confirm, SectionTitle } from './ui'
import { downloadBackup, getLastBackupAt, isPersistent, readBackup, requestPersistentStorage, restoreBackup } from '../lib/backup'
import { fmtDate } from '../lib/format'

type Backup = Awaited<ReturnType<typeof readBackup>>

export function BackupSettings() {
  const [last, setLast] = useState<number | undefined>()
  const [persistent, setPersistent] = useState<boolean | null>(null)
  const [pending, setPending] = useState<Backup | null>(null)
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const refresh = () => {
    getLastBackupAt().then(setLast)
    isPersistent().then(setPersistent)
  }
  useEffect(refresh, [])

  const days = last ? Math.floor((Date.now() - last) / 86_400_000) : null

  return (
    <>
      <SectionTitle>Daten sichern</SectionTitle>
      <Card className="p-4">
        <p className="text-sm text-muted">
          Deine Trainings werden auf diesem Handy gespeichert, auch ohne Internet. Speichere ab und zu ein Backup, z. B. in Google Drive. Damit
          kannst du alles auf einem neuen Handy wiederherstellen.
        </p>
        <div className="mt-3 rounded-xl bg-bg px-4 py-3 text-sm">
          <div>
            Letztes Backup:{' '}
            <span className={days === null || days > 14 ? 'text-danger' : 'text-ink'}>
              {last ? `${fmtDate(last, { day: 'numeric', month: 'short', year: 'numeric' })}${days ? ` (vor ${days} ${days === 1 ? 'Tag' : 'Tagen'})` : ' (heute)'}` : 'noch nie'}
            </span>
          </div>
          <div className="mt-1">
            Dauerhafter Speicher:{' '}
            {persistent ? (
              <span className="text-accent">aktiv</span>
            ) : (
              <button
                type="button"
                className="text-accent underline"
                onClick={async () => {
                  const ok = await requestPersistentStorage()
                  setPersistent(ok)
                  if (!ok) setMsg({ text: 'Chrome hat den dauerhaften Speicher noch nicht freigegeben. Installiere die App auf dem Startbildschirm, dann klappt es meist automatisch.' })
                }}
              >
                aktivieren
              </button>
            )}
          </div>
        </div>
        <Button
          variant="primary"
          className="mt-3 w-full"
          onClick={async () => {
            await downloadBackup()
            refresh()
          }}
        >
          Backup speichern
        </Button>
        <Button variant="ghost" className="mt-2 w-full border border-line" onClick={() => fileRef.current?.click()}>
          Backup wiederherstellen
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              setPending(await readBackup(f))
              setMsg(null)
            } catch (err) {
              setMsg({ text: (err as Error).message, error: true })
            }
          }}
        />
        {msg && <p className={`mt-3 text-sm ${msg.error ? 'text-danger' : 'text-muted'}`}>{msg.text}</p>}
      </Card>
      <Confirm
        open={!!pending}
        onClose={() => setPending(null)}
        title="Backup wiederherstellen?"
        text={
          pending
            ? `Backup vom ${fmtDate(pending.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })} mit ${pending.sessions.filter((s) => !s.deleted).length} Trainings. Die aktuellen Daten auf diesem Handy werden dadurch ersetzt.`
            : ''
        }
        confirmLabel="Wiederherstellen"
        danger
        onConfirm={async () => {
          if (!pending) return
          await restoreBackup(pending)
          setMsg({ text: 'Backup wiederhergestellt.' })
        }}
      />
    </>
  )
}
