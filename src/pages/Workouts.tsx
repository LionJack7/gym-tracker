import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Card, IconButton, PageHeader, Sheet, TextField } from '../components/ui'
import { IconChevronRight, IconDown, IconPlus, IconUp } from '../components/Icons'
import { useExerciseMap, useWorkouts } from '../db/hooks'
import { createWorkout, moveWorkout } from '../db/repo'

export default function Workouts() {
  const workouts = useWorkouts()
  const exMap = useExerciseMap()
  const nav = useNavigate()
  const [sorting, setSorting] = useState(false)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')

  return (
    <div>
      <PageHeader
        title="Workouts"
        back="/einstellungen"
        right={
          <Button variant={sorting ? 'primary' : 'ghost'} onClick={() => setSorting((s) => !s)}>
            {sorting ? 'Fertig' : 'Sortieren'}
          </Button>
        }
      />
      <div className="px-4 pb-24">
        <Card className="mt-2 overflow-hidden">
          {workouts?.map((w, i) => {
            const count = w.exerciseIds.filter((id) => exMap?.get(id) && !exMap.get(id)!.deleted).length
            return sorting ? (
              <div key={w.id} className="flex min-h-16 items-center gap-1 border-b border-bg pl-4 last:border-0">
                <span className="flex-1 font-display text-xl">{w.name}</span>
                <IconButton label="Nach oben" disabled={i === 0} onClick={() => moveWorkout(w.id, -1)}>
                  <IconUp />
                </IconButton>
                <IconButton label="Nach unten" disabled={i === workouts.length - 1} onClick={() => moveWorkout(w.id, 1)}>
                  <IconDown />
                </IconButton>
              </div>
            ) : (
              <Link
                key={w.id}
                to={`/einstellungen/workouts/${w.id}`}
                className="flex min-h-16 items-center gap-3 border-b border-bg px-4 py-2 last:border-0 active:bg-raised"
              >
                <span className="flex-1">
                  <span className="block font-display text-xl">{w.name}</span>
                  <span className="block text-sm text-muted">{count} Übungen</span>
                </span>
                <IconChevronRight className="text-muted" size={20} />
              </Link>
            )
          })}
        </Card>
      </div>
      <div className="fixed inset-x-0 bottom-nav z-20 mx-auto max-w-md px-4 pb-3">
        <Button big variant="primary" className="w-full shadow-lg shadow-black/40" onClick={() => setAdding(true)}>
          <IconPlus /> Neues Workout
        </Button>
      </div>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Neues Workout">
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!name.trim()) return
            const id = await createWorkout(name.trim())
            setName('')
            setAdding(false)
            nav(`/einstellungen/workouts/${id}`)
          }}
        >
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <Button big variant="primary" type="submit" className="mt-4 w-full" disabled={!name.trim()}>
            Anlegen
          </Button>
        </form>
      </Sheet>
    </div>
  )
}
