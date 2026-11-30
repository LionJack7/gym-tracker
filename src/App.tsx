import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import Home from './pages/Home'
import Training from './pages/Training'
import TrainingExercise from './pages/TrainingExercise'
import { ToastHost } from './components/Toast'
import History from './pages/History'
import HistoryDetail from './pages/HistoryDetail'
import Settings from './pages/Settings'
import Exercises from './pages/Exercises'
import ExerciseEdit from './pages/ExerciseEdit'
import Workouts from './pages/Workouts'
import WorkoutEdit from './pages/WorkoutEdit'

const Stats = lazy(() => import('./pages/Stats'))

export default function App() {
  return (
    <div className="mx-auto min-h-dvh max-w-md pb-nav">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/training" element={<Training />} />
        <Route path="/training/uebung/:exerciseId" element={<TrainingExercise />} />
        <Route path="/verlauf" element={<History />} />
        <Route path="/verlauf/:id" element={<HistoryDetail />} />
        <Route path="/statistiken" element={<Suspense fallback={null}><Stats /></Suspense>} />
        <Route path="/einstellungen" element={<Settings />} />
        <Route path="/einstellungen/uebungen" element={<Exercises />} />
        <Route path="/einstellungen/uebungen/:id" element={<ExerciseEdit />} />
        <Route path="/einstellungen/workouts" element={<Workouts />} />
        <Route path="/einstellungen/workouts/:id" element={<WorkoutEdit />} />
        <Route path="*" element={<Home />} />
      </Routes>
      <BottomNav />
      <ToastHost />
    </div>
  )
}
