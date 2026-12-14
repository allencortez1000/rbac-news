'use client'

import { startTransition, useActionState, type FormEvent } from 'react'
import { deleteShow } from '../../actions'
import { errorClass } from '../../ui'
import { landingAction, useBusyWindow } from '../busyWindow'

/** Deleted, the list opens, with the window over the page up until it is on screen. */
const deleteAndOpen = landingAction(deleteShow)

/** Deletes a show for good, after asking: its past episodes go with it. */
export function DeleteShow({ id, title, episodes }: { id: string; title: string; episodes: number }) {
  const [state, dispatch, busy] = useActionState(deleteAndOpen, null)
  useBusyWindow(busy ? { title: 'Deleting the show…', detail: `“${title}”` } : null)
  const withEpisodes = episodes ? `, with its ${episodes} past episode${episodes === 1 ? '' : 's'}` : ''
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    if (!window.confirm(`Delete “${title}”? It comes off the Shows page, the weekly schedule and the home page${withEpisodes}. This cannot be undone.`)) return
    const form = new FormData(event.currentTarget)
    startTransition(() => dispatch(form))
  }
  return (
    <form onSubmit={onSubmit} className="mt-12 border-t border-rule pt-6">
      <input type="hidden" name="id" value={id} />
      <p className="kicker text-ink-soft">Delete</p>
      <p className="mt-2 max-w-[60ch] text-[15px] leading-snug text-ink-soft">
        Deleting removes the show{withEpisodes} for good. To take it off the weekly schedule only, clear its times on air instead.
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
        {busy ? 'Deleting…' : 'Delete this show'}
      </button>
    </form>
  )
}
