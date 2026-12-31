import {
  BarChart3,
  BookOpen,
  LayoutDashboard,
  Library,
  LogOut,
  Map,
  Menu,
  Moon,
  RotateCcw,
  Search as SearchIcon,
  Settings,
  Sun,
  Timer,
  Trophy,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useSignOut } from '@/features/authentication/auth'
import { api } from '@/lib/api'
import { MilestoneNotice } from '@/features/milestones'
import { AppStatus } from '@/components/layout/AppStatus'
import { Shortcuts } from '@/features/tools'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'

const nav = [
  ['/', 'Dashboard', LayoutDashboard],
  ['/programmes', 'Programmes', Library],
  ['/roadmap', 'Roadmap', Map],
  ['/journal', 'Journal', BookOpen],
  ['/timer', 'Study timer', Timer],
  ['/search', 'Search', SearchIcon],
  ['/analytics', 'Analytics', BarChart3],
  ['/revision', 'Revision centre', RotateCcw],
  ['/achievements', 'Achievements', Trophy],
  ['/settings', 'Settings', Settings],
] as const

export function AppShell() {
  const [open, setOpen] = useState(false)
  const { dark, toggle } = useTheme()
  const signOut = useSignOut()
  const [error, setError] = useState('')
  const logout = () =>
    api('/auth/logout', 'POST').then(signOut, () =>
      setError('Sign-out failed. Try again.'),
    )
  return (
    <div className="min-h-screen md:grid md:grid-cols-[15rem_1fr] md:grid-rows-1">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-card focus:p-2"
      >
        Skip to content
      </a>
      <aside
        className={cn(
          'border-r border-border bg-sidebar p-4 md:sticky md:top-0 md:block md:h-screen',
          open ? 'block' : 'hidden',
        )}
      >
        <p className="mb-6 font-mono text-lg">PyJourney</p>
        <nav aria-label="Main" className="space-y-1">
          {nav.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm',
                  isActive
                    ? 'bg-primary text-white'
                    : 'text-muted hover:bg-card',
                )
              }
            >
              <Icon size={18} aria-hidden /> {label}
            </NavLink>
          ))}
        </nav>
        <Shortcuts />
        <button
          onClick={logout}
          className="mt-4 flex items-center gap-3 px-3 py-2 text-sm text-muted"
        >
          <LogOut size={18} aria-hidden /> Sign out
        </button>
        {error && (
          <p role="alert" className="px-3 text-sm text-error">
            {error}
          </p>
        )}
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <button
            className="md:hidden"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <span className="text-sm text-muted">
            Your learning. Your journey. Your progress.
          </span>
          <button
            onClick={toggle}
            aria-label={dark ? 'Use light theme' : 'Use dark theme'}
          >
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </header>
        <AppStatus />
        <main
          id="content"
          tabIndex={-1}
          className="mx-auto max-w-5xl p-4 md:p-8"
        >
          <Outlet />
          <MilestoneNotice />
        </main>
      </div>
    </div>
  )
}
