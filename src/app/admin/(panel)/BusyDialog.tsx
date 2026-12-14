'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, useTransition } from 'react'
import { NoticeDialog } from '../NoticeDialog'
import { busyWindow, useShownBusyWindow, type BusyWork } from './busyWindow'

/**
 * A window over the page while a change is being made (a save, an upload, a delete…), with a
 * moving bar, or with the upload's progress: up for as long as it is on the page (see BusyHost).
 * It cannot be closed: it has no close button, Esc and a click beside it do nothing, and the page
 * under it cannot be used. Meanwhile, closing or reloading the tab asks first, and the browser's
 * Back and Forward are held where the browser lets a page hold them.
 */
export function BusyDialog({ title, detail, progress = null }: BusyWork) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    // Neither Esc nor a click beside it closes it, where the browser knows closedby (Chrome, Edge,
    // Firefox). Elsewhere Esc is refused here and in onCancel, and the window opens again if closed
    // all the same (onClose); a click there in between would reach the page.
    dialog.setAttribute('closedby', 'none')
    if (!dialog.open) dialog.showModal()
    const noEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') event.preventDefault()
    }
    window.addEventListener('keydown', noEsc, true)
    const stay = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', stay)
    // Back and Forward (the Navigation API: Chrome and Edge). The site's own moves to the next page
    // are pushes, never held.
    const navigation = (window as unknown as { navigation?: EventTarget }).navigation
    const hold = (event: Event) => {
      if ((event as Event & { navigationType?: string }).navigationType === 'traverse' && event.cancelable) event.preventDefault()
    }
    navigation?.addEventListener('navigate', hold)
    return () => {
      window.removeEventListener('keydown', noEsc, true)
      window.removeEventListener('beforeunload', stay)
      navigation?.removeEventListener('navigate', hold)
      dialog.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-wait`}
      // Esc asks to close a dialog: refused.
      onCancel={(event) => event.preventDefault()}
      // Closed all the same (a browser may let a second Esc through): opened again while still on the page.
      onClose={(event) => {
        const dialog = event.currentTarget
        if (dialog.isConnected && !dialog.open) dialog.showModal()
      }}
      className="busy-dialog m-auto w-[min(92vw,440px)] overflow-hidden rounded-[4px] border-0 bg-paper-raised p-0 text-left text-ink shadow-[0_24px_80px_rgba(0,0,0,0.35)] backdrop:bg-[rgba(20,20,22,0.55)]"
    >
      <div className="h-1 overflow-hidden bg-rule/70" aria-hidden="true">
        {progress === null && <div className="busy-bar h-full w-2/5 bg-rbac-red" />}
      </div>
      <div className="flex items-start gap-4 p-6">
        <svg className="mt-0.5 size-6 shrink-0 animate-spin text-rbac-red" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
          <path d="M21.5 12A9.5 9.5 0 0 0 12 2.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <div className="min-w-0 flex-1">
          <p id={`${id}-title`} data-busy-title aria-live="polite" className="text-[18px] font-medium leading-snug">
            {title}
          </p>
          {detail && <p className="mt-1 line-clamp-2 break-words text-[15px] leading-snug text-ink-soft">{detail}</p>}
          {progress !== null && (
            <div className="mt-4 flex items-center gap-3">
              <div
                role="progressbar"
                aria-label="Sent"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                className="h-2 flex-1 overflow-hidden rounded-full bg-rule"
              >
                <div className="h-full rounded-full bg-rbac-red transition-[width] duration-200" style={{ width: `${progress}%` }} />
              </div>
              <span className="w-11 text-right text-[15px] tabular-nums">{progress}%</span>
            </div>
          )}
          <p id={`${id}-wait`} className="meta mt-4 text-ink-soft">
            Please wait: this closes by itself when it is done.
          </p>
        </div>
      </div>
    </dialog>
  )
}

/**
 * The admin's window over the page, in the panel's layout (see busyWindow.ts), so that it stays up
 * while one page gives way to the next. It opens the page that finished work hands it, and goes
 * once that page is on screen; then what was done, or what could not be, shows in its place until
 * it is closed (NoticeDialog).
 */
export function BusyHost() {
  const shown = useShownBusyWindow()
  const router = useRouter()
  const [opening, startOpening] = useTransition()
  const started = useRef<string | null>(null)
  const next = shown.next
  // A notice that takes the place of the window of the work appears at once, over the same shade.
  const now = shown.work ? 'work' : shown.notice ? 'notice' : null
  const [was, setWas] = useState(now)
  const [afterWork, setAfterWork] = useState(false)
  if (now !== was) {
    setWas(now)
    setAfterWork(was === 'work')
  }

  useEffect(() => {
    if (!next || started.current === next) return
    started.current = next
    // As a transition: `opening` lasts until the page is on screen.
    startOpening(() => router.push(next))
  }, [next, router])
  useEffect(() => {
    if (opening || !started.current) return
    started.current = null
    busyWindow.landed()
  }, [opening])

  if (shown.work) return <BusyDialog {...shown.work} />
  const notice = shown.notice
  if (notice) return <NoticeDialog key={shown.told} notice={notice} instant={afterWork} onClosed={() => busyWindow.closed(notice)} />
  return null
}
