'use client'

import type { ChangeEvent } from 'react'
import { PER_PAGE_CHOICES, PER_PAGE_COOKIE } from '@/lib/admin/paging'
import { cx } from '@/lib/cx'
import { fieldClass } from '../ui'

/**
 * How many stories a page of the list shows. Picking one shows the list again at once, from its
 * first page, and the choice is kept for the next visit (after saving a story, for one). Without
 * JavaScript, the Search button applies it.
 */
export function PerPageSelect({ value }: { value: number }) {
  function change(event: ChangeEvent<HTMLSelectElement>) {
    document.cookie = `${PER_PAGE_COOKIE}=${event.target.value}; path=/admin; max-age=${60 * 60 * 24 * 365}; samesite=lax`
    event.target.form?.requestSubmit()
  }
  return (
    <div>
      <label htmlFor="per" className="sr-only">
        Stories per page
      </label>
      <select id="per" name="per" defaultValue={value} autoComplete="off" onChange={change} className={cx(fieldClass, 'mt-0 h-11 pr-8')}>
        {PER_PAGE_CHOICES.map((n) => (
          <option key={n} value={n}>
            {n} per page
          </option>
        ))}
      </select>
    </div>
  )
}
