import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Button, Confirm, PageHeader, TextField, Toggle } from '../components/ui'
import { IconTrash } from '../components/Icons'
import { db } from '../db/db'
import { useExercises } from '../db/hooks'
import { createExercise, deleteExercise, updateExercise } from '../db/repo'
import type { ExerciseType } from '../db/types'
import { DEFAULT_SETS, TYPE_LABELS } from '../lib/exercise'
import { Stepper } from '../components/Stepper'

export default function ExerciseEdit() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const isNew = id === 'neu'
  const nav = useNavigate()
  const existing = useLiveQuery(async () => (isNew || !id ? null : ((await db.exercises.get(id)) ?? null)), [id])
  const all = useExercises()
  const groups = useMemo(() => [...new Set((all ?? []).map((e) => e.group))], [all])

  const [name, setName] = useState('')
  const [group, setGroup] = useState(params.get('gruppe') ?? '')
  const [type, setType] = useState<ExerciseType>('weight')
  const [perSide, setPerSide] = useState(false)
  const [sets, setSets] = useState(String(DEFAULT_SETS))
  const [loaded, setLoaded] = useState(isNew)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (existing && !loaded) {
      setName(existing.name)
      setGroup(existing.group)
      setType(existing.type)
      setPerSide(existing.perSide)
      setSets(String(existing.targetSets ?? DEFAULT_SETS))
      setLoaded(true)
    }
  }, [existing, loaded])

  if (!isNew && existing === null) {
    return <PageHeader title="Übung nicht gefunden" back />
  }

  const setCount = Number(sets)
  const valid = name.trim() !== '' && group.trim() !== '' && Number.isInteger(setCount) && setCount >= 1 && setCount <= 10

  const save = async () => {
    if (!valid) return
    const data = { name: name.trim(), group: group.trim(), type, perSide: type === 'bodyweight' ? false : perSide, targetSets: setCount }
    if (isNew) await createExercise(data)
    else await updateExercise(id!, data)
    nav(-1)
  }

  return (
    <div>
      <PageHeader title={isNew ? 'Neue Übung' : 'Übung bearbeiten'} back />
      <form
        className="flex flex-col gap-5 px-4 pb-28"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus={isNew} />

        <div>
          <TextField label="Muskelgruppe" value={group} onChange={(e) => setGroup(e.target.value)} />
          <div className="mt-2 flex flex-wrap gap-2">
            {groups.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                className={`min-h-10 rounded-full px-4 text-sm ${g === group ? 'bg-accent text-accent-ink' : 'bg-raised text-ink'}`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm text-muted">Art der Übung</legend>
          <div className="flex flex-col gap-2">
            {(Object.keys(TYPE_LABELS) as ExerciseType[]).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={type === t}
                onClick={() => setType(t)}
                className={`flex min-h-14 items-center gap-4 rounded-xl border px-4 py-2 text-left ${
                  type === t ? 'border-accent bg-accent-dim' : 'border-line bg-bg'
                }`}
              >
                <span className={`size-5 shrink-0 rounded-full border-2 ${type === t ? 'border-accent bg-accent shadow-[inset_0_0_0_3px_var(--color-accent-dim)]' : 'border-line'}`} />
                <span>
                  <span className="block">{TYPE_LABELS[t].title}</span>
                  <span className="block text-sm text-muted">{TYPE_LABELS[t].hint}</span>
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="rounded-xl bg-bg px-4 py-3">
          <div className="flex items-center gap-4">
            <span className="flex-1">
              <span className="block">Anzahl Sätze</span>
              <span className="block text-sm text-muted">Ist sie erreicht, wird die Übung im Training abgehakt</span>
            </span>
            <div className="w-44 shrink-0">
              <Stepper label="Sätze" value={sets} onChange={(v) => setSets(String(Math.min(10, Math.max(1, Number(v) || 1))))} step={1} integer />
            </div>
          </div>
        </div>

        {type !== 'bodyweight' && (
          <Toggle
            checked={perSide}
            onChange={setPerSide}
            label="Gewicht pro Seite"
            hint="Eingabe pro Seite bzw. pro Hand, Volumen zählt doppelt"
          />
        )}

        {!isNew && (
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>
            <IconTrash size={20} /> Übung löschen
          </Button>
        )}

        <div className="fixed inset-x-0 bottom-nav z-20 mx-auto max-w-md px-4 pb-3">
          <Button big variant="primary" type="submit" className="w-full shadow-lg shadow-black/40" disabled={!valid}>
            Speichern
          </Button>
        </div>
      </form>
      <Confirm
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Übung löschen?"
        text="Die Übung verschwindet aus allen Workouts. Bisherige Trainings bleiben im Verlauf erhalten."
        confirmLabel="Löschen"
        danger
        onConfirm={async () => {
          await deleteExercise(id!)
          nav(-1)
        }}
      />
    </div>
  )
}
