'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect } from 'react'
import { NoticeWithoutScript, type Notice } from '../NoticeDialog'
import { busyWindow } from './busyWindow'

interface PageNoticeProps extends Notice {
  /** The parameters of the page's address that carry the notice (saved, deleted, problem…). */
  params: readonly string[]
}

/**
 * What a page opened after something was done says about it, from its address (?saved=…,
 * ?deleted=…): the list that a save, a delete or a button of the list opens. It shows in the window
 * over the page, once the page is on screen (see busyWindow.ts), and only once: the address then
 * loses those parameters, so that a reload, or Back to the page, does not show it again. Without
 * JavaScript, it shows on the page.
 */
export function PageNotice({ params, ...notice }: PageNoticeProps) {
  const search = useSearchParams()
  // The notice's parameters as the address has them now: empty once they are taken off.
  const given = params.map((name) => search?.get(name) ?? '').join('')
  useEffect(() => {
    if (!given) return
    busyWindow.say(notice)
    const url = new URL(window.location.href)
    for (const name of params) url.searchParams.delete(name)
    // Next follows this, without asking the server for the page again.
    window.history.replaceState(null, '', url)
    // Only when the address brings a notice: the page shows the same one again after each of its updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [given])
  return <NoticeWithoutScript notice={notice} />
}
