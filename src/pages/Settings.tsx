import { Link } from 'react-router-dom'
import { Card, PageHeader, SectionTitle } from '../components/ui'
import { IconChevronRight } from '../components/Icons'
import { useExercises, useWorkouts } from '../db/hooks'
import { SyncSettings } from '../components/SyncSettings'
import { BackupSettings } from '../components/BackupSettings'
import { SYNC_ENABLED } from '../lib/config'

function Row({ to, title, sub }: { to: string; title: string; sub?: string }) {
  return (
    <Link to={to} className="flex min-h-16 items-center gap-3 border-b border-bg px-4 py-2 last:border-0 active:bg-raised">
      <span className="flex-1">
        <span className="block">{title}</span>
        {sub && <span className="block text-sm text-muted">{sub}</span>}
      </span>
      <IconChevronRight className="text-muted" size={20} />
    </Link>
  )
}

export default function Settings() {
  const exercises = useExercises()
  const workouts = useWorkouts()
  return (
    <div>
      <PageHeader title="Einstellungen" />
      <div className="px-4 pb-6">
        <SectionTitle>Training</SectionTitle>
        <Card className="overflow-hidden">
          <Row to="/einstellungen/workouts" title="Workouts" sub={`${workouts?.length ?? 0} Workouts`} />
          <Row to="/einstellungen/uebungen" title="Übungen" sub={`${exercises?.length ?? 0} Übungen`} />
        </Card>
        {SYNC_ENABLED && <SyncSettings />}
        <BackupSettings />
      </div>
    </div>
  )
}
