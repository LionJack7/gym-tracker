import { useSyncExternalStore } from 'react'
import { IconTrophy } from './Icons'

interface ToastData {
  id: number
  title: string
  text?: string
}

let current: ToastData | null = null
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function showRecord(title: string, text?: string): void {
  current = { id: nextId++, title, text }
  clearTimeout(timer)
  timer = setTimeout(() => {
    current = null
    emit()
  }, 2700)
  emit()
  navigator.vibrate?.([30, 40, 60])
}

export function ToastHost() {
  const t = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
  if (!t) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] mx-auto max-w-md px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]" role="status" aria-live="polite">
      <div key={t.id} className="flex animate-toast items-center gap-3 rounded-2xl bg-accent px-4 py-3 text-accent-ink shadow-xl shadow-black/50">
        <span className="flex size-10 animate-pop items-center justify-center rounded-full bg-accent-ink text-accent">
          <IconTrophy size={22} />
        </span>
        <div>
          <div className="font-display text-xl font-bold leading-tight">{t.title}</div>
          {t.text && <div className="text-sm font-medium">{t.text}</div>}
        </div>
      </div>
    </div>
  )
}
