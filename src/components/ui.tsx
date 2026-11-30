import { useEffect, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { IconBack } from './Icons'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink active:brightness-90 font-semibold',
  secondary: 'bg-raised text-ink active:bg-line',
  ghost: 'bg-transparent text-ink active:bg-raised',
  danger: 'bg-danger/15 text-danger active:bg-danger/25 font-semibold',
}

export function Button({
  variant = 'secondary',
  className = '',
  big,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; big?: boolean }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 transition-[filter,background-color,transform] active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100 ${
        big ? 'min-h-14 text-lg' : 'min-h-12 text-base'
      } ${variants[variant]} ${className}`}
      {...rest}
    />
  )
}

export function IconButton({ className = '', label, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-12 shrink-0 items-center justify-center rounded-xl text-ink active:bg-raised disabled:opacity-30 ${className}`}
      {...rest}
    />
  )
}

export function PageHeader({ title, back, right, sub }: { title: ReactNode; back?: boolean | string; right?: ReactNode; sub?: ReactNode }) {
  const nav = useNavigate()
  return (
    <header className="sticky top-0 z-20 flex min-h-16 items-center gap-1 bg-bg/95 px-2 pt-[env(safe-area-inset-top)] backdrop-blur">
      {back ? (
        <IconButton label="Zurück" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}>
          <IconBack />
        </IconButton>
      ) : (
        <div className="w-2" />
      )}
      <div className="min-w-0 flex-1 py-2">
        <h1 className="truncate font-display text-2xl font-semibold leading-tight">{title}</h1>
        {sub && <div className="truncate text-sm text-muted">{sub}</div>}
      </div>
      {right}
    </header>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade bg-black/60" onClick={onClose} />
      <div className="relative flex max-h-[85dvh] w-full max-w-md animate-sheet flex-col rounded-t-3xl bg-surface pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line" />
        {title && <h2 className="px-5 pt-3 pb-1 font-display text-2xl font-semibold">{title}</h2>}
        <div className="overflow-y-auto px-5 pt-2 pb-5">{children}</div>
      </div>
    </div>
  )
}

export function Confirm({
  open,
  title,
  text,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  text?: ReactNode
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {text && <p className="mb-5 text-muted">{text}</p>}
      <div className="flex flex-col gap-2">
        <Button
          big
          variant={danger ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirmLabel}
        </Button>
        <Button big variant="ghost" onClick={onClose}>
          Abbrechen
        </Button>
      </div>
    </Sheet>
  )
}

export function Card({ className = '', children, ...rest }: { className?: string; children: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`rounded-2xl bg-surface ${className}`} {...rest}>
      {children}
    </div>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mt-6 mb-2 flex items-center justify-between px-1">
      <h2 className="font-display text-lg font-semibold text-muted">{children}</h2>
      {right}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line px-5 py-10 text-center text-muted">{children}</div>
}

export function TextField({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">{label}</span>
      <input
        className="h-12 w-full rounded-xl border border-line bg-bg px-4 text-base text-ink outline-none focus:border-accent"
        {...rest}
      />
    </label>
  )
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-14 w-full items-center gap-4 rounded-xl bg-bg px-4 py-2 text-left"
    >
      <span className="flex-1">
        <span className="block">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-line'}`}>
        <span className={`absolute top-1 size-5 rounded-full bg-ink transition-transform ${checked ? 'translate-x-6 bg-accent-ink' : 'translate-x-1'}`} />
      </span>
    </button>
  )
}
