import type { ReactNode } from 'react'
export function Page({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
      {children}
    </>
  )
}
export function EmptyState({ message }: { message: string }) {
  return (
    <p className="rounded-lg border border-dashed border-border p-8 text-muted">
      {message}
    </p>
  )
}
