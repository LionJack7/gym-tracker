import { useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Button, Confirm, IconButton, PageHeader } from '../components/ui'
import { IconCheck, IconPlus, IconTrash } from '../components/Icons'
import { ExercisePicker } from '../components/ExercisePicker'
import { useActiveSession, useDoneSessions, useExerciseMap } from '../db/hooks'
import { discardSession, finishSession, mutateSession } from '../db/repo'
import { useNow, useWakeLock } from '../lib/hooks'
import { fmtClock, fmtDate, fmtTime } from '../lib/format'
import { fmtSet, isValidSet, targetSets } from '../lib/exercise'
import { lastPerformance } from '../lib/history'
import { requestSync } from '../sync/sync'
import { SYNC_ENABLED } from '../lib/config'

export default function Training() {
  const active = useActiveSession()
  const sessions = useDoneSessions()
  const exMap = useExerciseMap()
  const now = useNow()
  const nav = useNavigate()
  const leaving = useRef(false)
  const [picking, setPicking] = useState(false)
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  useWakeLock(!!active)

  if (active === undefined || !sessions || !exMap) return null
  if (active === null) return leaving.current ? null : <Navigate to="/" replace />

  const setCount = active.exercises.reduce((n, e) => n + e.sets.filter(isValidSet).length, 0)
  const withSets = active.exercises.filter((e) => e.sets.some(isValidSet)).length
  const doneCount = active.exercises.filter((e) => e.done).length

  const toggleDone = (exerciseId: string) =>
    mutateSession(active.id, (list) => list.map((e) => (e.exerciseId === exerciseId ? { ...e, done: !e.done } : e)))

  const finish = async () => {
    leaving.current = true
    if (setCount === 0) {
      await discardSession(active.id)
      nav('/', { replace: true })
      return
    }
    await finishSession(active.id)
    if (SYNC_ENABLED) requestSync('training-finished')
    nav(`/verlauf/${active.id}`, { replace: true })
  }

  return (
    <div>
      <PageHeader
        title={active.workoutName}
        sub={`Gestartet ${fmtTime(active.startedAt)}`}
        right={
          <IconButton label="Training verwerfen" className="text-muted" onClick={() => setConfirmDiscard(true)}>
            <IconTrash size={20} />
          </IconButton>
        }
      />
      <div className="px-4 pb-28">
        <div className="py-4 text-center" aria-label="Trainingsdauer">
          <div className="num text-[5.5rem] leading-none font-bold tracking-tight text-accent" role="timer">
            {fmtClock(now - active.startedAt)}
          </div>
          <div className="mt-2 text-muted">
            {doneCount} von {active.exercises.length} Übungen erledigt, {setCount} {setCount === 1 ? 'Satz' : 'Sätze'}
          </div>
        </div>

        <ul className="flex flex-col gap-2">
          {active.exercises.map((entry) => {
            const ex = exMap.get(entry.exerciseId)
            const sets = entry.sets.filter(isValidSet)
            const last = sets.length ? null : lastPerformance(sessions, entry.exerciseId)
            return (
              <li key={entry.exerciseId} className={`flex items-stretch rounded-2xl bg-surface transition-opacity ${entry.done ? 'opacity-60' : ''}`}>
                <button
                  type="button"
                  onClick={() => toggleDone(entry.exerciseId)}
                  aria-label={entry.done ? `${entry.name} als offen markieren` : `${entry.name} abhaken`}
                  className="flex w-16 shrink-0 items-center justify-center"
                >
                  <span className={`flex size-9 items-center justify-center rounded-full ${entry.done ? 'animate-pop bg-accent text-accent-ink' : 'border-2 border-line'}`}>
                    {entry.done && <IconCheck size={20} strokeWidth={3} />}
                  </span>
                </button>
                <Link to={`/training/uebung/${entry.exerciseId}`} className="min-w-0 flex-1 py-3 pr-4 active:opacity-70">
                  <div className="flex items-baseline gap-2">
                    <div className={`min-w-0 flex-1 truncate font-display text-xl leading-tight font-semibold ${entry.done ? 'line-through decoration-2' : ''}`}>{ex?.name ?? entry.name}</div>
                    <div className={`num shrink-0 text-lg font-semibold ${sets.length >= targetSets(ex) ? 'text-accent' : 'text-muted'}`} aria-label={`${sets.length} von ${targetSets(ex)} Sätzen`}>
                      {sets.length}/{targetSets(ex)}
                    </div>
                  </div>
                  {sets.length > 0 ? (
                    <div className="mt-0.5 truncate text-sm text-accent">{sets.map((s) => fmtSet(ex, s)).join(', ')}</div>
                  ) : last ? (
                    <div className="mt-0.5 truncate text-sm text-muted">
                      {fmtDate(last.session.startedAt, { day: 'numeric', month: 'short' })}: {last.sets.map((s) => fmtSet(ex, s)).join(', ')}
                    </div>
                  ) : (
                    <div className="mt-0.5 text-sm text-muted">Noch nie gemacht</div>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>

        <Button variant="ghost" className="mt-3 w-full border border-dashed border-line text-muted" onClick={() => setPicking(true)}>
          <IconPlus size={20} /> Übung hinzufügen
        </Button>
      </div>

      <div className="fixed inset-x-0 bottom-nav z-20 mx-auto max-w-md px-4 pb-3">
        <Button big variant="primary" className="w-full text-xl shadow-lg shadow-black/40" onClick={() => setConfirmFinish(true)}>
          Training beenden
        </Button>
      </div>

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        exclude={active.exercises.map((e) => e.exerciseId)}
        onPick={async (ids) => {
          await mutateSession(active.id, (list) => [
            ...list,
            ...ids.map((id) => ({ exerciseId: id, name: exMap.get(id)?.name ?? '', done: false, sets: [] })),
          ])
          if (ids.length === 1) nav(`/training/uebung/${ids[0]}`)
        }}
      />
      <Confirm
        open={confirmFinish}
        onClose={() => setConfirmFinish(false)}
        title="Training beenden?"
        text={
          setCount === 0
            ? 'Du hast noch keine Sätze eingetragen. Das Training wird deshalb nicht gespeichert.'
            : `Dauer ${fmtClock(now - active.startedAt)}, ${setCount} Sätze in ${withSets} Übungen werden gespeichert.`
        }
        confirmLabel={setCount === 0 ? 'Ohne Speichern beenden' : 'Beenden und speichern'}
        onConfirm={finish}
      />
      <Confirm
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="Training verwerfen?"
        text="Alle Sätze dieses Trainings werden gelöscht. Das lässt sich nicht rückgängig machen."
        confirmLabel="Verwerfen"
        danger
        onConfirm={async () => {
          leaving.current = true
          await discardSession(active.id)
          nav('/', { replace: true })
        }}
      />
    </div>
  )
}
