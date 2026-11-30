import { Link } from 'react-router-dom'
import { Empty, PageHeader } from '../components/ui'
import { IconChevronRight } from '../components/Icons'
import { useDoneSessions } from '../db/hooks'
import { fmtDate, fmtDuration } from '../lib/format'
import { isValidSet } from '../lib/exercise'
import type { Session } from '../db/types'

export function sessionSetCount(s: Session): number {
  return s.exercises.reduce((n, e) => n + e.sets.filter(isValidSet).length, 0)
}

export default function History() {
  const sessions = useDoneSessions()
  if (!sessions) return null

  const months: [string, Session[]][] = []
  for (const s of sessions) {
    const label = fmtDate(s.startedAt, { month: 'long', year: 'numeric' })
    if (months.at(-1)?.[0] !== label) months.push([label, []])
    months.at(-1)![1].push(s)
  }

  return (
    <div>
      <PageHeader title="Verlauf" sub={sessions.length ? `${sessions.length} Trainings` : undefined} />
      <div className="px-4 pb-6">
        {sessions.length === 0 && <Empty>Noch keine Trainings. Nach deinem ersten Training steht es hier.</Empty>}
        {months.map(([label, list]) => (
          <section key={label} className="mb-5">
            <h2 className="mb-2 px-1 font-display text-lg font-semibold text-muted">{label}</h2>
            <ul className="overflow-hidden rounded-2xl bg-surface">
              {list.map((s) => {
                const d = new Date(s.startedAt)
                return (
                  <li key={s.id} className="border-b border-bg last:border-0">
                    <Link to={`/verlauf/${s.id}`} className="flex min-h-16 items-center gap-4 px-4 py-3 active:bg-raised">
                      <div className="w-11 shrink-0 text-center">
                        <div className="num text-2xl leading-none font-bold">{d.getDate()}</div>
                        <div className="text-xs text-muted">{fmtDate(s.startedAt, { weekday: 'short' })}</div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-xl font-semibold">{s.workoutName}</div>
                        <div className="text-sm text-muted">
                          {fmtDuration((s.endedAt ?? s.startedAt) - s.startedAt)}, {sessionSetCount(s)} Sätze
                        </div>
                      </div>
                      <IconChevronRight className="text-muted" size={20} />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
