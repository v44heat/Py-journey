import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { SyncStatus } from '@/components/layout/SyncStatus'

type InstallEvent = Event & { prompt: () => Promise<void> }

export function AppStatus() {
  const [online, setOnline] = useState(navigator.onLine)
  const [install, setInstall] = useState<InstallEvent | null>(null)
  const client = useQueryClient()
  useEffect(() => {
    const up = () => {
      setOnline(true)
      void client.invalidateQueries()
    }
    const down = () => setOnline(false)
    const offer = (e: Event) => {
      e.preventDefault()
      setInstall(e as InstallEvent)
    }
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    window.addEventListener('beforeinstallprompt', offer)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
      window.removeEventListener('beforeinstallprompt', offer)
    }
  }, [client])
  return (
    <>
      <SyncStatus />
      {!online && (
        <p role="status" className="bg-warning/20 px-4 py-2 text-sm">
          You’re offline. Pages you’ve opened are readable. Progress and new
          journal entries sync later.
        </p>
      )}
      {install && (
        <p className="px-4 py-2 text-sm">
          <button
            className="underline"
            onClick={() => void install.prompt().then(() => setInstall(null))}
          >
            Install PyJourney
          </button>
        </p>
      )}
    </>
  )
}
