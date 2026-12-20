import { useEffect, useState } from 'react'

/**
 * Appearance: follow the phone (System) or force Light/Dark.
 * Stored in localStorage (a device preference, not part of backups) so index.html can apply it
 * before the first paint — no white flash when opening in dark mode.
 */
export type ThemePref = 'system' | 'light' | 'dark'

const KEY = 'arus-theme'
const BG = { light: '#F4F7F8', dark: '#071A21' }
const dark = window.matchMedia('(prefers-color-scheme: dark)')

export function getThemePref(): ThemePref {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

export function resolvedTheme(pref = getThemePref()): 'light' | 'dark' {
  return pref === 'system' ? (dark.matches ? 'dark' : 'light') : pref
}

export function applyTheme() {
  const t = resolvedTheme()
  document.documentElement.classList.toggle('dark', t === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BG[t])
  window.dispatchEvent(new Event('arus-theme'))
}

export function setThemePref(p: ThemePref) {
  localStorage.setItem(KEY, p)
  applyTheme()
}

/** Keep in sync with the phone's setting and with other windows (desktop phone frame ↔ app). */
export function watchTheme() {
  applyTheme()
  dark.addEventListener('change', applyTheme)
  window.addEventListener('storage', (e) => e.key === KEY && applyTheme())
}

export function useThemePref(): [ThemePref, (p: ThemePref) => void] {
  const [pref, setPref] = useState(getThemePref)
  return [
    pref,
    (p) => {
      setPref(p)
      setThemePref(p)
    },
  ]
}

/** Re-render when the resolved theme changes (charts reading computed colors). */
export function useResolvedTheme(): 'light' | 'dark' {
  const [t, setT] = useState(() => resolvedTheme())
  useEffect(() => {
    const on = () => setT(resolvedTheme())
    window.addEventListener('arus-theme', on)
    return () => window.removeEventListener('arus-theme', on)
  }, [])
  return t
}
