import { PageHeader, Card } from '../components/ui'
import { useExercises, useWorkouts } from '../db/hooks'

export default function Home() {
  const workouts = useWorkouts()
  const exercises = useExercises()
  return (
    <div className="px-4">
      <PageHeader title="Training" />
      <p className="text-muted">{exercises?.length ?? 0} Übungen</p>
      <div className="mt-4 flex flex-col gap-3">
        {workouts?.map((w) => (
          <Card key={w.id} className="p-4">
            <div className="font-display text-2xl">{w.name}</div>
            <div className="text-sm text-muted">{w.exerciseIds.length} Übungen</div>
          </Card>
        ))}
      </div>
    </div>
  )
}
