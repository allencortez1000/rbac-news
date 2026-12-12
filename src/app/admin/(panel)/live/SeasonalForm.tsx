'use client'

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { VIDEO_TYPES } from '@/lib/admin/uploads'
import { cx } from '@/lib/cx'
import { saveSeasonal, type SeasonalFormState } from '../../actions'
import { errorClass, fieldClass, hintClass, labelClass, noticeClass, panelClass } from '../../ui'
import { megabytes, uploadVideo, uploadVideoDirect } from '../videoUpload'

interface SeasonalFormProps {
  saved: SeasonalFormState['seasonal']
  /** The largest file taken: 50 MB. */
  maxBytes: number
  /** The video goes straight to the database's storage (Supabase) instead of through the site's server. */
  direct: boolean
}

const isUpload = (url: string) => url.startsWith('/uploads/')

/**
 * The seasonal greeting video (the head's review, R7): uploaded, or a Facebook or YouTube
 * address; a title; and a switch. While switched on, the home page's Live slot plays it whenever
 * nothing is live; a live always comes first, and the video never shows a LIVE badge.
 */
export function SeasonalForm({ saved: initial, maxBytes, direct }: SeasonalFormProps) {
  const [state, dispatch, saving] = useActionState(saveSeasonal, { error: null, message: null, seasonal: initial })
  const saved = state.seasonal
  const [file, setFile] = useState<File | null>(null)
  const [link, setLink] = useState(saved && !isUpload(saved.url) ? saved.url : '')
  const [title, setTitle] = useState(saved?.title ?? '')
  const [on, setOn] = useState(saved?.on ?? true)
  const [progress, setProgress] = useState<number | null>(null)
  const [problem, setProblem] = useState<{ error: string; field?: string } | null>(null)
  // The upload of the chosen file, kept if saving fails afterwards so it is not sent twice.
  const uploaded = useRef<{ file: File; url: string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const busy = saving || progress !== null

  useEffect(() => {
    setProblem(state.error ? { error: state.error, field: state.field } : null)
    if (state.message) {
      setFile(null)
      if (fileInput.current) fileInput.current.value = ''
      setLink(state.seasonal && !isUpload(state.seasonal.url) ? state.seasonal.url : '')
      setTitle(state.seasonal?.title ?? '')
      setOn(state.seasonal?.on ?? true)
    }
  }, [state])
  useEffect(() => {
    if (problem?.field) document.getElementById(problem.field)?.focus()
  }, [problem])

  const onChoose = (chosen: File | undefined) => {
    setProblem(null)
    setFile(null)
    if (!chosen) return
    if (!VIDEO_TYPES[chosen.type]) return setProblem({ error: 'The video must be an MP4 or WebM file. Save or export it as MP4 first.', field: 'seasonal-file' })
    if (chosen.size > maxBytes)
      return setProblem({ error: `The video is ${megabytes(chosen.size)}, and the most the site takes is ${megabytes(maxBytes)}: make it shorter or smaller and try again.`, field: 'seasonal-file' })
    setFile(chosen)
    setLink('')
  }

  const send = async (intent: 'save' | 'remove') => {
    setProblem(null)
    const form = new FormData()
    form.set('intent', intent)
    form.set('link', link)
    form.set('title', title)
    if (on) form.set('on', 'on')
    if (intent === 'save' && file) {
      if (uploaded.current?.file !== file) {
        setProgress(0)
        try {
          uploaded.current = { file, url: await (direct ? uploadVideoDirect : uploadVideo)(file, setProgress) }
        } catch (error) {
          setProgress(null)
          setProblem({ error: (error as Error).message, field: 'seasonal-file' })
          return
        }
        setProgress(null)
      }
      form.set('video', uploaded.current.url)
    }
    startTransition(() => dispatch(form))
  }
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void send('save')
  }

  const status = !saved ? 'No video set.' : saved.on ? `On the home page: ${saved.title || 'the greeting video'}` : 'Set, switched off.'

  return (
    <form onSubmit={onSubmit} aria-labelledby="seasonal-heading" className={cx(panelClass, 'space-y-5')}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="seasonal-heading" className="headline text-[26px] leading-none">
          Seasonal video
        </h2>
        <p className="flex items-center gap-2 text-[15px]">
          <span className={cx('inline-block size-2.5 rounded-full', saved?.on ? 'bg-ink' : 'bg-field')} aria-hidden="true" />
          {status}
        </p>
      </div>
      <p className="text-[15px] leading-snug text-ink-soft">
        A greeting for the season, up to a minute and a half. While it is switched on, the home page’s Live slot plays it (without sound until the visitor turns it on)
        whenever nothing is live. A live always comes first, and the video never shows a LIVE badge.
      </p>
      {problem && (
        <p role="alert" className={errorClass}>
          {problem.error}
        </p>
      )}
      {state.message && !problem && (
        <p role="status" className={noticeClass}>
          {state.message}
        </p>
      )}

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
        <p className={hintClass}>Shown under the video. Left empty: “A greeting from RBAC News”.</p>
      </div>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" id="seasonal-on" checked={on} onChange={(event) => setOn(event.target.checked)} className="mt-1 size-4 shrink-0 accent-[var(--color-rbac-red)]" />
        <span>
          <span className="block text-[15.5px] leading-snug">Show it on the home page</span>
          <span className="block text-[13.5px] leading-snug text-ink-soft">Unticked: kept here, and the Live slot shows “Watch replays” instead.</span>
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <ArrowButton type="submit" variant="dark" disabled={busy}>
          {progress !== null ? `Uploading the video… ${progress}%` : saving ? 'Saving…' : 'Save'}
        </ArrowButton>
        {saved && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void send('remove')}
            className="h-11 rounded-[2px] border border-ink px-4 text-[15px] transition-colors hover:bg-ink hover:text-white disabled:opacity-60"
          >
            Remove the video
          </button>
        )}
      </div>
    </form>
  )
}
