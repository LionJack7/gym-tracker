import { useMemo, useState } from 'react'
import { Button, Sheet } from './ui'
import { IconCheck } from './Icons'
import { groupExercises, useExercises } from '../db/hooks'

export function ExercisePicker({
  open,
  onClose,
  onPick,
  exclude = [],
  title = 'Übung hinzufügen',
}: {
  open: boolean
  onClose: () => void
  onPick: (ids: string[]) => void
  exclude?: string[]
  title?: string
}) {
  const exercises = useExercises()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = (exercises ?? []).filter(
      (e) => !exclude.includes(e.id) && (!q || e.name.toLowerCase().includes(q) || e.group.toLowerCase().includes(q)),
    )
    return groupExercises(list)
  }, [exercises, exclude, query])

  const close = () => {
    setSelected([])
    setQuery('')
    onClose()
  }

  return (
    <Sheet open={open} onClose={close} title={title}>
      <input
        type="search"
        placeholder="Suchen"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="mb-3 h-12 w-full rounded-xl border border-line bg-bg px-4 outline-none focus:border-accent"
      />
      {groups.length === 0 && <p className="py-6 text-center text-muted">Keine passende Übung.</p>}
      {groups.map(([group, list]) => (
        <div key={group} className="mb-3">
          <div className="px-1 pb-1 text-sm text-muted">{group}</div>
          <div className="overflow-hidden rounded-xl bg-bg">
            {list.map((e) => {
              const on = selected.includes(e.id)
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setSelected((s) => (on ? s.filter((x) => x !== e.id) : [...s, e.id]))}
                  className="flex min-h-12 w-full items-center gap-3 border-b border-surface px-4 text-left last:border-0 active:bg-raised"
                >
                  <span className="flex-1">{e.name}</span>
                  <span className={`flex size-6 items-center justify-center rounded-md border ${on ? 'border-accent bg-accent text-accent-ink' : 'border-line'}`}>
                    {on && <IconCheck size={16} strokeWidth={3} />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <div className="sticky bottom-0 -mx-5 bg-surface px-5 pt-2">
        <Button
          big
          variant="primary"
          className="w-full"
          disabled={selected.length === 0}
          onClick={() => {
            onPick(selected)
            close()
          }}
        >
          {selected.length > 1 ? `${selected.length} Übungen hinzufügen` : 'Hinzufügen'}
        </Button>
      </div>
    </Sheet>
  )
}
