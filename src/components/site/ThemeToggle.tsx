'use client'

import { useLayoutEffect, useSyncExternalStore } from 'react'
import { THEME_KEY } from './theme-script'

type Theme = 'light' | 'dark'

const listeners = new Set<() => void>()
const currentTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
const serverTheme = (): Theme => 'light'

function chosenTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function applyTheme(theme: Theme) {
  if (currentTheme() === theme) return
  document.documentElement.dataset.theme = theme
  listeners.forEach((listener) => listener())
}

const systemQuery = () => matchMedia('(prefers-color-scheme: dark)')
/** The theme chosen with the lightbulb (here or in another tab), or else the system's. */
const syncTheme = () => applyTheme(chosenTheme() ?? (systemQuery().matches ? 'dark' : 'light'))

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Until a theme is chosen, the page follows the system's as it changes; a theme chosen in
  // another tab comes to this one too.
  const system = systemQuery()
  const fromAnotherTab = (event: StorageEvent) => {
    if (event.key === THEME_KEY || event.key === null) syncTheme()
  }
  system.addEventListener('change', syncTheme)
  window.addEventListener('storage', fromAnotherTab)
  return () => {
    listeners.delete(listener)
    system.removeEventListener('change', syncTheme)
    window.removeEventListener('storage', fromAnotherTab)
  }
}

function BulbIcon({ lit }: { lit: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5.5a5.5 5.5 0 0 0-3.2 10c.5.4.7 1 .7 1.6v.4h5v-.4c0-.6.2-1.2.7-1.6a5.5 5.5 0 0 0-3.2-10z" />
      <path d="M10 21h4" />
      {lit && <path d="M12 1.5V3M5.3 4.3l1 1M18.7 4.3l-1 1M2.5 11H4M20 11h1.5" />}
    </svg>
  )
}

/**
 * The lightbulb that switches the site between its light and dark themes (the head's review, R14).
 * It starts from the theme on <html> (./theme-script.ts) and keeps the choice for the next visit.
 * With `labelled`, it is a row with its name and On or Off, for the phone menu.
 */
export function ThemeToggle({ className, labelled = false }: { className?: string; labelled?: boolean }) {
  const theme = useSyncExternalStore(subscribe, currentTheme, serverTheme)
  // Before the first paint: the 404 pages never ran the theme script (see ./theme-script.ts), and
  // the system or another tab may have changed the theme since the script ran.
  useLayoutEffect(syncTheme, [])
  const dark = theme === 'dark'
  const toggle = () => {
    const next: Theme = dark ? 'light' : 'dark'
    applyTheme(next)
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {
      // Private windows may refuse: the theme still changes for this page.
    }
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={labelled ? undefined : 'Dark theme'}
      title={dark ? 'Switch to the light theme' : 'Switch to the dark theme'}
      data-theme-toggle=""
      className={className}
    >
      <BulbIcon lit={!dark} />
      {labelled && (
        <>
          <span>Dark theme</span>
          <span aria-hidden="true" className="mono ml-auto text-[12px] uppercase tracking-[0.14em] text-night-soft">
            {dark ? 'On' : 'Off'}
          </span>
        </>
      )}
    </button>
  )
}
