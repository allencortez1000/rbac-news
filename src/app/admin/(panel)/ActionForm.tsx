'use client'

import { createContext, useContext, useTransition, type FormEvent, type ReactNode } from 'react'
import { busyWindow, type BusyWork } from './busyWindow'

/**
 * A server action behind a button of a list (the Stories page, the advertisers' videos): it makes
 * the change, then answers with the page to show next (the list again, with a notice). Posted to
 * without the page's script, it sends the browser there itself (see landOn in ../actions.ts).
 */
export type PageAction = (form: FormData) => Promise<string>

const Working = createContext(false)

interface ActionFormProps {
  action: PageAction
  /** What the window over the page says while the action runs (see BusyDialog). */
  busy: BusyWork
  /** What the action is sent. */
  fields?: Record<string, string>
  /** A question to answer OK to first. */
  confirm?: string
  /**
   * For an action that must ask first: where its button goes without the page's script, which is
   * what asks. Without this, the button then posts the form to the action, as a plain form would.
   */
  fallback?: string
  role?: string
  className?: string
  children: ReactNode
}

/**
 * A form around one button (Hide, Show, Undo, Delete, ↑, ↓…). Pressed, it puts up the window over
 * the page, which cannot be closed, runs the action, and opens the page the action answers with;
 * the window goes once that page is on screen (BusyHost).
 */
export function ActionForm({ action, busy, fields = {}, confirm, fallback, role, className, children }: ActionFormProps) {
  const [working, startTransition] = useTransition()

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (working || (confirm && !window.confirm(confirm))) return
    const form = new FormData()
    for (const [name, value] of Object.entries(fields)) form.set(name, value)
    form.set('via', 'script')
    // The action answers with the page to open, rather than redirecting there: a redirect ends the
    // action first, and Next then fetches that page again, with nothing over the page meanwhile.
    busyWindow.show(busy)
    startTransition(async () => {
      try {
        busyWindow.land(await action(form))
      } catch (error) {
        busyWindow.hide()
        throw error
      }
    })
  }

  return (
    <form
      // Without the page's script: the fallback page, or a plain post to the action. (React's types
      // want a form action that answers nothing; posted to, this one redirects instead of answering.)
      action={fallback ?? (action as unknown as (form: FormData) => Promise<void>)}
      method={fallback ? 'get' : undefined}
      onSubmit={onSubmit}
      role={role}
      className={className}
    >
      {!fallback && Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <Working.Provider value={working}>{children}</Working.Provider>
    </form>
  )
}

/** The button of an ActionForm. It cannot be pressed again while the action runs. */
export function ActionButton({ children, label, title, disabled = false, className }: { children: ReactNode; label?: string; title?: string; disabled?: boolean; className?: string }) {
  const working = useContext(Working)
  return (
    <button type="submit" disabled={working || disabled} aria-label={label} title={title} className={className}>
      {children}
    </button>
  )
}
