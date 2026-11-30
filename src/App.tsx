import { Route, Routes } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import Home from './pages/Home'
import History from './pages/History'
import Stats from './pages/Stats'
import Settings from './pages/Settings'

export default function App() {
  return (
    <div className="mx-auto min-h-dvh max-w-md pb-nav">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/verlauf" element={<History />} />
        <Route path="/statistiken" element={<Stats />} />
        <Route path="/einstellungen" element={<Settings />} />
        <Route path="*" element={<Home />} />
      </Routes>
      <BottomNav />
    </div>
  )
}
