'use client'

import { startTransition, useActionState, useEffect, type FormEvent } from 'react'
import { deleteStory } from '../../actions'
import { busyWindow, landingAction, useBusyWindow } from '../busyWindow'

/** Deleted, the list opens, with the window over the page up until it is on screen. */
const deleteAndOpen = landingAction(deleteStory)

export function DeleteStory({ id, title, builtIn }: { id: string; title: string; builtIn: boolean }) {
  const [state, dispatch, busy] = useActionState(deleteAndOpen, null)
  useBusyWindow(busy ? { title: 'Deleting the story…', detail: `“${title}”` } : null)
  // Refused: the window over the page says why.
  useEffect(() => {
    if (state?.error) busyWindow.say({ tone: 'problem', title: 'Not deleted', text: state.error })
  }, [state])
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    if (!window.confirm(`Delete “${title}”? It comes off the site and out of this list.`)) return
    const form = new FormData(event.currentTarget)
    startTransition(() => dispatch(form))
  }
  return (
    <form onSubmit={onSubmit} className="mt-12 border-t border-rule pt-6">
      <input type="hidden" name="id" value={id} />
      <p className="kicker text-ink-soft">Delete</p>
      <p className="mt-2 max-w-[60ch] text-[15px] leading-snug text-ink-soft">
        {builtIn
          ? 'This story came with the site. Deleting it takes it off the site; to keep it but hide it, untick “Show on the site” instead.'
          : 'Deleting the story takes it off the site for good; to keep it but hide it, untick “Show on the site” instead.'}
      </p>
      <button
        type="submit"
        disabled={busy}
        className="mt-4 h-11 rounded-[2px] border border-rbac-red px-4 text-[15px] text-rbac-red-deep transition-colors hover:bg-rbac-red hover:text-white disabled:opacity-60"
      >
        {busy ? 'Deleting…' : 'Delete this story'}
      </button>
    </form>
  )
}
