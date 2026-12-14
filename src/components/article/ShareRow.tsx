'use client'

import { useEffect, useState } from 'react'
import { SocialIcon } from '@/components/ui/SocialIcon'
import { trackEvent } from '@/lib/analytics'

interface ShareRowProps {
  /** Absolute address of the page being shared. */
  url: string
  title: string
  className?: string
  /** "dark" on night surfaces. */
  tone?: 'light' | 'dark'
}

/** Share on X, share on Facebook and copy link, with a polite status line under the buttons. */
export function ShareRow({ url, title, className, tone = 'light' }: ShareRowProps) {
  const buttonClass =
    tone === 'dark'
      ? 'grid h-11 w-11 place-items-center rounded-[3px] bg-night-raised text-white transition-colors hover:bg-rbac-red'
      : 'grid h-11 w-11 place-items-center rounded-[3px] bg-paper-raised text-ink transition-colors hover:bg-ink hover:text-on-ink'
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    if (!status) return
    const id = window.setTimeout(() => setStatus(null), 2200)
    return () => window.clearTimeout(id)
  }, [status])

  const encode = encodeURIComponent
  const links = [
    { label: 'Share on X', href: `https://x.com/intent/post?text=${encode(title)}&url=${encode(url)}`, platform: 'x' },
    { label: 'Share on Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encode(url)}`, platform: 'facebook' },
  ]

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setStatus('Link copied')
    } catch {
      setStatus('Copy failed, select the address bar instead')
    }
    trackEvent('share', { method: 'copy' })
  }

  return (
    <div className={className}>
      <ul className="flex items-center gap-2" aria-label="Share this story">
        {links.map((link) => (
          <li key={link.platform}>
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={link.label}
              onClick={() => trackEvent('share', { method: link.platform })}
              className={buttonClass}
            >
              <SocialIcon platform={link.platform} size={18} />
            </a>
          </li>
        ))}
        <li>
          <button type="button" onClick={copy} aria-label="Copy link" className={buttonClass}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 13a5 5 0 007.1 0l3-3a5 5 0 00-7.1-7.1l-1.5 1.5" />
              <path d="M14 11a5 5 0 00-7.1 0l-3 3a5 5 0 007.1 7.1l1.5-1.5" />
            </svg>
          </button>
        </li>
      </ul>
      <div role="status" aria-live="polite" className={tone === 'dark' ? 'meta mt-2 h-4 text-night-soft' : 'meta mt-2 h-4 text-ink-soft'}>
        {status}
      </div>
    </div>
  )
}
