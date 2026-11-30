import { NavLink, useLocation } from 'react-router-dom'
import { IconChart, IconDumbbell, IconHistory, IconSettings } from './Icons'

const items = [
  { to: '/', label: 'Training', icon: IconDumbbell, match: (p: string) => p === '/' || p.startsWith('/training') },
  { to: '/verlauf', label: 'Verlauf', icon: IconHistory, match: (p: string) => p.startsWith('/verlauf') },
  { to: '/statistiken', label: 'Statistiken', icon: IconChart, match: (p: string) => p.startsWith('/statistiken') },
  { to: '/einstellungen', label: 'Einstellungen', icon: IconSettings, match: (p: string) => p.startsWith('/einstellungen') },
]

export function BottomNav() {
  const { pathname } = useLocation()
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line/60 bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex h-16 max-w-md">
        {items.map(({ to, label, icon: Icon, match }) => {
          const active = match(pathname)
          return (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors ${
                  active ? 'text-accent' : 'text-muted'
                }`}
              >
                <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors ${active ? 'bg-accent-dim' : ''}`}>
                  <Icon size={22} />
                </span>
                {label}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
