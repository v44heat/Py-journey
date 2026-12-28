import { EmptyState, Page } from '@/components/shared/Page'

const placeholder = (title: string, message: string) => () => (
  <Page title={title}>
    <EmptyState message={`Placeholder: ${message}`} />
  </Page>
)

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
