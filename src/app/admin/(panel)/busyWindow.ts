'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'

/** What the window over the page says while a change is being made. */
export interface BusyWork {
  /** What is being done: "Saving the show…". */
  title: string
  /** What it is done to: the story's headline, the video's file… */
  detail?: string
  /** How much of an upload is sent, from 0 to 100; left out where that cannot be told. */
  progress?: number | null
}

interface Shown {
  work: BusyWork
  /** The page the finished work opens: the window stays up until it is on screen. */
  next: string | null
}

let shown: Shown | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((listener) => listener())

/**
 * The admin's one window over the page (BusyDialog), which BusyHost shows from the panel's layout,
 * so that it stays up while one page gives way to the next: even when the page under it is gone
 * (a story deleted from its own page). A form puts it up while its work runs (useBusyWindow); work
 * that ends by opening another page hands that page over (`land`), and the window goes once the
 * page is on screen.
 */
export const busyWindow = {
  /** Puts the window up, or changes what it says. */
  show(work: BusyWork) {
    shown = { work, next: shown?.next ?? null }
    tell()
  },
  /** The work is over, with no page to open: the window goes (not while a page it opens is on its way). */
  hide() {
    if (!shown || shown.next) return
    shown = null
    tell()
  },
  /** The work is done: `href` opens, and the window goes once it is on screen. */
  land(href: string) {
    shown = { work: shown?.work ?? { title: 'Opening the page…' }, next: href }
    tell()
  },
  /** For BusyHost: the page is on screen. */
  landed() {
    shown = null
    tell()
  },
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The window as it stands: null while there is none, and on the server. */
export function useShownBusyWindow(): Shown | null {
  return useSyncExternalStore(
    subscribe,
    () => shown,
    () => null,
  )
}

/**
 * Puts the window up while `work` is given, saying what it says, and takes it down when `work`
 * goes or the form does, unless the work ended by opening another page.
 */
export function useBusyWindow(work: BusyWork | null): void {
  const showing = useRef(false)
  const title = work?.title
  const detail = work?.detail
  const progress = work?.progress ?? null
  useEffect(() => {
    if (title !== undefined) {
      showing.current = true
      busyWindow.show({ title, detail, progress })
    } else if (showing.current) {
      showing.current = false
      busyWindow.hide()
    }
  }, [title, detail, progress])
  useEffect(
    () => () => {
      if (showing.current) busyWindow.hide()
    },
    [],
  )
}

/**
 * A form's server action that answers with the page to open next (see `landing` in ../actions.ts),
 * made to open that page with the window up until it is on screen. It runs to its end even when
 * the form is gone by then.
 */
export function landingAction<State extends { next?: string } | null>(action: (previous: State, form: FormData) => Promise<State>) {
  return async (previous: State, form: FormData): Promise<State> => {
    form.set('via', 'script')
    try {
      const result = await action(previous, form)
      if (result?.next) busyWindow.land(result.next)
      return result
    } catch (error) {
      busyWindow.hide()
      throw error
    }
  }
}
