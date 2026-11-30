import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Button, PageHeader } from '../components/ui'
import { IconCheck } from '../components/Icons'
import { Stepper } from '../components/Stepper'
import { SetSheet, parseSetInput, toInput, weightStep } from '../components/SetSheet'
import { showRecord } from '../components/Toast'
import { useActiveSession, useDoneSessions, useExerciseMap } from '../db/hooks'
import { mutateSession, newSet } from '../db/repo'
import type { SetEntry } from '../db/types'
import { useNow, useWakeLock, readLocal, writeLocal } from '../lib/hooks'
import { fmtClock, fmtDate } from '../lib/format'
import { TYPE_LABELS, fmtSet, isValidSet, targetSets, weightOptional, weightUnit } from '../lib/exercise'
import { allSetsOf, checkRecord, lastPerformance } from '../lib/history'

interface Draft {
  w: string
  r: string
}

export default function TrainingExercise() {
  const { exerciseId = '' } = useParams()
  const active = useActiveSession()
  const sessions = useDoneSessions()
  const exMap = useExerciseMap()
  const now = useNow()
  const nav = useNavigate()
  useWakeLock(!!active)

  const entry = active?.exercises.find((e) => e.exerciseId === exerciseId)
  const ex = exMap?.get(exerciseId)
  const draftKey = active ? `draft:${active.id}:${exerciseId}` : ''

  const last = useMemo(() => (sessions ? lastPerformance(sessions, exerciseId) : null), [sessions, exerciseId])
  const history = useMemo(() => (sessions ? allSetsOf(sessions, exerciseId) : []), [sessions, exerciseId])

  const [w, setW] = useState('')
  const [r, setR] = useState('')
  const [ready, setReady] = useState(false)
  const [editIndex, setEditIndex] = useState<number | null>(null)

  // Startwerte: Entwurf > letzter Satz heute > erster Satz vom letzten Mal
  useEffect(() => {
    if (ready || !entry || !sessions) return
    const draft = readLocal<Draft>(draftKey)
    const prev = entry.sets.at(-1) ?? last?.sets[0]
    setW(draft?.w ?? toInput(prev?.weight))
    setR(draft?.r ?? toInput(prev?.reps))
    setReady(true)
  }, [ready, entry, sessions, last, draftKey])

  // Eingabe sofort lokal sichern
  useEffect(() => {
    if (ready && draftKey) writeLocal(draftKey, { w, r })
  }, [w, r, ready, draftKey])

  if (active === undefined || !exMap || !sessions) return null
  if (active === null) return <Navigate to="/" replace />
  if (!entry) return <Navigate to="/training" replace />

  const sets = entry.sets
  const target = targetSets(ex)
  const open = Math.max(0, target - sets.length)
  const parsed = parseSetInput(ex, w, r)

  const addSet = async () => {
    if (!parsed) return
    const set = newSet(parsed.weight, parsed.reps)
    // Rekorde erst, wenn es frühere Trainings mit dieser Übung gibt
    const record = history.length ? checkRecord(ex, set, [...history, ...sets]) : null
    // Ist die geplante Satzanzahl erreicht, wird die Übung automatisch abgehakt
    const reached = sets.length + 1 === target
    await mutateSession(active.id, (list) =>
      list.map((e) => (e.exerciseId === exerciseId ? { ...e, sets: [...e.sets, set], done: e.done || reached } : e)),
    )
    if (record) showRecord('Neuer Rekord', record)
    else navigator.vibrate?.(15)
  }

  const updateSet = (fn: (s: SetEntry[]) => SetEntry[]) =>
    mutateSession(active.id, (list) => list.map((e) => (e.exerciseId === exerciseId ? { ...e, sets: fn(e.sets) } : e)))

  const setDone = async (done: boolean) => {
    await mutateSession(active.id, (list) => list.map((e) => (e.exerciseId === exerciseId ? { ...e, done } : e)))
    if (done) {
      writeLocal(draftKey, null)
      nav('/training')
    }
  }

  const editing = editIndex !== null ? sets[editIndex] ?? null : null

  return (
    <div>
      <PageHeader
        title={ex?.name ?? entry.name}
        sub={ex ? `${ex.group}, ${TYPE_LABELS[ex.type].title}${ex.perSide && ex.type !== 'bodyweight' ? ', pro Seite' : ''}` : undefined}
        back="/training"
        right={<div className="num px-3 text-2xl font-semibold text-accent">{fmtClock(now - active.startedAt)}</div>}
      />
      <div className="px-4 pb-72">
        <section className="rounded-2xl bg-surface p-4">
          <div className="text-sm text-muted">
            {last ? `Letztes Mal, ${fmtDate(last.session.startedAt, { weekday: 'short', day: 'numeric', month: 'short' })}` : 'Letztes Mal'}
          </div>
          {last ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {last.sets.map((s) => (
                <span key={s.id} className="num rounded-lg bg-raised px-2.5 py-1 text-lg">
                  {fmtSet(ex, s)}
                </span>
              ))}
            </div>
          ) : (
            <div className="mt-1">Noch keine Daten. Das erste Mal zählt.</div>
          )}
        </section>

        <h2 className="mt-5 mb-2 flex justify-between px-1 font-display text-lg font-semibold text-muted">
          <span>Heute</span>
          <span className={sets.length >= target ? 'text-accent' : ''}>
            {sets.length} von {target} Sätzen
          </span>
        </h2>
        <ol className="flex flex-col gap-2">
            {sets.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setEditIndex(i)}
                  className="flex min-h-14 w-full animate-sheet items-center gap-4 rounded-2xl bg-surface px-4 text-left active:bg-raised"
                >
                  <span className="num w-8 text-2xl font-bold text-muted">{i + 1}</span>
                  <span className="num flex-1 text-2xl font-semibold">{isValidSet(s) ? fmtSet(ex, s) : '–'}</span>
                  <span className="text-sm text-muted">Bearbeiten</span>
                </button>
              </li>
            ))}
            {Array.from({ length: open }, (_, k) => (
              <li
                key={`open-${k}`}
                className="flex min-h-14 items-center gap-4 rounded-2xl border border-dashed border-line px-4 text-muted"
                aria-label={`Satz ${sets.length + k + 1} offen`}
              >
                <span className="num w-8 text-2xl font-bold">{sets.length + k + 1}</span>
                <span>{k === 0 ? 'Als Nächstes' : 'Offen'}</span>
              </li>
            ))}
        </ol>
      </div>

      <div className="fixed inset-x-0 bottom-nav z-20 mx-auto max-w-md">
        <div className="rounded-t-3xl border-t border-line/60 bg-surface px-4 pt-4 pb-3 shadow-[0_-12px_30px_rgba(0,0,0,0.35)]">
          <div className="flex gap-3">
            <Stepper label={weightUnit(ex)} value={w} onChange={setW} step={weightStep(ex)} placeholder={weightOptional(ex) ? '0' : ''} />
            <Stepper label="Wdh" value={r} onChange={setR} step={1} integer />
          </div>
          <div className="mt-3 flex gap-2">
            <Button
              big
              variant={entry.done ? 'primary' : 'secondary'}
              className="w-16 shrink-0 px-0"
              aria-label={entry.done ? 'Übung als offen markieren' : 'Übung abhaken'}
              aria-pressed={entry.done}
              onClick={() => setDone(!entry.done)}
            >
              <IconCheck strokeWidth={3} />
            </Button>
            <Button big variant="primary" className="flex-1 text-xl" disabled={!parsed} onClick={addSet}>
              {sets.length < target ? `Satz ${sets.length + 1} von ${target} speichern` : `Zusatzsatz ${sets.length + 1} speichern`}
            </Button>
          </div>
        </div>
      </div>

      <SetSheet
        open={editing !== null}
        exercise={ex}
        set={editing}
        index={editIndex ?? 0}
        onClose={() => setEditIndex(null)}
        onSave={(v) => updateSet((list) => list.map((s, i) => (i === editIndex ? { ...s, ...v } : s)))}
        onDelete={() => updateSet((list) => list.filter((_, i) => i !== editIndex))}
      />
    </div>
  )
}
