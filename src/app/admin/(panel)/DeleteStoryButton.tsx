'use client'

import { useTransition, type FormEvent } from 'react'
import { deleteStoryFromList } from '../actions'
import { TrashIcon } from './icons'

/**
 * Delete, on a row of the list: it asks first, then deletes the story and shows the list again.
 * Without JavaScript it opens the story, whose own Delete asks first too.
 */
export function DeleteStoryButton({ id, title, back, className }: { id: string; title: string; back: string; className?: string }) {
  const [pending, startTransition] = useTransition()
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!window.confirm(`Delete “${title}”? It comes off the site and out of this list for good.`)) return
    const form = new FormData()
    form.set('id', id)
    form.set('back', back)
    startTransition(() => deleteStoryFromList(form))
  }
  return (
    <form method="get" action={`/admin/stories/${encodeURIComponent(id)}`} onSubmit={onSubmit}>
      <button type="submit" disabled={pending} aria-label={`Delete “${title}”`} title="Delete" className={className}>
        <TrashIcon />
      </button>
    </form>
  )
}
