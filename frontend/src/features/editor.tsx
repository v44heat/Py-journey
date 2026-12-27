import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'

export type Field = [
  name: string,
  label: string,
  type?: 'number' | 'area' | 'list',
]
type Item = Record<string, unknown>

type Props = {
  label: string
  fields: Field[]
  path: string
  method: 'POST' | 'PATCH'
  item?: Item
  deletePath?: string
}

const input =
  'mt-1 w-full rounded-md border border-border bg-background px-3 py-2'

export function Editor({
  label,
  fields,
  path,
  method,
  item = {},
  deletePath,
}: Props) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const client = useQueryClient()
  const change = useMutation({
    mutationFn: ([url, verb, body]: [string, string, Item?]) =>
      api(url, verb, body),
    onSuccess: () => {
      setOpen(false)
      return client.invalidateQueries()
    },
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = Object.fromEntries(
      fields.map(([name, , type]) => {
        const value = String(form.get(name))
        if (type === 'number') return [name, Number(value)]
        if (type === 'list')
          return [
            name,
            value
              .split('\n')
              .map((v) => v.trim())
              .filter(Boolean),
          ]
        return [name, value]
      }),
    )
    change.mutate([path, method, body])
  }
  if (!open)
    return (
      <button
        className="mr-3 text-sm text-accent underline"
        onClick={() => {
          change.reset()
          setConfirming(false)
          setOpen(true)
        }}
      >
        {label}
      </button>
    )
  return (
    <form
      onSubmit={submit}
      aria-label={label}
      className="my-2 space-y-3 rounded-lg border border-border p-3"
    >
      <p className="font-medium">{label}</p>
      {fields.map(([name, text, type]) => {
        const value = item[name]
        const initial = Array.isArray(value)
          ? value.join('\n')
          : String(value ?? '')
        return (
          <label key={name} className="block text-sm">
            {text}
            {type === 'area' || type === 'list' ? (
              <textarea
                name={name}
                rows={3}
                defaultValue={initial}
                className={input}
              />
            ) : (
              <input
                name={name}
                type={type ?? 'text'}
                min={type ? 0 : undefined}
                required
                defaultValue={initial}
                className={input}
              />
            )}
          </label>
        )
      })}
      {change.error && (
        <p role="alert" className="text-sm text-error">
          {change.error.message}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={change.isPending}>
          Save
        </Button>
        <button type="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
        {deletePath && (
          <button
            type="button"
            className="ml-auto text-error"
            disabled={change.isPending}
            onClick={() =>
              confirming
                ? change.mutate([deletePath, 'DELETE'])
                : setConfirming(true)
            }
          >
            {confirming
              ? 'Confirm delete (includes everything inside)'
              : 'Delete'}
          </button>
        )}
      </div>
    </form>
  )
}
