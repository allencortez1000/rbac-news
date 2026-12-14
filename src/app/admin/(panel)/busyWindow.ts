'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { Notice } from '../NoticeDialog'

/** What the window over the page says while a change is being made. */
export interface BusyWork {
  /** What is being done: "Saving the show…". */
  title: string
  /** What it is done to: the story's headline, the video's file… */
  detail?: string
  /** How much of an upload is sent, from 0 to 100; left out where that cannot be told. */
  progress?: number | null
}

export interface Shown {
  /** The work being done: while there is some, the window says so, and nothing closes it. */
  work: BusyWork | null
  /** The page the finished work opens: the window stays up until it is on screen. */
  next: string | null
  /** What was done, or what could not be, once the work is over: up until it is closed. */
  notice: Notice | null
  /** Counts the notices, so that each opens a window of its own. */
  told: number
}

const NOTHING: Shown = { work: null, next: null, notice: null, told: 0 }
let shown = NOTHING
// What had the keyboard when the window came up (the button pressed), for it to have it back.
let before: HTMLElement | null = null
const listeners = new Set<() => void>()
const change = (next: Partial<Shown>) => {
  shown = { ...shown, ...next }
  listeners.forEach((listener) => listener())
}
const remember = () => {
  if (shown.work || shown.notice) return
  const active = document.activeElement
  before = active instanceof HTMLElement && active !== document.body ? active : null
}

/**
 * The admin's one window over the page (BusyDialog, then NoticeDialog), which BusyHost shows from
 * the panel's layout, so that it stays up while one page gives way to the next: even when the page
 * under it is gone (a story deleted from its own page). A form puts it up while its work runs
 * (useBusyWindow); work that ends by opening another page hands that page over (`land`), and the
 * window goes once the page is on screen. What was done, or what could not be (`say`), then shows
 * in it until it is closed.
 */
export const busyWindow = {
  /** Puts the window up, or changes what it says; a notice still up goes. */
  show(work: BusyWork) {
    remember()
    change({ work, notice: null })
  },
  /** The work is over, with no page to open: the window goes (not while a page it opens is on its way), unless it has something to say. */
  hide() {
    if (!shown.work || shown.next) return
    change({ work: null })
  },
  /** The work is done: `href` opens, and the window goes once it is on screen. */
  land(href: string) {
    change({ work: shown.work ?? { title: 'Opening the page…' }, next: href })
  },
  /** For BusyHost: the page is on screen. */
  landed() {
    change({ work: null, next: null })
  },
  /** Says what was done, or what could not be: shown once the work is over, until closed. */
  say(notice: Notice) {
    remember()
    change({ notice, told: shown.told + 1 })
  },
  /**
   * For BusyHost: `notice` was closed. The keyboard goes to the field it names, or back to what had
   * it before the window came up.
   */
  closed(notice: Notice) {
    if (shown.notice !== notice) return
    change({ notice: null })
    const field = notice.field ? document.getElementById(notice.field) : null
    const back = field ?? (before?.isConnected ? before : null)
    before = null
    back?.focus()
  },
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The window as it stands: nothing on the server. */
export function useShownBusyWindow(): Shown {
  return useSyncExternalStore(
    subscribe,
    () => shown,
    () => NOTHING,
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
