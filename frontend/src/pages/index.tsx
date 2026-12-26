import { useParams } from 'react-router-dom'
import { DayGrid } from '@/components/shared/DayGrid'
import { EmptyState, Page } from '@/components/shared/Page'

const placeholder = (title: string, message: string) => () => (
  <Page title={title}>
    <EmptyState message={`Placeholder: ${message}`} />
  </Page>
)

export const Dashboard = () => (
  <Page title="Dashboard">
    <p className="mb-4 text-muted">
      Placeholder roadmap. Progress is not tracked yet.
    </p>
    <DayGrid />
  </Page>
)
export const Roadmap = () => (
  <Page title="Challenge roadmap">
    <DayGrid />
  </Page>
)
export const Challenge = () => (
  <Page title={`Day ${useParams().day}`}>
    <EmptyState message="Placeholder: this day's exercises arrive in Phase 03." />
  </Page>
)
export const Programmes = placeholder(
  'Programmes',
  'your learning programmes will be listed here.',
)
export const Journal = placeholder(
  'Learning journal',
  'journal entries arrive in Phase 05.',
)
export const Analytics = placeholder('Analytics', 'charts arrive in Phase 06.')
export const Revision = placeholder(
  'Revision centre',
  'exercises to revise arrive in Phase 07.',
)
export const Achievements = placeholder(
  'Achievements',
  'milestones arrive in Phase 07.',
)
export const NotFound = placeholder(
  'Page not found',
  'choose a page from the navigation.',
)
