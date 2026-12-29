import { EmptyState, Page } from '@/components/shared/Page'

const placeholder = (title: string, message: string) => () => (
  <Page title={title}>
    <EmptyState message={`Placeholder: ${message}`} />
  </Page>
)

export const NotFound = placeholder(
  'Page not found',
  'choose a page from the navigation.',
)
