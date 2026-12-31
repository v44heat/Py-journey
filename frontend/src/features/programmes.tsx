import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { EmptyState, Page } from '@/components/shared/Page'
import { Editor, type Field } from '@/features/editor'
import { api } from '@/lib/api'

type Row = Record<string, unknown> & { id: number; title: string }
type Summary = Row & { duration_days: number; total_exercises: number }
type Exercise = Row & { description: string; exercise_number: number }
type Day = Row & { day_number: number; exercises: Exercise[] }
type Detail = Summary & {
  stages: (Row & { stage_number: number; days: Day[] })[]
}

const title: Field = ['title', 'Title']
const about: Field = ['description', 'Description', 'area']
const programmeFields: Field[] = [
  title,
  about,
  ['category', 'Category'],
  ['difficulty', 'Difficulty'],
  ['duration_days', 'Duration in days', 'number'],
]
const stageFields: Field[] = [
  title,
  ['stage_number', 'Stage number', 'number'],
  about,
]
const dayFields: Field[] = [
  title,
  ['day_number', 'Day number', 'number'],
  about,
]
const exerciseFields: Field[] = [
  title,
  ['exercise_number', 'Exercise number', 'number'],
  about,
  ['difficulty', 'Difficulty'],
  ['estimated_minutes', 'Estimated minutes', 'number'],
  ['concepts', 'Concepts (one per line)', 'list'],
  ['acceptance_criteria', 'Acceptance criteria (one per line)', 'list'],
  ['resources', 'Resource links (one per line)', 'list'],
]

async function download(p: Summary) {
  const data = await api(`/programmes/${p.id}/export`)
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  const link = Object.assign(document.createElement('a'), {
    href: url,
    download: `${p.slug}.json`,
  })
  link.click()
  URL.revokeObjectURL(url)
}

function Stages({ id }: { id: number }) {
  const { data, error } = useQuery({
    queryKey: ['programme', id],
    queryFn: () => api<Detail>(`/programmes/${id}`),
  })
  if (error) return <p role="alert">{error.message}</p>
  if (!data) return <p role="status">Loading…</p>
  return (
    <>
      <Editor
        label="Edit programme"
        fields={programmeFields}
        item={data}
        method="PATCH"
        path={`/programmes/${id}`}
        deletePath={`/programmes/${id}`}
      />
      <Editor
        label="Add stage"
        fields={stageFields}
        method="POST"
        path={`/programmes/${id}/stages`}
      />
      {data.stages.map((stage) => (
        <details
          key={stage.id}
          className="mt-2 rounded-lg border border-border bg-card p-3"
        >
          <summary className="cursor-pointer font-medium">
            {stage.stage_number}. {stage.title}
          </summary>
          <Editor
            label="Edit stage"
            fields={stageFields}
            item={stage}
            method="PATCH"
            path={`/stages/${stage.id}`}
            deletePath={`/stages/${stage.id}`}
          />
          <Editor
            label="Add day"
            fields={dayFields}
            method="POST"
            path={`/stages/${stage.id}/days`}
          />
          {stage.days.map((day) => (
            <section key={day.id} className="mt-3">
              <h3 className="font-mono text-sm text-accent">
                Day {day.day_number}
              </h3>
              <Editor
                label="Edit day"
                fields={dayFields}
                item={day}
                method="PATCH"
                path={`/days/${day.id}`}
                deletePath={`/days/${day.id}`}
              />
              <Editor
                label="Add exercise"
                fields={exerciseFields}
                method="POST"
                path={`/days/${day.id}/exercises`}
              />
              <ol className="list-decimal pl-5 text-sm">
                {day.exercises.map((e) => (
                  <li key={e.id}>
                    {e.description || e.title}{' '}
                    <Editor
                      label="Edit"
                      fields={exerciseFields}
                      item={e}
                      method="PATCH"
                      path={`/exercises/${e.id}`}
                      deletePath={`/exercises/${e.id}`}
                    />
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </details>
      ))}
    </>
  )
}

export function Programmes() {
  const { data, error } = useQuery({
    queryKey: ['programmes'],
    queryFn: () => api<Summary[]>('/programmes'),
  })
  const client = useQueryClient()
  const [problem, setProblem] = useState('')
  const importFile = async (file?: File) => {
    if (!file) return
    setProblem('')
    try {
      await api('/programmes/import', 'POST', JSON.parse(await file.text()))
      await client.invalidateQueries()
    } catch (e) {
      setProblem(`Import failed. ${(e as Error).message}`)
    }
  }
  return (
    <Page title="Programmes">
      <Editor
        label="New programme"
        method="POST"
        path="/programmes"
        fields={[
          ...programmeFields,
          ['slug', 'Short name (lowercase letters, numbers, hyphens)'],
        ]}
      />
      <label className="my-3 block text-sm">
        Import a programme (JSON)
        <input
          type="file"
          accept=".json,application/json"
          className="block"
          onChange={(e) => {
            void importFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </label>
      {problem && (
        <p role="alert" className="text-error">
          {problem}
        </p>
      )}
      {error && <p role="alert">{error.message}</p>}
      {Array.isArray(data) && data.length === 0 && (
        <EmptyState message="No programmes yet. In backend, run: python -m app.seed" />
      )}
      {Array.isArray(data) &&
        data.map((p) => (
          <section key={p.id} className="mb-6">
            <h2 className="text-lg font-semibold">{p.title}</h2>
            <p className="text-sm text-muted">
              {p.duration_days} days, {p.total_exercises} exercises
            </p>
            <button
              className="text-sm text-accent underline"
              onClick={() =>
                download(p).catch((e: Error) =>
                  setProblem(`Export failed. ${e.message}`),
                )
              }
            >
              Export JSON
            </button>
            <button
              className="ml-3 text-sm text-accent underline"
              onClick={() =>
                api(`/programmes/${p.id}/duplicate`, 'POST').then(
                  () => client.invalidateQueries(),
                  (e: Error) => setProblem(`Duplicate failed. ${e.message}`),
                )
              }
            >
              Duplicate
            </button>
            <Stages id={p.id} />
          </section>
        ))}
    </Page>
  )
}
