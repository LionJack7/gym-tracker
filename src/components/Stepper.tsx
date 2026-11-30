import { IconMinus, IconPlus } from './Icons'
import { fmtNum, parseNum } from '../lib/format'

export function Stepper({
  label,
  value,
  onChange,
  step,
  integer,
  placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  step: number
  integer?: boolean
  placeholder?: string
}) {
  const bump = (dir: 1 | -1) => {
    const cur = parseNum(value) ?? 0
    let next = Math.max(0, Math.round((cur + dir * step) * 100) / 100)
    if (integer) next = Math.round(next)
    onChange(next === 0 && dir === -1 && !integer ? '' : fmtNum(next).replace(/\./g, ''))
  }
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-1 truncate px-1 text-center text-sm text-muted">{label}</div>
      <div className="flex items-center rounded-2xl bg-bg">
        <button type="button" aria-label={`${label} verringern`} onClick={() => bump(-1)} className="flex size-12 shrink-0 items-center justify-center rounded-xl text-ink active:bg-raised">
          <IconMinus />
        </button>
        <input
          type="text"
          inputMode={integer ? 'numeric' : 'decimal'}
          enterKeyHint="done"
          aria-label={label}
          placeholder={placeholder}
          value={value}
          onFocus={(e) => e.target.select()}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, ''))}
          className="num h-14 w-full min-w-0 bg-transparent text-center text-3xl font-semibold text-ink outline-none placeholder:text-line"
        />
        <button type="button" aria-label={`${label} erhöhen`} onClick={() => bump(1)} className="flex size-12 shrink-0 items-center justify-center rounded-xl text-ink active:bg-raised">
          <IconPlus />
        </button>
      </div>
    </div>
  )
}
