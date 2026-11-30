import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Card, IconButton, PageHeader, Sheet, TextField } from '../components/ui'
import { IconChevronRight, IconDown, IconPencil, IconPlus, IconUp } from '../components/Icons'
import { groupExercises, useExercises } from '../db/hooks'
import { moveExercise, moveGroup, renameGroup } from '../db/repo'
import { TYPE_LABELS, targetSets } from '../lib/exercise'

export default function Exercises() {
  const exercises = useExercises()
  const nav = useNavigate()
  const [sorting, setSorting] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const groups = groupExercises(exercises ?? [])

  return (
    <div>
      <PageHeader
        title="Übungen"
        back="/einstellungen"
        right={
          <Button variant={sorting ? 'primary' : 'ghost'} onClick={() => setSorting((s) => !s)}>
            {sorting ? 'Fertig' : 'Sortieren'}
          </Button>
        }
      />
      <div className="px-4 pb-24">
        {groups.map(([group, list], gi) => (
          <section key={group} className="mt-4">
            <div className="mb-2 flex min-h-12 items-center gap-1 px-1">
              <h2 className="flex-1 font-display text-xl font-semibold">{group}</h2>
              {sorting ? (
                <>
                  <IconButton label="Gruppe nach oben" disabled={gi === 0} onClick={() => moveGroup(group, -1)}>
                    <IconUp />
                  </IconButton>
                  <IconButton label="Gruppe nach unten" disabled={gi === groups.length - 1} onClick={() => moveGroup(group, 1)}>
                    <IconDown />
                  </IconButton>
                </>
              ) : (
                <IconButton
                  label="Gruppe umbenennen"
                  className="text-muted"
                  onClick={() => {
                    setRenaming(group)
                    setNewName(group)
                  }}
                >
                  <IconPencil size={20} />
                </IconButton>
              )}
            </div>
            <Card className="overflow-hidden">
              {list.map((e, i) =>
                sorting ? (
                  <div key={e.id} className="flex min-h-14 items-center gap-1 border-b border-bg pl-4 last:border-0">
                    <span className="flex-1">{e.name}</span>
                    <IconButton label="Nach oben" disabled={i === 0} onClick={() => moveExercise(e.id, -1)}>
                      <IconUp />
                    </IconButton>
                    <IconButton label="Nach unten" disabled={i === list.length - 1} onClick={() => moveExercise(e.id, 1)}>
                      <IconDown />
                    </IconButton>
                  </div>
                ) : (
                  <Link
                    key={e.id}
                    to={`/einstellungen/uebungen/${e.id}`}
                    className="flex min-h-14 items-center gap-3 border-b border-bg px-4 py-2 last:border-0 active:bg-raised"
                  >
                    <span className="flex-1">
                      <span className="block">{e.name}</span>
                      <span className="block text-sm text-muted">
                        {targetSets(e)} Sätze, {TYPE_LABELS[e.type].title}
                        {e.perSide && e.type !== 'bodyweight' ? ', pro Seite' : ''}
                      </span>
                    </span>
                    <IconChevronRight className="text-muted" size={20} />
                  </Link>
                ),
              )}
            </Card>
          </section>
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-nav z-20 mx-auto max-w-md px-4 pb-3">
        <Button big variant="primary" className="w-full shadow-lg shadow-black/40" onClick={() => nav('/einstellungen/uebungen/neu')}>
          <IconPlus /> Neue Übung
        </Button>
      </div>
      <Sheet open={renaming !== null} onClose={() => setRenaming(null)} title="Gruppe umbenennen">
        <form
          onSubmit={async (ev) => {
            ev.preventDefault()
            const n = newName.trim()
            if (renaming && n && n !== renaming) await renameGroup(renaming, n)
            setRenaming(null)
          }}
        >
          <TextField label="Name der Muskelgruppe" value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus />
          <Button big variant="primary" type="submit" className="mt-4 w-full" disabled={!newName.trim()}>
            Umbenennen
          </Button>
        </form>
      </Sheet>
    </div>
  )
}
