'use client'

import { useRouter } from 'next/navigation'
import { createContext, useContext, useTransition, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { BusyDialog } from './BusyDialog'

/**
 * A server action behind a button of the Stories page: it makes the change, then answers with the
 * page to show next (the list again, with a notice). Posted to without the page's script, it sends
 * the browser there itself (see landOn in ../actions.ts).
 */
export type PageAction = (form: FormData) => Promise<string>

const Working = createContext(false)

interface ActionFormProps {
  action: PageAction
  /** What the window over the page says while the action runs (see BusyDialog). */
  busy: { title: string; detail?: string }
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
 * A form around one button (Hide, Show, Undo, Delete…). Pressed, it puts a window over the page
 * that cannot be closed, runs the action, and opens the page the action answers with; the window
 * goes once that page is on screen.
 */
export function ActionForm({ action, busy, fields = {}, confirm, fallback, role, className, children }: ActionFormProps) {
  const router = useRouter()
  const [working, startTransition] = useTransition()

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (working || (confirm && !window.confirm(confirm))) return
    const form = new FormData()
    for (const [name, value] of Object.entries(fields)) form.set(name, value)
    form.set('via', 'script')
    // The change and the page after it, as one transition: `working`, and so the window, lasts until
    // that page is on screen. (A redirect from the action would end it first: Next fetches the page
    // it redirects to again, after the action is done.)
    startTransition(async () => {
      const next = await action(form)
      startTransition(() => router.push(next))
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
      {/* In the body: outside the form and the notice it may be. */}
      {working && createPortal(<BusyDialog title={busy.title} detail={busy.detail} />, document.body)}
    </form>
  )
}

/** The button of an ActionForm. It cannot be pressed again while the action runs. */
export function ActionButton({ children, label, title, className }: { children: ReactNode; label?: string; title?: string; className?: string }) {
  const working = useContext(Working)
  return (
    <button type="submit" disabled={working} aria-label={label} title={title} className={className}>
      {children}
    </button>
  )
}
