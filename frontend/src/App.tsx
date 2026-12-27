import { Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Login, RequireAuth, Settings } from '@/features/authentication/auth'
import { Programmes } from '@/features/programmes'
import { DayPage, Roadmap, Workspace } from '@/features/progress/pages'
import * as P from '@/pages'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<P.Dashboard />} />
          <Route path="programmes" element={<Programmes />} />
          <Route path="roadmap" element={<Roadmap />} />
          <Route path="days/:id" element={<DayPage />} />
          <Route path="days/:dayId/exercises/:id" element={<Workspace />} />
          <Route path="journal" element={<P.Journal />} />
          <Route path="analytics" element={<P.Analytics />} />
          <Route path="revision" element={<P.Revision />} />
          <Route path="achievements" element={<P.Achievements />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<P.NotFound />} />
        </Route>
      </Route>
    </Routes>
  )
}
