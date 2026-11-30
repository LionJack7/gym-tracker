import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtDate, fmtNum } from '../lib/format'
import type { HeatDay } from '../lib/stats'

const AXIS = { stroke: 'var(--color-muted)', fontSize: 12, tickLine: false, axisLine: false } as const

function TipBox({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-bg px-3 py-2 shadow-lg shadow-black/40">
      <div className="text-xs text-muted">{title}</div>
      <div className="num text-lg font-semibold text-ink">{children}</div>
    </div>
  )
}

export function WeeklyBars({ data, goal }: { data: { label: string; count: number; start: number }[]; goal: number }) {
  const max = Math.max(goal, ...data.map((d) => d.count))
  return (
    <ResponsiveContainer width="100%" height={190}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -28 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke="var(--color-line)" strokeOpacity={0.5} />
        <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" tickFormatter={(v: string) => v.replace('KW ', '')} />
        <YAxis {...AXIS} allowDecimals={false} domain={[0, max]} />
        {goal > 0 && <ReferenceLine y={goal} stroke="var(--color-accent)" strokeDasharray="4 4" strokeOpacity={0.6} />}
        <Tooltip
          cursor={{ fill: 'var(--color-raised)', opacity: 0.6 }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const d = payload[0].payload as { label: string; count: number; start: number }
            return (
              <TipBox title={`${d.label}, ab ${fmtDate(d.start, { day: 'numeric', month: 'short' })}`}>
                {d.count} {d.count === 1 ? 'Training' : 'Trainings'}
              </TipBox>
            )
          }}
        />
        <Bar dataKey="count" fill="var(--color-accent)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function ProgressLine({ data, unit }: { data: { ts: number; value: number }[]; unit: string }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: -16 }}>
        <CartesianGrid vertical={false} stroke="var(--color-line)" strokeOpacity={0.5} />
        <XAxis
          dataKey="ts"
          type="number"
          scale="time"
          domain={['dataMin', 'dataMax']}
          {...AXIS}
          tickFormatter={(v: number) => fmtDate(v, { day: 'numeric', month: 'numeric' })}
          minTickGap={24}
        />
        <YAxis {...AXIS} domain={['auto', 'auto']} tickFormatter={(v: number) => fmtNum(v)} width={56} />
        <Tooltip
          cursor={{ stroke: 'var(--color-muted)', strokeDasharray: '3 3' }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const d = payload[0].payload as { ts: number; value: number }
            return (
              <TipBox title={fmtDate(d.ts, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}>
                {fmtNum(d.value)} {unit}
              </TipBox>
            )
          }}
        />
        <Line
          type="linear"
          dataKey="value"
          stroke="var(--color-accent)"
          strokeWidth={2}
          dot={{ r: 4, fill: 'var(--color-accent)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
          activeDot={{ r: 6, fill: 'var(--color-accent)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export function Heatmap({ cols }: { cols: HeatDay[][] }) {
  const [sel, setSel] = useState<HeatDay | null>(null)
  const months: { i: number; label: string }[] = []
  cols.forEach((c, i) => {
    const m = new Date(c[0].ts).getMonth()
    const prev = i > 0 ? new Date(cols[i - 1][0].ts).getMonth() : -1
    if (m !== prev) months.push({ i, label: fmtDate(c[0].ts, { month: 'short' }) })
  })
  return (
    <div>
      <div className="flex gap-1.5">
        <div className="grid shrink-0 grid-rows-[1rem_repeat(7,1fr)] gap-[3px] text-[10px] leading-none text-muted">
          <span />
          {DAYS.map((d, i) => (
            <span key={d} className="flex items-center">
              {i % 2 === 0 ? d : ''}
            </span>
          ))}
        </div>
        <div className="grid flex-1 gap-[3px]" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
          {cols.map((col, i) => (
            <div key={col[0].key} className="grid grid-rows-[1rem_repeat(7,auto)] gap-[3px]">
              <span className="overflow-visible text-[10px] leading-none whitespace-nowrap text-muted">{months.find((m) => m.i === i)?.label ?? ''}</span>
              {col.map((d) => {
                const n = d.sessions.length
                const isSel = sel?.key === d.key
                return (
                  <button
                    key={d.key}
                    type="button"
                    disabled={d.future}
                    aria-label={`${fmtDate(d.ts, { weekday: 'long', day: 'numeric', month: 'long' })}: ${n ? d.sessions.map((s) => s.workoutName).join(', ') : 'kein Training'}`}
                    onClick={() => setSel(isSel ? null : d)}
                    className={`aspect-square w-full rounded-[3px] ${
                      d.future ? 'bg-transparent' : n >= 2 ? 'bg-accent' : n === 1 ? 'bg-accent/70' : 'bg-raised'
                    } ${isSel ? 'ring-2 ring-ink' : ''}`}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 min-h-6 text-sm">
        {sel ? (
          <span>
            <span className="text-muted">{fmtDate(sel.ts, { weekday: 'short', day: 'numeric', month: 'short' })}: </span>
            {sel.sessions.length ? sel.sessions.map((s) => s.workoutName).join(', ') : 'kein Training'}
          </span>
        ) : (
          <span className="text-muted">Tippe auf einen Tag für Details.</span>
        )}
      </div>
    </div>
  )
}
