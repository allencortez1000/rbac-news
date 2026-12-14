'use client'

import { startTransition, useActionState, type FormEvent } from 'react'
import { deleteAd } from '../../actions'
import { errorClass } from '../../ui'
import { landingAction, useBusyWindow } from '../busyWindow'

/** Deleted, the list opens, with the window over the page up until it is on screen. */
const deleteAndOpen = landingAction(deleteAd)

export function DeleteAd({ id, name }: { id: string; name: string }) {
  const [state, dispatch, busy] = useActionState(deleteAndOpen, null)
  useBusyWindow(busy ? { title: 'Deleting the video…', detail: `“${name}”` } : null)
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    if (!window.confirm(`Delete the video of “${name}”? It comes off the Advertise page and the file is removed.`)) return
    const form = new FormData(event.currentTarget)
    startTransition(() => dispatch(form))
  }
  return (
    <form onSubmit={onSubmit} className="mt-12 border-t border-rule pt-6">
      <input type="hidden" name="id" value={id} />
      <p className="kicker text-ink-soft">Delete</p>
      <p className="mt-2 max-w-[60ch] text-[15px] leading-snug text-ink-soft">
        Deleting removes the video and its file for good. To keep it but hide it, untick “Show on the Advertise page” instead.
      </p>
      {state?.error && (
        <p role="alert" className={`${errorClass} mt-4`}>
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="mt-4 h-11 rounded-[2px] border border-rbac-red px-4 text-[15px] text-rbac-red-deep transition-colors hover:bg-rbac-red hover:text-white disabled:opacity-60"
      >
        {busy ? 'Deleting…' : 'Delete this video'}
      </button>
    </form>
  )
}
