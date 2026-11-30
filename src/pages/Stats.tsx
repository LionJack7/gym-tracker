import { useMemo, useState } from 'react'
import { Card, Empty, PageHeader, SectionTitle } from '../components/ui'
import { Heatmap, ProgressLine, WeeklyBars } from '../components/charts'
import { useDoneSessions, useExercises, useWorkouts } from '../db/hooks'
import { fmtDate, fmtDuration, fmtNum } from '../lib/format'
import { weightUnit } from '../lib/exercise'
import {
  METRIC_LABELS,
  avgDuration,
  countThisMonth,
  exerciseProgress,
  heatmap,
  metricsFor,
  personalRecords,
  weekStreak,
  weeklyCounts,
  workoutCounts,
  type Metric,
} from '../lib/stats'

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-surface p-4">
      <div className="text-sm text-muted">{label}</div>
      <div className="num mt-1 text-4xl leading-none font-bold">{value}</div>
      {sub && <div className="mt-1 text-sm text-muted">{sub}</div>}
    </div>
  )
}

const shortDate = (ts: number) => fmtDate(ts, { day: 'numeric', month: 'short', year: '2-digit' })

export default function Stats() {
  const sessions = useDoneSessions()
  const workouts = useWorkouts()
  const exercises = useExercises()
  const [exId, setExId] = useState<string>('')
  const [metric, setMetric] = useState<Metric | null>(null)
  const now = Date.now()

  const trained = useMemo(() => {
    if (!sessions || !exercises) return []
    const ids = new Set(sessions.flatMap((s) => s.exercises.filter((e) => e.sets.length).map((e) => e.exerciseId)))
    return exercises.filter((e) => ids.has(e.id))
  }, [sessions, exercises])

  if (!sessions || !workouts || !exercises) return null

  if (sessions.length === 0) {
    return (
      <div>
        <PageHeader title="Statistiken" />
        <div className="px-4">
          <Empty>Statistiken erscheinen nach deinem ersten Training.</Empty>
        </div>
      </div>
    )
  }

  const streak = weekStreak(sessions, workouts, now)
  const avg = avgDuration(sessions)
  const weeks = weeklyCounts(sessions, now, 12)
  const ex = trained.find((e) => e.id === exId) ?? trained[0]
  const metrics = ex ? metricsFor(ex) : []
  const points = ex ? exerciseProgress(sessions, ex) : []
  const activeMetric = metric && metrics.includes(metric) && points.some((p) => p[metric] !== null) ? metric : metrics.find((m) => points.some((p) => p[m] !== null))
  const series = activeMetric ? points.filter((p) => p[activeMetric] !== null).map((p) => ({ ts: p.ts, value: p[activeMetric]! })) : []
  const unit = activeMetric === 'reps' ? 'Wdh' : activeMetric === 'volume' ? 'kg' : weightUnit(ex)
  const records = personalRecords(sessions, exercises)
  const counts = workoutCounts(sessions, workouts)
  const maxCount = Math.max(1, ...counts.map((c) => c.count))

  return (
    <div>
      <PageHeader title="Statistiken" sub={`${sessions.length} Trainings insgesamt`} />
      <div className="px-4 pb-8">
        <div className="grid grid-cols-2 gap-2">
          <Tile label="Diesen Monat" value={String(countThisMonth(sessions, now))} sub="Trainings" />
          <Tile label="Streak" value={String(streak)} sub={`Wochen mit ${workouts.length}/${workouts.length}`} />
          <Tile label="Ø Dauer" value={avg ? fmtDuration(avg) : '–'} sub="pro Training" />
          <Tile label="Diese Woche" value={String(weeks.at(-1)!.count)} sub="Trainings" />
        </div>

        <SectionTitle>Trainings pro Woche</SectionTitle>
        <Card className="px-2 pt-3 pb-1">
          <WeeklyBars data={weeks} goal={workouts.length} />
        </Card>

        <SectionTitle>Trainingstage</SectionTitle>
        <Card className="p-4">
          <Heatmap cols={heatmap(sessions, now, 17)} />
        </Card>

        <SectionTitle>Fortschritt pro Übung</SectionTitle>
        {ex ? (
          <Card className="p-4">
            <select
              value={ex.id}
              onChange={(e) => setExId(e.target.value)}
              aria-label="Übung auswählen"
              className="h-12 w-full rounded-xl border border-line bg-bg px-3 text-base text-ink outline-none focus:border-accent"
            >
              {trained.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <div className="mt-3 flex gap-1 rounded-xl bg-bg p-1" role="tablist">
              {metrics.map((m) => {
                const has = points.some((p) => p[m] !== null)
                return (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={m === activeMetric}
                    disabled={!has}
                    onClick={() => setMetric(m)}
                    className={`min-h-10 flex-1 rounded-lg text-sm font-medium disabled:opacity-30 ${m === activeMetric ? 'bg-raised text-ink' : 'text-muted'}`}
                  >
                    {METRIC_LABELS[m]}
                  </button>
                )
              })}
            </div>
            <div className="mt-3 -ml-2">
              {series.length >= 1 ? <ProgressLine data={series} unit={unit} /> : <p className="py-8 text-center text-muted">Keine Daten für diese Ansicht.</p>}
            </div>
            {series.length === 1 && <p className="text-center text-sm text-muted">Ab dem zweiten Training siehst du hier eine Linie.</p>}
          </Card>
        ) : (
          <Empty>Noch keine Sätze eingetragen.</Empty>
        )}

        <SectionTitle>Persönliche Rekorde</SectionTitle>
        <Card className="overflow-hidden">
          {records.map((r) => {
            const e = r.exercise
            const main =
              e.type === 'weight' || !r.reps
                ? r.weight && { text: `${fmtNum(r.weight.value)} ${weightUnit(e)} × ${r.weight.reps}`, ts: r.weight.ts }
                : { text: `${r.reps.value} Wdh`, ts: r.reps.ts }
            const extra =
              e.type === 'weight'
                ? r.volume && `Volumen ${fmtNum(r.volume.value)} kg (${shortDate(r.volume.ts)})`
                : r.weight && r.reps
                  ? `${fmtNum(r.weight.value)} ${weightUnit(e)} × ${r.weight.reps} (${shortDate(r.weight.ts)})`
                  : null
            return (
              <div key={e.id} className="flex items-center gap-3 border-b border-bg px-4 py-3 last:border-0">
                <div className="min-w-0 flex-1">
                  <div className="truncate">{e.name}</div>
                  {extra && <div className="truncate text-sm text-muted">{extra}</div>}
                </div>
                {main && (
                  <div className="text-right">
                    <div className="num text-xl font-semibold text-accent">{main.text}</div>
                    <div className="text-xs text-muted">{shortDate(main.ts)}</div>
                  </div>
                )}
              </div>
            )
          })}
        </Card>

        <SectionTitle>Workouts</SectionTitle>
        <Card className="flex flex-col gap-3 p-4">
          {counts.map((c) => (
            <div key={c.id}>
              <div className="mb-1 flex justify-between">
                <span>{c.name}</span>
                <span className="num text-lg font-semibold">{c.count}×</span>
              </div>
              <div className="h-2 rounded-full bg-raised">
                <div className="h-2 rounded-full bg-accent" style={{ width: `${(c.count / maxCount) * 100}%` }} />
              </div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}
