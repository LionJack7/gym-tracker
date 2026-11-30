import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Button, Card, Confirm, Empty, IconButton, PageHeader, SectionTitle, TextField } from '../components/ui'
import { IconDown, IconPlus, IconTrash, IconUp, IconX } from '../components/Icons'
import { ExercisePicker } from '../components/ExercisePicker'
import { db } from '../db/db'
import { useExerciseMap } from '../db/hooks'
import { deleteWorkout, updateWorkout } from '../db/repo'

export default function WorkoutEdit() {
  const { id } = useParams()
  const nav = useNavigate()
  const workout = useLiveQuery(async () => (id ? ((await db.workouts.get(id)) ?? null) : null), [id])
  const exMap = useExerciseMap()
  const [name, setName] = useState('')
  const [picking, setPicking] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (workout) setName(workout.name)
  }, [workout?.id])

  if (workout === undefined || !exMap) return null
  if (workout === null || workout.deleted) return <PageHeader title="Workout nicht gefunden" back />

  const ids = workout.exerciseIds.filter((x) => exMap.get(x) && !exMap.get(x)!.deleted)

  const setIds = (next: string[]) => updateWorkout(workout.id, { exerciseIds: next })
  const move = (i: number, dir: -1 | 1) => {
    const next = [...ids]
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    setIds(next)
  }
  const saveName = () => {
    const n = name.trim()
    if (n && n !== workout.name) updateWorkout(workout.id, { name: n })
    else setName(workout.name)
  }

  return (
    <div>
      <PageHeader title={workout.name} back />
      <div className="px-4 pb-28">
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />

        <SectionTitle>Übungen</SectionTitle>
        {ids.length === 0 ? (
          <Empty>Noch keine Übungen. Füge unten welche hinzu.</Empty>
        ) : (
          <Card className="overflow-hidden">
            {ids.map((exId, i) => (
              <div key={exId} className="flex min-h-14 items-center border-b border-bg pl-4 last:border-0">
                <span className="flex-1 py-2">
                  <span className="block">{exMap.get(exId)!.name}</span>
                  <span className="block text-sm text-muted">{exMap.get(exId)!.group}</span>
                </span>
                <IconButton label="Nach oben" disabled={i === 0} onClick={() => move(i, -1)}>
                  <IconUp />
                </IconButton>
                <IconButton label="Nach unten" disabled={i === ids.length - 1} onClick={() => move(i, 1)}>
                  <IconDown />
                </IconButton>
                <IconButton label="Entfernen" className="text-muted" onClick={() => setIds(ids.filter((x) => x !== exId))}>
                  <IconX size={20} />
                </IconButton>
              </div>
            ))}
          </Card>
        )}

        <Button variant="danger" className="mt-8 w-full" onClick={() => setConfirmDelete(true)}>
          <IconTrash size={20} /> Workout löschen
        </Button>
      </div>

      <div className="fixed inset-x-0 bottom-nav z-20 mx-auto max-w-md px-4 pb-3">
        <Button big variant="primary" className="w-full shadow-lg shadow-black/40" onClick={() => setPicking(true)}>
          <IconPlus /> Übung hinzufügen
        </Button>
      </div>

      <ExercisePicker open={picking} onClose={() => setPicking(false)} exclude={ids} onPick={(picked) => setIds([...ids, ...picked])} />
      <Confirm
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`„${workout.name}“ löschen?`}
        text="Bisherige Trainings mit diesem Workout bleiben im Verlauf erhalten."
        confirmLabel="Löschen"
        danger
        onConfirm={async () => {
          await deleteWorkout(workout.id)
          nav('/einstellungen/workouts', { replace: true })
        }}
      />
    </div>
  )
}
