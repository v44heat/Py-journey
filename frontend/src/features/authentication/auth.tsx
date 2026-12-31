import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, Outlet, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Page } from '@/components/shared/Page'
import { Button } from '@/components/ui/button'
import { DataSettings } from '@/features/tools'
import { api, ApiError, clearToken, login } from '@/lib/api'

const input = 'mt-1 w-full rounded-md border border-border bg-card px-3 py-2'

const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: () => api<{ username: string }>('/auth/me'),
  })

export function RequireAuth() {
  const me = useMe()
  if (me.isPending)
    return (
      <p className="p-6" role="status">
        Loading…
      </p>
    )
  if (me.error instanceof ApiError && me.error.status === 401)
    return <Navigate to="/login" replace />
  if (!me.data)
    return (
      <div className="space-y-3 p-6">
        <p role="alert">Can’t reach the server.</p>
        <Button onClick={() => me.refetch()}>Try again</Button>
      </div>
    )
  return <Outlet />
}

export function useSignOut() {
  const client = useQueryClient()
  const navigate = useNavigate()
  return () => {
    clearToken()
    client.clear()
    navigate('/login', { replace: true })
  }
}

const loginSchema = z.object({
  username: z.string().min(1, 'Enter your username').max(50),
  password: z.string().min(1, 'Enter your password').max(128),
})

export function Login() {
  const navigate = useNavigate()
  const client = useQueryClient()
  const [failure, setFailure] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  })
  const submit = handleSubmit(async (values) => {
    setFailure('')
    try {
      await login(values)
      client.removeQueries()
      navigate('/', { replace: true })
    } catch (error) {
      setFailure((error as Error).message)
    }
  })
  return (
    <main className="mx-auto max-w-sm p-6 pt-24">
      <h1 className="mb-6 text-2xl font-semibold">Sign in to PyJourney</h1>
      <form onSubmit={submit} noValidate className="space-y-4">
        <label className="block">
          Username
          <input
            className={input}
            autoComplete="username"
            {...register('username')}
          />
          <span className="text-sm text-error">{errors.username?.message}</span>
        </label>
        <label className="block">
          Password
          <input
            className={input}
            type="password"
            autoComplete="current-password"
            {...register('password')}
          />
          <span className="text-sm text-error">{errors.password?.message}</span>
        </label>
        {failure && (
          <p role="alert" className="text-sm text-error">
            {failure}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          Sign in
        </Button>
      </form>
    </main>
  )
}

const passwordSchema = z.object({
  current_password: z.string().min(1, 'Enter your current password').max(128),
  new_password: z.string().min(12, 'Use at least 12 characters').max(128),
})

export function Settings() {
  const signOut = useSignOut()
  const [failure, setFailure] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
  })
  const submit = handleSubmit(async (values) => {
    setFailure('')
    try {
      await api('/auth/password', 'POST', values)
      signOut()
    } catch (error) {
      setFailure((error as Error).message)
    }
  })
  return (
    <Page title="Settings">
      <form onSubmit={submit} noValidate className="max-w-sm space-y-4">
        <h2 className="text-lg font-medium">Change password</h2>
        <p className="text-sm text-muted">
          You’ll need to sign in again afterwards.
        </p>
        <label className="block">
          Current password
          <input
            className={input}
            type="password"
            autoComplete="current-password"
            {...register('current_password')}
          />
          <span className="text-sm text-error">
            {errors.current_password?.message}
          </span>
        </label>
        <label className="block">
          New password
          <input
            className={input}
            type="password"
            autoComplete="new-password"
            {...register('new_password')}
          />
          <span className="text-sm text-error">
            {errors.new_password?.message}
          </span>
        </label>
        {failure && (
          <p role="alert" className="text-sm text-error">
            {failure}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting}>
          Change password
        </Button>
      </form>
      <DataSettings />
    </Page>
  )
}
