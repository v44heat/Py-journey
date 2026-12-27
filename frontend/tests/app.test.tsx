import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../src/App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
const respond = (status: number) =>
  vi.stubGlobal(
    'fetch',
    async () => new Response('{"username":"owner"}', { status }),
  )
beforeEach(() => respond(200))
const open = (path: string) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )

test.each([
  ['/login', 'Sign in to PyJourney'],
  ['/', 'Dashboard'],
  ['/programmes', 'Programmes'],
  ['/roadmap', 'Challenge roadmap'],
  ['/days/7', 'Challenge day'],
  ['/journal', 'Learning journal'],
  ['/analytics', 'Analytics'],
  ['/revision', 'Revision centre'],
  ['/achievements', 'Achievements'],
  ['/settings', 'Settings'],
])('%s renders', async (path, heading) => {
  open(path)
  expect(await screen.findByRole('heading', { name: heading })).toBeTruthy()
})

test('theme toggles', async () => {
  open('/')
  fireEvent.click(await screen.findByLabelText('Use light theme'))
  expect(document.documentElement.classList.contains('dark')).toBe(false)
})

test('signed-out visitors are sent to sign-in', async () => {
  respond(401)
  open('/analytics')
  expect(
    await screen.findByRole('heading', { name: 'Sign in to PyJourney' }),
  ).toBeTruthy()
})

test('new programme form opens', async () => {
  open('/programmes')
  fireEvent.click(await screen.findByRole('button', { name: 'New programme' }))
  expect(screen.getByRole('form', { name: 'New programme' })).toBeTruthy()
})
