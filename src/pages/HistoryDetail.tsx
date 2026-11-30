import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, Confirm, IconButton, PageHeader, Sheet, TextField } from '../components/ui'
import { IconPencil, IconPlus, IconTrash, IconX } from '../components/Icons'
import { ExercisePicker } from '../components/ExercisePicker'
import { SetSheet } from '../components/SetSheet'
import { useExerciseMap, useSession } from '../db/hooks'
import { deleteSession, mutateSession, newSet, updateSessionTimes } from '../db/repo'
import type { SessionExercise } from '../db/types'
import { fmtDate, fmtDuration, fmtNum, fmtTime } from '../lib/format'
import { fmtSet, isValidSet, setVolume } from '../lib/exercise'
import { toLocalInput } from '../lib/date'
import { sessionSetCount } from './History'

export default function HistoryDetail() {
  const { id } = useParams()
  const session = useSession(id)
  const exMap = useExerciseMap()
  const nav = useNavigate()
  const [editing, setEditing] = useState(false)
  const [editSet, setEditSet] = useState<{ exerciseId: string; index: number } | null>(null)
  const [picking, setPicking] = useState(false)
  const [timesOpen, setTimesOpen] = useState(false)
  const [startInput, setStartInput] = useState('')
  const [minutesInput, setMinutesInput] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (session === undefined || !exMap) return null
  if (session === null || session.deleted || session.status !== 'done') return <PageHeader title="Training nicht gefunden" back="/verlauf" />

  const duration = (session.endedAt ?? session.startedAt) - session.startedAt
  const volume = session.exercises.reduce((v, e) => v + e.sets.filter(isValidSet).reduce((a, s) => a + setVolume(exMap.get(e.exerciseId), s), 0), 0)

  const mutate = (fn: (list: SessionExercise[]) => SessionExercise[]) => mutateSession(session.id, fn)
  const mutateEntry = (exerciseId: string, fn: (e: SessionExercise) => SessionExercise) =>
    mutate((list) => list.map((e) => (e.exerciseId === exerciseId ? fn(e) : e)))

  const editingEntry = editSet ? session.exercises.find((e) => e.exerciseId === editSet.exerciseId) : undefined
  const editingSet = editingEntry?.sets[editSet!.index] ?? null

  const openTimes = () => {
    setStartInput(toLocalInput(session.startedAt))
    setMinutesInput(String(Math.round(duration / 60000)))
    setTimesOpen(true)
  }

  return (
    <div>
      <PageHeader
        title={session.workoutName}
        sub={`${fmtDate(session.startedAt, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${fmtTime(session.startedAt)}`}
        back="/verlauf"
        right={
          <Button variant={editing ? 'primary' : 'ghost'} onClick={() => setEditing((e) => !e)}>
            {editing ? 'Fertig' : 'Bearbeiten'}
          </Button>
        }
      />
      <div className="px-4 pb-8">
        <dl className="grid grid-cols-3 gap-2">
          {[
            ['Dauer', fmtDuration(duration)],
            ['Sätze', String(sessionSetCount(session))],
            ['Volumen', `${fmtNum(Math.round(volume))} kg`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-surface px-3 py-3">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="num truncate text-2xl font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {editing && (
          <Button className="mt-2 w-full" onClick={openTimes}>
            <IconPencil size={20} /> Datum und Dauer ändern
          </Button>
        )}

        <div className="mt-5 flex flex-col gap-3">
          {session.exercises.map((entry) => {
            const ex = exMap.get(entry.exerciseId)
            return (
              <section key={entry.exerciseId} className="rounded-2xl bg-surface p-4">
                <div className="flex items-center gap-2">
                  <h2 className="flex-1 font-display text-xl font-semibold">{ex?.name ?? entry.name}</h2>
                  {editing && (
                    <IconButton
                      label="Übung entfernen"
                      className="-my-2 -mr-2 text-muted"
                      onClick={() => mutate((list) => list.filter((e) => e.exerciseId !== entry.exerciseId))}
                    >
                      <IconX size={20} />
                    </IconButton>
                  )}
                </div>
                <ol className="mt-2 flex flex-wrap gap-2">
                  {entry.sets.map((s, i) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        disabled={!editing}
                        onClick={() => setEditSet({ exerciseId: entry.exerciseId, index: i })}
                        className={`num rounded-lg px-3 text-lg ${editing ? 'min-h-12 border border-line bg-raised active:bg-line' : 'min-h-9 bg-raised'}`}
                      >
                        {fmtSet(ex, s)}
                      </button>
                    </li>
                  ))}
                  {editing && (
                    <li>
                      <button
                        type="button"
                        aria-label="Satz hinzufügen"
                        onClick={async () => {
                          const prev = entry.sets.at(-1)
                          await mutateEntry(entry.exerciseId, (e) => ({ ...e, sets: [...e.sets, newSet(prev?.weight ?? null, prev?.reps ?? 10)] }))
                          setEditSet({ exerciseId: entry.exerciseId, index: entry.sets.length })
                        }}
                        className="flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-dashed border-line text-muted active:bg-raised"
                      >
                        <IconPlus size={20} />
                      </button>
                    </li>
                  )}
                </ol>
              </section>
            )
          })}
        </div>

        {editing && (
          <div className="mt-4 flex flex-col gap-2">
            <Button className="w-full" onClick={() => setPicking(true)}>
              <IconPlus size={20} /> Übung hinzufügen
            </Button>
            <Button variant="danger" className="w-full" onClick={() => setConfirmDelete(true)}>
              <IconTrash size={20} /> Training löschen
            </Button>
          </div>
        )}
      </div>

      <SetSheet
        open={!!editingSet}
        exercise={editSet ? exMap.get(editSet.exerciseId) : undefined}
        set={editingSet}
        index={editSet?.index ?? 0}
        onClose={() => setEditSet(null)}
        onSave={(v) => editSet && mutateEntry(editSet.exerciseId, (e) => ({ ...e, sets: e.sets.map((s, i) => (i === editSet.index ? { ...s, ...v } : s)) }))}
        onDelete={() => editSet && mutateEntry(editSet.exerciseId, (e) => ({ ...e, sets: e.sets.filter((_, i) => i !== editSet.index) }))}
      />
      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        exclude={session.exercises.map((e) => e.exerciseId)}
        onPick={(ids) => mutate((list) => [...list, ...ids.map((x) => ({ exerciseId: x, name: exMap.get(x)?.name ?? '', done: true, sets: [] }))])}
      />
      <Sheet open={timesOpen} onClose={() => setTimesOpen(false)} title="Datum und Dauer">
        <form
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            const start = new Date(startInput).getTime()
            const min = Number(minutesInput)
            if (!Number.isFinite(start) || !Number.isFinite(min) || min < 0) return
            await updateSessionTimes(session.id, start, start + Math.round(min) * 60000)
            setTimesOpen(false)
          }}
        >
          <TextField label="Beginn" type="datetime-local" value={startInput} onChange={(e) => setStartInput(e.target.value)} />
          <TextField label="Dauer in Minuten" inputMode="numeric" value={minutesInput} onChange={(e) => setMinutesInput(e.target.value.replace(/\D/g, ''))} />
          <Button big variant="primary" type="submit">
            Speichern
          </Button>
        </form>
      </Sheet>
      <Confirm
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Training löschen?"
        text="Das Training wird aus dem Verlauf und den Statistiken entfernt."
        confirmLabel="Löschen"
        danger
        onConfirm={async () => {
          await deleteSession(session.id)
          nav('/verlauf', { replace: true })
        }}
      />
    </div>
  )
}
