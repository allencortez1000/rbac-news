'use client'

import { useEffect, useId, useRef } from 'react'

/**
 * A window over the page while a change is being made (hiding, showing or deleting a story…),
 * with a moving bar: up for as long as it is on the page (see ActionForm). It cannot be closed: it
 * has no close button, Esc and a click beside it do nothing, and the page under it cannot be used.
 * Meanwhile, closing or reloading the tab asks first.
 */
export function BusyDialog({ title, detail }: { title: string; detail?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    const stay = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', stay)
    return () => {
      window.removeEventListener('beforeunload', stay)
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
        <div className="busy-bar h-full w-2/5 bg-rbac-red" />
      </div>
      <div className="flex items-start gap-4 p-6">
        <svg className="mt-0.5 size-6 shrink-0 animate-spin text-rbac-red" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
          <path d="M21.5 12A9.5 9.5 0 0 0 12 2.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <div className="min-w-0">
          <p id={`${id}-title`} className="text-[18px] font-medium leading-snug">
            {title}
          </p>
          {detail && <p className="mt-1 line-clamp-2 text-[15px] leading-snug text-ink-soft">{detail}</p>}
          <p id={`${id}-wait`} className="meta mt-4 text-ink-soft">
            Please wait: this closes by itself when it is done.
          </p>
        </div>
      </div>
    </dialog>
  )
}
