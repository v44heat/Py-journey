import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, test } from 'vitest'
import App from '../src/App'

afterEach(cleanup)
const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

test.each([
  ['/login', 'Sign in to PyJourney'],
  ['/', 'Dashboard'],
  ['/programmes', 'Programmes'],
  ['/roadmap', 'Challenge roadmap'],
  ['/roadmap/7', 'Day 7'],
  ['/journal', 'Learning journal'],
  ['/analytics', 'Analytics'],
  ['/revision', 'Revision centre'],
  ['/achievements', 'Achievements'],
  ['/settings', 'Settings'],
])('%s renders', (path, heading) => {
  open(path)
  expect(screen.getByRole('heading', { name: heading })).toBeTruthy()
})

test('theme toggles', () => {
  open('/')
  fireEvent.click(screen.getByLabelText('Use light theme'))
  expect(document.documentElement.classList.contains('dark')).toBe(false)
})
