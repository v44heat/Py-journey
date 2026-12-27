import { EmptyState, Page } from '@/components/shared/Page'

const placeholder = (title: string, message: string) => () => (
  <Page title={title}>
    <EmptyState message={`Placeholder: ${message}`} />
  </Page>
)

export const Dashboard = placeholder(
  'Dashboard',
  'statistics arrive in Phase 06. Your progress is on the Roadmap.',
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
