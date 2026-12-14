'use client'

import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from 'react'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { VIDEO_TYPES } from '@/lib/admin/uploads'
import { cx } from '@/lib/cx'
import { formatManilaMoment } from '@/lib/dates'
import { currentTime } from '@/lib/now'
import { saveSeasonal, type SeasonalFormState } from '../../actions'
import { fieldClass, hintClass, labelClass, panelClass } from '../../ui'
import { busyWindow, useBusyWindow, type BusyWork } from '../busyWindow'
import { megabytes, uploadVideo, uploadVideoDirect } from '../videoUpload'

interface SeasonalFormProps {
  saved: SeasonalFormState['seasonal']
  /** The largest file taken: 50 MB. */
  maxBytes: number
  /** The video goes straight to the database's storage (Supabase) instead of through the site's server. */
  direct: boolean
  /** When the server made the page (ISO), so the page and the browser say the same about the dates. */
  renderedAt: string
}

const isUpload = (url: string) => url.startsWith('/uploads/')
/** An instant as "YYYY-MM-DDTHH:mm" in Manila (UTC+8 all year), for <input type="datetime-local">; empty for none. */
const manilaInput = (iso: string | null | undefined) => (iso ? new Date(Date.parse(iso) + 8 * 3_600_000).toISOString().slice(0, 16) : '')
/** A typed Manila date and time, as an instant (NaN when not one). */
const typedTime = (value: string) => Date.parse(`${value}:00+08:00`)
/** Says in the window over the page what could not be done, and why; once it is closed, `field` has the keyboard. */
const refuse = (title: string, error: string, field?: string) => busyWindow.say({ tone: 'problem', title, text: error, field })

/**
 * The seasonal greeting video (the head's review, R7): uploaded, or a Facebook or YouTube
 * address; a title; its dates; and a switch. While switched on and within its dates, the home page
 * plays it in its banner while nothing is live, and in its Live slot while RBAC is live; it never
 * shows a LIVE badge. It has its own tab in the admin, Seasonal video (page.tsx), which explains
 * this above the form.
 */
export function SeasonalForm({ saved: initial, maxBytes, direct, renderedAt }: SeasonalFormProps) {
  const [state, dispatch, saving] = useActionState(saveSeasonal, { error: null, done: null, seasonal: initial })
  const saved = state.seasonal
  const [file, setFile] = useState<File | null>(null)
  const [link, setLink] = useState(saved && !isUpload(saved.url) ? saved.url : '')
  const [title, setTitle] = useState(saved?.title ?? '')
  const [startsAt, setStartsAt] = useState(manilaInput(saved?.startsAt))
  const [endsAt, setEndsAt] = useState(manilaInput(saved?.endsAt))
  const [on, setOn] = useState(saved?.on ?? true)
  const [now, setNow] = useState(() => Date.parse(renderedAt))
  const [progress, setProgress] = useState<number | null>(null)
  // The upload of the chosen file, kept if saving fails afterwards so it is not sent twice.
  const uploaded = useRef<{ file: File; url: string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  // The upload and the save after it, as one piece of work: the window over the page stays up from the press to the answer.
  const [working, startWork] = useTransition()
  const [intent, setIntent] = useState<'save' | 'remove'>('save')
  const busy = working || saving || progress !== null

  // The answer: the window over the page says what was done, or why not; saved, the fields show what is saved.
  useEffect(() => {
    if (state.error) refuse(intent === 'remove' ? 'Not removed' : 'Not saved', state.error, state.field)
    if (state.done) {
      setFile(null)
      if (fileInput.current) fileInput.current.value = ''
      setLink(state.seasonal && !isUpload(state.seasonal.url) ? state.seasonal.url : '')
      setTitle(state.seasonal?.title ?? '')
      setStartsAt(manilaInput(state.seasonal?.startsAt))
      setEndsAt(manilaInput(state.seasonal?.endsAt))
      setOn(state.seasonal?.on ?? true)
      setNow(currentTime().getTime())
      busyWindow.say({ tone: state.done.attention ? 'problem' : 'done', title: state.done.title, text: state.done.text, field: state.done.attention ? 'seasonal-ends' : undefined })
    }
    // Once for each answer: `intent` is what was asked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const onChoose = (chosen: File | undefined) => {
    setFile(null)
    if (!chosen) return
    if (!VIDEO_TYPES[chosen.type]) return refuse('This video cannot be used', 'The video must be an MP4 or WebM file. Save or export it as MP4 first.', 'seasonal-file')
    if (chosen.size > maxBytes)
      return refuse('This video cannot be used', `The video is ${megabytes(chosen.size)}, and the most the site takes is ${megabytes(maxBytes)}: make it shorter or smaller and try again.`, 'seasonal-file')
    setFile(chosen)
    setLink('')
  }

  /** What is wrong with the dates, before a video is uploaded for nothing; the server checks them again. */
  const datesProblem = (): { error: string; field: string } | null => {
    const from = startsAt ? typedTime(startsAt) : null
    const until = endsAt ? typedTime(endsAt) : null
    if (from !== null && Number.isNaN(from)) return { error: 'Give the start as a date and a time, or leave it empty.', field: 'seasonal-starts' }
    if (until !== null && Number.isNaN(until)) return { error: 'Give the end as a date and a time, or leave it empty.', field: 'seasonal-ends' }
    if (from !== null && until !== null && until <= from) return { error: 'The end must come after the start.', field: 'seasonal-ends' }
    const endChanged = !saved?.endsAt || until !== Date.parse(saved.endsAt)
    if (on && until !== null && endChanged && until <= currentTime().getTime())
      return { error: 'That end has passed: give a later one, or leave it empty to show the video until you switch it off.', field: 'seasonal-ends' }
    return null
  }

  const send = (intent: 'save' | 'remove') => {
    if (busy) return
    const wrong = intent === 'save' ? datesProblem() : null
    if (wrong) return refuse('Not saved', wrong.error, wrong.field)
    setIntent(intent)
    const form = new FormData()
    form.set('intent', intent)
    form.set('link', link)
    form.set('title', title)
    form.set('startsAt', startsAt)
    form.set('endsAt', endsAt)
    if (on) form.set('on', 'on')
    const video = intent === 'save' ? file : null
    // Set here, not in the work below, whose own changes only show once it is all done.
    if (video && uploaded.current?.file !== video) setProgress(0)
    startWork(async () => {
      if (video) {
        if (uploaded.current?.file !== video) {
          try {
            uploaded.current = { file: video, url: await (direct ? uploadVideoDirect : uploadVideo)(video, setProgress) }
          } catch (error) {
            setProgress(null)
            refuse('Not uploaded', (error as Error).message, 'seasonal-file')
            return
          }
          setProgress(null)
        }
        form.set('video', uploaded.current.url)
      }
      startWork(() => dispatch(form))
    })
  }
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    send('save')
  }

  const when = (iso: string) => formatManilaMoment(iso, new Date(now))
  const ended = Boolean(saved?.endsAt && Date.parse(saved.endsAt) <= now)
  const waiting = Boolean(saved?.startsAt && Date.parse(saved.startsAt) > now)
  const showing = Boolean(saved?.on && !ended && !waiting)
  const work: BusyWork | null = !busy
    ? null
    : progress !== null
      ? { title: progress < 100 ? 'Uploading the video…' : 'Finishing the upload…', detail: file ? `${file.name}, ${megabytes(file.size)}` : undefined, progress }
      : { title: intent === 'remove' ? 'Removing the seasonal video…' : 'Saving the seasonal video…', detail: title.trim() ? `“${title.trim()}”` : undefined }
  useBusyWindow(work)
  const status = !saved
    ? 'No video set.'
    : !saved.on
      ? 'Set, switched off.'
      : ended && saved.endsAt
        ? `Ended ${when(saved.endsAt)}.`
        : waiting && saved.startsAt
          ? `Starts ${when(saved.startsAt)}.`
          : saved.endsAt
            ? `On the home page until ${when(saved.endsAt)}.`
            : `On the home page: ${saved.title || 'the greeting video'}`

  return (
    <form onSubmit={onSubmit} aria-labelledby="seasonal-heading" className={cx(panelClass, 'space-y-5')}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="seasonal-heading" className="headline text-[26px] leading-none">
          The video
        </h2>
        <p className="flex items-center gap-2 text-[15px]" data-seasonal-status>
          <span className={cx('inline-block size-2.5 rounded-full', showing ? 'bg-ink' : 'bg-field')} aria-hidden="true" />
          {status}
        </p>
      </div>
      {saved && isUpload(saved.url) && !file && (
        <video src={saved.url} controls muted playsInline preload="metadata" className="aspect-video w-full rounded-[2px] bg-night" aria-label="The video saved now" />
      )}
      {saved && !isUpload(saved.url) && !file && !link && (
        <p className="text-[15px]">
          Now:{' '}
          <a href={saved.url} target="_blank" rel="noreferrer" className="break-all underline underline-offset-4">
            {saved.url}
          </a>
        </p>
      )}

      <div>
        <label htmlFor="seasonal-file" className={labelClass}>
          Upload the video
        </label>
        <input
          ref={fileInput}
          id="seasonal-file"
          type="file"
          accept="video/mp4,video/webm"
          onChange={(event) => onChoose(event.target.files?.[0])}
          className="mt-2 block w-full text-[14px] file:mr-3 file:rounded-[2px] file:border file:border-ink file:bg-transparent file:px-3 file:py-2 file:text-[14px] file:text-ink"
        />
        <p className={hintClass}>
          {file ? `${file.name}, ${megabytes(file.size)}: it is uploaded when you save.` : `MP4 or WebM, up to ${megabytes(maxBytes)}. MP4 plays in every browser.`}
        </p>
      </div>
      <div>
        <label htmlFor="seasonal-link" className={labelClass}>
          …or its address on Facebook or YouTube
        </label>
        <input
          id="seasonal-link"
          type="url"
          inputMode="url"
          value={link}
          onChange={(event) => {
            setLink(event.target.value)
            if (event.target.value) {
              setFile(null)
              if (fileInput.current) fileInput.current.value = ''
            }
          }}
          placeholder="https://www.facebook.com/…/videos/… or https://www.youtube.com/watch?v=…"
          spellCheck={false}
          className={cx(fieldClass, 'h-12 text-[15px]')}
        />
        <p className={hintClass}>Open the video and copy the address from the browser bar. Left empty, the video saved now stays.</p>
      </div>
      <div>
        <label htmlFor="seasonal-title" className={labelClass}>
          Title
        </label>
        <input id="seasonal-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Merry Christmas from RBAC News" className={cx(fieldClass, 'h-12')} />
        <p className={hintClass}>Shown under the video in the Live slot. Left empty: “A greeting from RBAC News”.</p>
      </div>
      <div>
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <div>
            <label htmlFor="seasonal-starts" className={labelClass}>
              Show from
            </label>
            <input id="seasonal-starts" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className={cx(fieldClass, 'h-12')} />
            <p className={hintClass}>Empty: as soon as it is saved.</p>
          </div>
          <div>
            <label htmlFor="seasonal-ends" className={labelClass}>
              Until
            </label>
            <input id="seasonal-ends" type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className={cx(fieldClass, 'h-12')} />
            <p className={hintClass}>Empty: until you switch it off or remove it.</p>
          </div>
        </div>
        <p className={hintClass}>Philippine time. The site starts and stops it at these times, to the minute, also on pages already open.</p>
      </div>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" id="seasonal-on" checked={on} onChange={(event) => setOn(event.target.checked)} className="mt-1 size-4 shrink-0 accent-[var(--color-rbac-red)]" />
        <span>
          <span className="block text-[15.5px] leading-snug">Show it on the home page</span>
          <span className="block text-[13.5px] leading-snug text-ink-soft">Unticked: kept here, and the home page shows its usual banner instead.</span>
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <ArrowButton type="submit" variant="dark" disabled={busy}>
          {busy && intent === 'save' ? 'Saving…' : 'Save'}
        </ArrowButton>
        {saved && (
          <button
            type="button"
            disabled={busy}
            onClick={() => send('remove')}
            className="h-11 rounded-[2px] border border-ink px-4 text-[15px] transition-colors hover:bg-ink hover:text-white disabled:opacity-60"
          >
            {busy && intent === 'remove' ? 'Removing…' : 'Remove the video'}
          </button>
        )}
      </div>
    </form>
  )
}
