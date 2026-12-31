import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EmptyState, Page } from '@/components/shared/Page'
import { Button } from '@/components/ui/button'
import { input, useProgrammes } from '@/features/journal'
import { api } from '@/lib/api'
import { toCsv } from '@/utils/csv'

type Hit = {
  id: number
  day_id: number
  day_number: number
  title: string
  programme: string
  status: string
}

export function Search() {
  const [filter, setFilter] = useState({
    q: '',
    programme_id: '',
    difficulty: '',
    status: '',
    start: '',
    end: '',
  })
  const programmes = useProgrammes()
  const query = new URLSearchParams(
    Object.entries(filter).filter(([, v]) => v),
  ).toString()
  const { data, error } = useQuery({
    queryKey: ['search', query],
    queryFn: () => api<Hit[]>(`/search?${query}`),
  })
  const set = (key: string, value: string) =>
    setFilter({ ...filter, [key]: value })
  const select = (
    key: 'programme_id' | 'difficulty' | 'status',
    label: string,
    options: [string, string][],
  ) => (
    <label className="text-sm">
      {label}
      <select
        className={input}
        value={filter[key]}
        onChange={(e) => set(key, e.target.value)}
      >
        <option value="">All</option>
        {options.map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
    </label>
  )
  const same = (values: string[]) => values.map((v): [string, string] => [v, v])
  return (
    <Page title="Search">
      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        <label className="text-sm sm:col-span-3">
          Search exercises and your notes
          <input
            autoFocus
            type="search"
            className={input}
            value={filter.q}
            onChange={(e) => set('q', e.target.value)}
          />
        </label>
        {select(
          'programme_id',
          'Programme',
          programmes.map((p) => [String(p.id), p.title]),
        )}
        {select(
          'difficulty',
          'Difficulty',
          same([
            'Beginner',
            'Beginner → Intermediate',
            'Intermediate',
            'Intermediate → Advanced',
            'Advanced',
            'Advanced → Expert',
          ]),
        )}
        {select('status', 'Status', [
          ['NOT_STARTED', 'Not started'],
          ['IN_PROGRESS', 'In progress'],
          ['COMPLETED', 'Completed'],
          ['NEEDS_REVISION', 'Needs revision'],
        ])}
        {(['start', 'end'] as const).map((k) => (
          <label key={k} className="text-sm">
            {k === 'start' ? 'Completed from' : 'Completed to'}
            <input
              type="date"
              className={input}
              value={filter[k]}
              onChange={(e) => set(k, e.target.value)}
            />
          </label>
        ))}
      </div>
      {error && <p role="alert">{error.message}</p>}
      {Array.isArray(data) && !data.length && (
        <EmptyState message="No exercises match." />
      )}
      {Array.isArray(data) &&
        data.map((h) => (
          <Link
            key={h.id}
            to={`/days/${h.day_id}/exercises/${h.id}`}
            className="block border-b border-border py-2 text-sm"
          >
            <span className="underline">{h.title}</span>
            <span className="block text-muted">
              {h.programme}, day {h.day_number}
            </span>
          </Link>
        ))}
      {data?.length === 100 && (
        <p className="text-sm text-muted">
          Showing the first 100. Add filters to narrow the list.
        </p>
      )}
    </Page>
  )
}

function save(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  Object.assign(document.createElement('a'), {
    href: url,
    download: name,
  }).click()
  URL.revokeObjectURL(url)
}

type Backup = {
  programmes: {
    content: { title: string }
    progress: object[]
    journal: object[]
    sessions: object[]
  }[]
}

export function DataSettings() {
  const client = useQueryClient()
  const [message, setMessage] = useState('')
  const prefs = useQuery({
    queryKey: ['settings'],
    queryFn: () => api<{ notifications_enabled: boolean }>('/settings'),
  })
  const run = useMutation({
    mutationFn: (task: () => Promise<string>) => task(),
    onMutate: () => setMessage(''),
    onSuccess: (text) => {
      setMessage(text)
      return client.invalidateQueries()
    },
  })
  const exportCsv = (kind: 'progress' | 'journal' | 'sessions') =>
    run.mutate(async () => {
      const data = await api<Backup>('/backup')
      const rows = data.programmes.flatMap((p) =>
        p[kind].map((r) => ({ programme: p.content.title, ...r })),
      )
      if (!rows.length) return 'Nothing to export yet.'
      save(`${kind}.csv`, toCsv(rows), 'text/csv')
      return 'Exported.'
    })
  return (
    <div className="mt-8 max-w-sm space-y-4">
      <h2 className="text-lg font-medium">Notifications</h2>
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={!!prefs.data?.notifications_enabled}
          onChange={(e) => {
            const on = e.target.checked
            run.mutate(async () => {
              if (
                on &&
                (!('Notification' in window) ||
                  (await Notification.requestPermission()) !== 'granted')
              )
                throw new Error('This browser has not allowed notifications.')
              await api('/settings', 'PUT', { notifications_enabled: on })
              return 'Preference saved.'
            })
          }}
        />
        Notify me when a study timer finishes
      </label>
      <h2 className="text-lg font-medium">Backup and export</h2>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() =>
            run.mutate(async () => {
              save(
                'pyjourney-backup.json',
                JSON.stringify(await api('/backup')),
                'application/json',
              )
              return 'Backup downloaded.'
            })
          }
        >
          Download backup
        </Button>
        {(['progress', 'journal', 'sessions'] as const).map((k) => (
          <button
            key={k}
            className="text-sm underline"
            onClick={() => exportCsv(k)}
          >
            {k} CSV
          </button>
        ))}
      </div>
      <label className="block text-sm">
        Restore a backup (adds missing programmes, changes nothing else)
        <input
          type="file"
          accept=".json"
          className="block"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file)
              run.mutate(async () => {
                const r = await api<{ restored: string[]; skipped: string[] }>(
                  '/restore',
                  'POST',
                  JSON.parse(await file.text()),
                )
                return `Restored ${r.restored.length}, skipped ${r.skipped.length} already present.`
              })
          }}
        />
      </label>
      {run.error && (
        <p role="alert" className="text-error">
          {run.error.message}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  )
}

const keys: Record<string, string> = {
  '/': '/search',
  r: '/roadmap',
  t: '/timer',
  j: '/journal',
}

export function Shortcuts() {
  const navigate = useNavigate()
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest(
        'input, textarea, select, [contenteditable]',
      )
      if (typing || e.ctrlKey || e.metaKey || e.altKey || !keys[e.key]) return
      e.preventDefault()
      navigate(keys[e.key])
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [navigate])
  return (
    <p className="mt-8 hidden text-xs text-muted md:block">
      Shortcuts: / search, r roadmap, t timer, j journal
    </p>
  )
}
