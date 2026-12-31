import { Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Login, RequireAuth, Settings } from '@/features/authentication/auth'
import { Programmes } from '@/features/programmes'
import { DayPage, Roadmap, Workspace } from '@/features/progress/pages'
import { Journal } from '@/features/journal'
import { StudyTimer } from '@/features/timer'
import { Analytics, Dashboard } from '@/features/analytics'
import { Achievements, Revision } from '@/features/milestones'
import { Search } from '@/features/tools'
import * as P from '@/pages'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="programmes" element={<Programmes />} />
          <Route path="roadmap" element={<Roadmap />} />
          <Route path="days/:id" element={<DayPage />} />
          <Route path="days/:dayId/exercises/:id" element={<Workspace />} />
          <Route path="journal" element={<Journal />} />
          <Route path="timer" element={<StudyTimer />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="revision" element={<Revision />} />
          <Route path="achievements" element={<Achievements />} />
          <Route path="search" element={<Search />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<P.NotFound />} />
        </Route>
      </Route>
    </Routes>
  )
}
