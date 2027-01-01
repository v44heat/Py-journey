import { Component, type ReactNode } from 'react'

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="space-y-3 p-6">
        <p>Something went wrong on this page. Your saved data is safe.</p>
        <button
          className="underline"
          onClick={() => window.location.assign('/')}
        >
          Reload PyJourney
        </button>
      </div>
    )
  }
}
