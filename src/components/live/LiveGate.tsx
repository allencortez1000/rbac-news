'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { trackEvent } from '@/lib/analytics'
import { checkForLive } from './liveCheck'

const LIVE_PAGE = '/live'

interface LiveGateProps {
  /** The YouTube channel to check, if any. */
  channelId: string | null
  /** The channel's page on YouTube, for past broadcasts. */
  youtubeUrl: string
  /** The next programme, for "Up next". */
  next: { title: string; href: string; when: string } | null
}

/** The Live button clicked, or null when the click is not on one (or should be left to the browser: a new tab). */
function liveButton(event: MouseEvent): HTMLAnchorElement | null {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null
  const link = (event.target as Element | null)?.closest?.('a')
  if (!link) return null
  if (link.hasAttribute('data-live-button')) return link
  const url = new URL(link.href, window.location.href)
  return url.origin === window.location.origin && url.pathname === LIVE_PAGE && link.target !== '_blank' ? link : null
}

/**
 * Every "Live" and "Watch Live!" button on the site checks first whether RBAC News is live
 * (see checkForLive). Live: on to the Live page. Not live: a window says so, with the next
 * programme, instead of an empty player. When the check gets no answer, on to the Live page too.
 */
export function LiveGate({ channelId, youtubeUrl, next }: LiveGateProps) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const probeBox = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'closed' | 'checking' | 'off'>('closed')
  const busy = useRef(false)

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!liveButton(event)) return
      // Next.js's links and the browser both leave a click alone once it is prevented.
      event.preventDefault()
      if (busy.current) return
      busy.current = true
      setState('checking')
      dialog.current?.showModal()
      checkForLive(channelId, probeBox.current).then((answer) => {
        busy.current = false
        if (!dialog.current?.open) return
        if (answer === 'off') {
          setState('off')
          trackEvent('live_gate', { state: 'offline' })
          return
        }
        dialog.current.close()
        // Live, or no answer (the Live page then shows what it can, with its link to YouTube).
        router.push(LIVE_PAGE)
      })
    }
    // Before the page's own handlers (Next.js's links), so the check comes first.
    window.addEventListener('click', onClick, true)
    return () => window.removeEventListener('click', onClick, true)
  }, [channelId, router])

  const close = () => dialog.current?.close()

  return (
    <dialog
      ref={dialog}
      aria-labelledby="live-gate-title"
      onClose={() => {
        setState('closed')
        busy.current = false
      }}
      // A click on the dimmed backdrop (the dialog element itself) closes it.
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-[440px] rounded-[4px] bg-paper-raised p-0 text-ink shadow-[0_32px_80px_-24px_rgba(0,0,0,0.6)] backdrop:bg-night/70 backdrop:backdrop-blur-[3px]"
    >
      {/* YouTube's check needs its unseen player on screen. */}
      <div ref={probeBox} className="pointer-events-none absolute inset-0 overflow-hidden opacity-0" aria-hidden="true" />
      <div className="relative p-6 md:p-8">
        {state === 'off' ? (
          <>
            <p className="kicker flex items-center gap-2 text-ink-soft">
              <span className="inline-block size-2 rounded-full bg-field" aria-hidden="true" />
              Off air
            </p>
            <h2 id="live-gate-title" className="headline mt-2 text-[32px] leading-[1.02]">
              We’re not live right now
            </h2>
            <p className="mt-3 text-[16px] leading-snug text-ink-soft">There is no live broadcast on Facebook or YouTube at the moment. Come back when the next programme starts.</p>
            {next && (
              <Link href={next.href} onClick={close} className="mt-5 block rounded-[3px] border border-rule bg-paper px-4 py-3 transition-colors hover:border-ink">
                <span className="kicker block text-ink-soft">Up next · {next.when}</span>
                <span className="mt-1 block text-[18px] font-medium leading-tight">{next.title}</span>
              </Link>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button type="button" onClick={close} autoFocus className="h-11 rounded-[2px] bg-ink px-5 text-[15px] font-medium text-on-ink transition-colors hover:bg-rbac-red hover:text-white">
                Close
              </button>
              <a href={youtubeUrl} target="_blank" rel="noopener noreferrer" onClick={close} className="h-11 rounded-[2px] border border-ink px-5 text-[15px] leading-[42px] transition-colors hover:bg-ink hover:text-on-ink">
                Past broadcasts on YouTube ↗
              </a>
            </div>
          </>
        ) : (
          <div role="status" className="flex items-center gap-4 py-2">
            <span className="size-6 shrink-0 animate-spin rounded-full border-2 border-rule border-t-rbac-red" aria-hidden="true" />
            <div>
              <h2 id="live-gate-title" className="text-[18px] font-medium leading-tight">
                Checking for a live broadcast…
              </h2>
              <p className="mt-1 text-[14px] text-ink-soft">Facebook and YouTube</p>
            </div>
          </div>
        )}
      </div>
    </dialog>
  )
}
