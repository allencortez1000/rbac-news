'use client'

import { useId, useState, type FormEvent } from 'react'
import { formTicket, prepareFormTicket } from '@/components/forms/formTicket'
import { trackEvent } from '@/lib/analytics'
import { cx } from '@/lib/cx'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

interface NewsletterFormProps {
  /** Where the signup happened, stored with the subscriber. */
  source?: string
  /** "light" for paper backgrounds, "dark" for night ones. */
  tone?: 'light' | 'dark'
  className?: string
}

interface SubscribeResponse {
  ok: boolean
  error?: string
}

/** The daily-briefing signup: one email field, a hidden honeypot, and a thank-you line once subscribed. */
export function NewsletterForm({ source = 'home', tone = 'light', className }: NewsletterFormProps) {
  const id = useId()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle')

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const website = (event.currentTarget.elements.namedItem('website') as HTMLInputElement | null)?.value ?? ''
    if (!EMAIL_PATTERN.test(email)) {
      setError('Enter a valid email address.')
      return
    }
    setError(null)
    setStatus('sending')
    try {
      const ticket = await formTicket()
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, source, website, ticket }),
      })
      const data = (await res.json()) as SubscribeResponse
      if (!res.ok || !data.ok) throw new Error(data.error ?? 'Could not subscribe')
      setStatus('done')
      trackEvent('newsletter_signup', { source })
    } catch (err) {
      setStatus('idle')
      setError((err as Error).message)
    }
  }

  const dark = tone === 'dark'

  if (status === 'done') {
    return (
      <p role="status" className={cx('headline text-[32px] leading-[1.02]', dark ? 'text-white' : 'text-ink', className)}>
        Thank you. You are on the list.
      </p>
    )
  }

  return (
    <form onSubmit={onSubmit} onFocus={prepareFormTicket} noValidate className={className} aria-describedby={`${id}-help`}>
      <label htmlFor={`${id}-email`} className={cx('kicker block', dark ? 'text-night-soft' : 'text-ink-soft')}>
        Email address
      </label>
      <input
        id={`${id}-email`}
        type="email"
        name="email"
        inputMode="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cx(
          'mt-2 h-14 w-full rounded-[2px] border bg-transparent px-4 text-[17px] outline-none transition-colors',
          dark ? 'border-night-field text-white placeholder:text-night-soft focus-visible:border-white' : 'border-field text-ink placeholder:text-ink-soft focus-visible:border-ink',
        )}
      />
      {/* Honeypot: people never see or fill it, form-filling bots do. */}
      <div className="absolute -left-[9999px] top-0 h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Website</label>
        <input id={`${id}-website`} type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className={cx('mt-2 text-[14px]', dark ? 'text-white' : 'text-rbac-red-ink')}>
          <span className="marker" />
          {error}
        </p>
      )}
      <button type="submit" disabled={status === 'sending'} className="btn-arrow btn-white mt-4 w-full justify-between py-2 pl-4 disabled:opacity-60">
        <span>{status === 'sending' ? 'Sending…' : 'Subscribe'}</span>
        <span className="btn-arrow-box" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12h15M13 6l6 6-6 6" />
          </svg>
        </span>
      </button>
      <p id={`${id}-help`} className={cx('meta mt-3', dark ? 'text-night-soft' : 'text-ink-soft')}>
        We use your email only to send you news and updates. Unsubscribe any time.
      </p>
    </form>
  )
}
