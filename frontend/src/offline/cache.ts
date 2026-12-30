import { clear, get, set } from 'idb-keyval'

// Copies of successful reads, for offline use. No tokens are ever stored here.
// Storage can be unavailable (private browsing), so every call tolerates failure.
export async function remember(path: string, data: unknown) {
  try {
    await set(path, data)
  } catch {
    /* no offline copy */
  }
}

export async function recall<T>(path: string) {
  try {
    return await get<T>(path)
  } catch {
    return undefined
  }
}

export async function forgetAll() {
  try {
    await clear()
  } catch {
    /* nothing stored */
  }
}
