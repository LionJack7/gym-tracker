import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Empty, PageHeader } from '../components/ui'
import { IconCheck, IconChevronRight } from '../components/Icons'
import { useActiveSession, useDoneSessions, useExerciseMap, useWorkouts } from '../db/hooks'
import { startSession } from '../db/repo'
import { useNow } from '../lib/hooks'
import { fmtClock, fmtDate } from '../lib/format'
import { weekLabel, workoutsDoneInWeek } from '../lib/week'

export default function Home() {
  const workouts = useWorkouts()
  const sessions = useDoneSessions()
  const active = useActiveSession()
  const exMap = useExerciseMap()
  const nav = useNavigate()
  const now = useNow(active ? 1000 : 60_000)
  const [selected, setSelected] = useState<string | null>(null)

  const done = workoutsDoneInWeek(sessions ?? [], now)
  const total = workouts?.length ?? 0
  const doneCount = workouts?.filter((w) => done.has(w.id)).length ?? 0

  // Vorauswahl: erstes Workout, das diese Woche noch fehlt
  useEffect(() => {
    if (!workouts || !sessions) return
    if (selected && workouts.some((w) => w.id === selected)) return
    setSelected((workouts.find((w) => !done.has(w.id)) ?? workouts[0])?.id ?? null)
  }, [workouts, sessions])

  const lastDone = (id: string) => sessions?.find((s) => s.workoutId === id)?.startedAt

  const start = async () => {
    const w = workouts?.find((x) => x.id === selected)
    if (!w) return
    await startSession(w)
    nav('/training')
  }

  if (!workouts || !sessions || active === undefined) return null

  return (
    <div>
      <PageHeader title="Training" />
      <div className="px-4 pb-28">
        <section className="rounded-3xl bg-surface p-5" aria-label="Wochenziel">
          <div className="flex items-end justify-between">
            <div>
              <div className="text-muted">Diese Woche</div>
              <div className="num text-6xl leading-none font-bold">
                {doneCount}
                <span className="text-muted">/{total}</span>
              </div>
            </div>
            <div className="pb-1 text-right text-sm text-muted">{weekLabel(now)}</div>
          </div>
          <div className="mt-4 flex gap-1.5">
            {workouts.map((w) => (
              <div key={w.id} className={`h-3 flex-1 rounded-full transition-colors duration-500 ${done.has(w.id) ? 'bg-accent' : 'bg-raised'}`} title={w.name} />
            ))}
          </div>
        </section>

        {active && (
          <Link to="/training" className="mt-4 flex items-center gap-4 rounded-3xl border-2 border-accent bg-accent-dim p-5 active:brightness-110">
            <div className="flex-1">
              <div className="text-sm text-accent">Training läuft</div>
              <div className="font-display text-2xl font-semibold">{active.workoutName}</div>
            </div>
            <div className="num text-4xl font-bold text-accent">{fmtClock(now - active.startedAt)}</div>
            <IconChevronRight className="text-accent" />
          </Link>
        )}

        <h2 className="mt-6 mb-2 px-1 font-display text-lg font-semibold text-muted">Workouts</h2>
        {workouts.length === 0 && (
          <Empty>
            Noch keine Workouts. Lege unter <Link className="text-accent underline" to="/einstellungen/workouts">Einstellungen</Link> eins an.
          </Empty>
        )}
        <div className="flex flex-col gap-3" role="radiogroup" aria-label="Workout wählen">
          {workouts.map((w) => {
            const isDone = done.has(w.id)
            const isSel = selected === w.id && !active
            const names = w.exerciseIds.map((id) => exMap?.get(id)).filter((e) => e && !e.deleted).map((e) => e!.name)
            const last = lastDone(w.id)
            return (
              <button
                key={w.id}
                type="button"
                role="radio"
                aria-checked={isSel}
                disabled={!!active}
                onClick={() => setSelected(w.id)}
                className={`relative rounded-3xl border-2 p-5 text-left transition-[border-color,background-color] ${
                  isSel ? 'border-accent bg-surface' : 'border-transparent bg-surface'
                } ${active ? 'opacity-50' : 'active:bg-raised'}`}
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-3xl leading-tight font-semibold">{w.name}</div>
                    <div className="mt-1 text-sm text-muted">
                      {names.length} Übungen{last ? `, zuletzt ${fmtDate(last, { weekday: 'short', day: 'numeric', month: 'short' })}` : ''}
                    </div>
                  </div>
                  <span
                    className={`flex size-10 shrink-0 items-center justify-center rounded-full ${isDone ? 'animate-pop bg-accent text-accent-ink' : 'border-2 border-raised'}`}
                    aria-label={isDone ? 'Diese Woche erledigt' : 'Diese Woche offen'}
                  >
                    {isDone && <IconCheck strokeWidth={3} />}
                  </span>
                </div>
                {isSel && <p className="mt-3 line-clamp-2 text-sm text-ink/80">{names.join(', ')}</p>}
              </button>
            )
          })}
        </div>
      </div>

      {!active && workouts.length > 0 && (
        <div className="fixed inset-x-0 bottom-nav z-20 mx-auto max-w-md px-4 pb-3">
          <Button big variant="primary" className="w-full text-xl shadow-lg shadow-black/40" disabled={!selected} onClick={start}>
            Training starten
          </Button>
        </div>
      )}
    </div>
  )
}
