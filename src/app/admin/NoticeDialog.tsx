'use client'

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '@/lib/cx'
import { errorClass, noticeClass } from './ui'

/**
 * What the admin says once something is done, or could not be: in the middle of the page, over
 * it (NoticeDialog), until it is closed.
 */
export interface Notice {
  /** 'done' (the default): what was done. 'problem': what was not done, or still needs doing, in red. */
  tone?: 'done' | 'problem'
  /** In a few words: "Saved", "Not saved", "Deleted"… */
  title: string
  /** The rest, if anything: what follows from it, or what to do. */
  text?: ReactNode
  /** Buttons or links beside OK: Undo, See it on the site ↗… */
  actions?: ReactNode
  /** The id of the field to go to once it is closed: the one to put right. */
  field?: string
}

interface NoticeDialogProps {
  notice: Notice
  /** Closed (OK, Esc, or a click beside it): what then has the keyboard is up to this. */
  onClosed: () => void
  /** It takes the place of the window shown while the work was done (BusyDialog): it appears at once, over the same shade. */
  instant?: boolean
}

/**
 * A window in the middle of the page, over it: what was done ("Saved"), or what was not and why
 * ("Not saved", in red). It stays until closed, with OK, Esc or a click beside it; meanwhile the
 * page under it cannot be used. In the admin's panel it is shown by BusyHost (see
 * (panel)/busyWindow.ts), the sign-in page shows its own.
 */
export function NoticeDialog({ notice, onClosed, instant = false }: NoticeDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const ok = useRef<HTMLButtonElement>(null)
  const id = useId()
  // Whether it took the place of the other window, as it was when it opened (a later change would start its fade-in).
  const [quick] = useState(instant)
  const problem = notice.tone === 'problem'

  // Before the page is painted, so that there is no moment without a window where one gives way to the other.
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    // Esc and a click beside it close it, where the browser knows closedby; elsewhere Esc closes it
    // anyway, and a click beside it is seen below.
    dialog.setAttribute('closedby', 'any')
    if (!dialog.open) dialog.showModal()
    ok.current?.focus()
  }, [])

  return (
    <dialog
      ref={ref}
      role={problem ? 'alertdialog' : undefined}
      aria-labelledby={`${id}-title`}
      aria-describedby={notice.text ? `${id}-text` : undefined}
      data-notice={problem ? 'problem' : 'done'}
      data-instant={quick ? '' : undefined}
      onClose={onClosed}
      // A click on the shade beside the window lands on the dialog itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
      className="notice-dialog m-auto w-[min(92vw,480px)] overflow-hidden rounded-[4px] border-0 bg-paper-raised p-0 text-left text-ink shadow-[0_24px_80px_rgba(0,0,0,0.35)] backdrop:bg-[rgba(20,20,22,0.55)]"
    >
      <div className={cx('h-1', problem ? 'bg-rbac-red' : 'bg-ink')} aria-hidden="true" />
      <div className="flex items-start gap-4 p-6">
        {problem ? (
          <svg className="mt-0.5 size-6 shrink-0 text-rbac-red" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2" />
            <path d="M12 7v6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="12" cy="16.75" r="1.25" fill="currentColor" />
          </svg>
        ) : (
          <svg className="mt-0.5 size-6 shrink-0 text-ink" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2" />
            <path d="m7.75 12.25 2.75 2.75 5.75-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} data-notice-title className="text-[18px] font-medium leading-snug">
            {notice.title}
          </h2>
          {notice.text && (
            <div id={`${id}-text`} data-notice-text className="mt-1.5 break-words text-[15px] leading-snug text-ink-soft">
              {notice.text}
            </div>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            {notice.actions}
            <form method="dialog">
              <button ref={ok} type="submit" className="h-10 min-w-20 rounded-[2px] bg-ink px-5 text-[15px] text-white transition-colors hover:bg-rbac-red">
                OK
              </button>
            </form>
          </div>
        </div>
      </div>
    </dialog>
  )
}

/**
 * The notice on the page itself, for a browser without JavaScript, where the window cannot open: as
 * the admin showed it before it had the window.
 */
export function NoticeWithoutScript({ notice }: { notice: Notice }) {
  return (
    <noscript>
      <div role={notice.tone === 'problem' ? 'alert' : 'status'} className={cx(notice.tone === 'problem' ? errorClass : noticeClass, 'my-6 space-y-2')}>
        <div>
          <strong className="font-medium">{notice.title}.</strong> {notice.text}
        </div>
        {notice.actions && <div className="flex flex-wrap gap-2">{notice.actions}</div>}
      </div>
    </noscript>
  )
}
