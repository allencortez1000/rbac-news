'use client'

import { startTransition, useActionState, useEffect, useState, type FormEvent } from 'react'
import { announceLiveChanged } from '@/components/live/liveStore'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { cx } from '@/lib/cx'
import { saveLive } from '../../actions'
import { fieldClass, hintClass, labelClass, panelClass } from '../../ui'
import { busyWindow, useBusyWindow } from '../busyWindow'

const COPY = {
  facebook: {
    heading: 'Facebook',
    placeholder: 'https://www.facebook.com/…/videos/1234…/',
    hint: 'Open the live video on facebook.com and copy the address from the browser bar. Not a Share link (facebook.com/share/… or fb.watch/…): Facebook’s player cannot show those.',
    titleHint: 'Left empty: “RBAC News Live”.',
  },
  youtube: {
    heading: 'YouTube',
    placeholder: 'https://www.youtube.com/watch?v=…',
    hint: 'Open the live video on YouTube and copy its address (youtube.com/watch?v=…, youtube.com/live/… or youtu.be/…). YouTube is asked first whether the video may be shown on other sites.',
    titleHint: 'Left empty: the video’s own title on YouTube.',
  },
} as const

interface LiveFormProps {
  platform: 'facebook' | 'youtube'
  url: string
  title: string
}

export function LiveForm({ platform, url: savedUrl, title: savedTitle }: LiveFormProps) {
  const copy = COPY[platform]
  const [state, dispatch, pending] = useActionState(saveLive, { error: null, done: null, live: { url: savedUrl, title: savedTitle } })
  const [url, setUrl] = useState(savedUrl)
  const [title, setTitle] = useState(savedTitle)
  // What is being done, for the window over the page.
  const [intent, setIntent] = useState<'save' | 'clear'>('save')
  const live = Boolean(state.live.url)
  useBusyWindow(
    pending
      ? {
          title: intent === 'clear' ? 'Ending the live…' : 'Putting the live on the site…',
          detail: intent === 'save' && platform === 'youtube' ? 'YouTube is asked first whether the video may be shown on other sites.' : copy.heading,
        }
      : null,
  )

  // After a save, the window over the page says what was done, or why not; the fields show what is
  // saved (empty after "End the live"), and the site's pages open in this browser's other tabs ask
  // again at once.
  useEffect(() => {
    if (state.error) busyWindow.say({ tone: 'problem', title: intent === 'clear' ? 'Not ended' : 'Not saved', text: state.error, field: intent === 'clear' ? undefined : `${platform}-url` })
    if (state.done) {
      setUrl(state.live.url)
      setTitle(state.live.title)
      announceLiveChanged()
      busyWindow.say(state.done)
    }
    // Once for each answer: `intent` is what was asked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const send = (intent: 'save' | 'clear') => {
    if (pending) return
    setIntent(intent)
    const form = new FormData()
    form.set('platform', platform)
    form.set('intent', intent)
    form.set('url', url)
    form.set('title', title)
    startTransition(() => dispatch(form))
  }
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    send('save')
  }
  const id = (name: string) => `${platform}-${name}`

  return (
    <form onSubmit={onSubmit} aria-labelledby={id('heading')} className={cx(panelClass, 'space-y-5')}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id('heading')} className="headline text-[26px] leading-none">
          {copy.heading}
        </h2>
        <p className="flex items-center gap-2 text-[15px]">
          <span className={cx('inline-block size-2.5 rounded-full', live ? 'bg-rbac-red' : 'bg-field')} aria-hidden="true" />
          {live ? `On the site: ${state.live.title || 'RBAC News Live'}` : 'No live set here.'}
        </p>
      </div>
      <div>
        <label htmlFor={id('url')} className={labelClass}>
          Address of the live video
        </label>
        <input
          id={id('url')}
          type="url"
          inputMode="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder={copy.placeholder}
          spellCheck={false}
          className={cx(fieldClass, 'h-12 text-[15px]')}
        />
        <p className={hintClass}>{copy.hint}</p>
      </div>
      <div>
        <label htmlFor={id('title')} className={labelClass}>
          Title
        </label>
        <input id={id('title')} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="RBAC News Live" className={cx(fieldClass, 'h-12')} />
        <p className={hintClass}>{copy.titleHint}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <ArrowButton type="submit" variant="dark" disabled={pending}>
          {pending ? 'Saving…' : 'Put it on the site'}
        </ArrowButton>
        {live && (
          <button
            type="button"
            disabled={pending}
            onClick={() => send('clear')}
            className="h-11 rounded-[2px] border border-ink px-4 text-[15px] transition-colors hover:bg-ink hover:text-white disabled:opacity-60"
          >
            End the live
          </button>
        )}
      </div>
    </form>
  )
}
