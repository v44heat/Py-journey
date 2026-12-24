import { useEffect, useState } from 'react'
const read = () => {
  try {
    return localStorage.getItem('theme') !== 'light'
  } catch {
    return true
  }
}
export function useTheme() {
  const [dark, setDark] = useState(read)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light')
    } catch {
      /* lasts for this visit only */
    }
  }, [dark])
  return { dark, toggle: () => setDark((d) => !d) }
}
