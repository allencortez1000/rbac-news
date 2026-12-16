'use client'

import { ArrowIcon } from '@/components/ui/ArrowButton'
import { cx } from '@/lib/cx'
import { ALL_STORIES_EVENT, ALL_STORIES_ID } from './allStories'

/**
 * "See all" under a short list (the section page's Latest): brings the page's full list of stories
 * into view, on its first page. Without JavaScript it is a plain link to the list.
 */
export function SeeAllStories({ className }: { className?: string }) {
  return (
    <a
      href={`#${ALL_STORIES_ID}`}
      className={cx('btn-arrow btn-dark', className)}
      onClick={(event) => {
        event.preventDefault()
        window.dispatchEvent(new Event(ALL_STORIES_EVENT))
        const heading = document.getElementById(ALL_STORIES_ID)
        heading?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
      }}
    >
      <span>See all</span>
      <span className="btn-arrow-box">
        <ArrowIcon />
      </span>
    </a>
  )
}
