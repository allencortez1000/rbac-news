'use client'

import Link from 'next/link'
import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { VIDEO_TYPES } from '@/lib/admin/uploads'
import { cx } from '@/lib/cx'
import { saveAd } from '../../actions'
import { errorClass, fieldClass, hintClass, labelClass, panelClass } from '../../ui'
import { landingAction, useBusyWindow, type BusyWork } from '../busyWindow'
import { megabytes, uploadVideo, uploadVideoDirect } from '../videoUpload'

export interface AdFormValues {
  /** Null for a new video. */
  id: string | null
  advertiser: string
  title: string
  description: string
  video: string | null
  poster: string | null
  published: boolean
}

/** Saved, the list opens, with the window over the page up until it is on screen. */
const saveAndOpen = landingAction(saveAd)

function Field({ id, label, hint, children }: { id: string; label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      {hint && <p className={hintClass}>{hint}</p>}
    </div>
  )
}

/**
 * `maxVideoBytes`: 50 MB with the database's storage (Supabase), otherwise 200 MB on a computer
 * and 4 MB on Netlify (see videoMaxBytes in src/lib/admin/data.ts). `direct`: the video goes
 * straight to the database's storage instead of through the site's server.
 */
export function AdForm({ values, maxVideoBytes, direct = false }: { values: AdFormValues; maxVideoBytes: number; direct?: boolean }) {
  const [state, dispatch, saving] = useActionState(saveAndOpen, null)
  const [chosen, setChosen] = useState<{ file: File; preview: string } | null>(null)
  // The upload of the chosen file, kept if saving fails afterwards so it is not sent twice.
  const uploaded = useRef<{ file: File; url: string } | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [problem, setProblem] = useState<{ error: string; field?: string } | null>(null)
  // The upload and the save after it, as one piece of work: the window over the page stays up from
  // the press to the answer (and, saved, until the list is on screen).
  const [working, startWork] = useTransition()
  const busy = working || saving || progress !== null
  // The advertiser's name as sent, for that window.
  const [subject, setSubject] = useState(values.advertiser)

  useEffect(() => {
    if (state?.error) setProblem({ error: state.error, field: state.field })
  }, [state])
  useEffect(() => {
    if (problem?.field) document.getElementById(problem.field)?.focus()
  }, [problem])
  useEffect(() => () => (chosen ? URL.revokeObjectURL(chosen.preview) : undefined), [chosen])

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    setProblem(null)
    const form = new FormData(event.currentTarget)
    // The video goes on its own, with progress; the form only carries its address.
    form.delete('videoFile')
    const video = chosen?.file ?? null
    if (!video && !values.id) {
      setProblem({ error: 'Choose the video to upload.', field: 'videoFile' })
      return
    }
    setSubject(String(form.get('advertiser') ?? '').trim())
    // Set here, not in the work below, whose own changes only show once it is all done.
    if (video && uploaded.current?.file !== video) setProgress(0)
    startWork(async () => {
      if (video) {
        if (uploaded.current?.file !== video) {
          try {
            uploaded.current = { file: video, url: await (direct ? uploadVideoDirect : uploadVideo)(video, setProgress) }
          } catch (error) {
            setProgress(null)
            setProblem({ error: (error as Error).message, field: 'videoFile' })
            return
          }
          setProgress(null)
        }
        form.set('video', uploaded.current.url)
      }
      startWork(() => dispatch(form))
    })
  }

  const onChoose = (file: File | undefined) => {
    setProblem(null)
    if (!file) return setChosen(null)
    if (!VIDEO_TYPES[file.type]) return setProblem({ error: 'The video must be an MP4 or WebM file. Save or export it as MP4 first.', field: 'videoFile' })
    if (file.size > maxVideoBytes)
      return setProblem({ error: `The video is ${megabytes(file.size)}, more than ${megabytes(maxVideoBytes)} (the most this site takes): make it shorter or smaller.`, field: 'videoFile' })
    setChosen({ file, preview: URL.createObjectURL(file) })
  }

  const videoSrc = chosen?.preview ?? values.video
  const save = (
    <ArrowButton type="submit" variant="dark" disabled={busy} className="w-full justify-between">
      {busy ? 'Saving…' : values.id ? 'Save changes' : 'Save video'}
    </ArrowButton>
  )
  const work: BusyWork | null = !busy
    ? null
    : progress !== null
      ? { title: progress < 100 ? 'Uploading the video…' : 'Finishing the upload…', detail: chosen ? `${chosen.file.name}, ${megabytes(chosen.file.size)}` : undefined, progress }
      : { title: values.id ? 'Saving the changes…' : 'Saving the video…', detail: subject ? `“${subject}”` : undefined }
  useBusyWindow(work)

  return (
    <form onSubmit={onSubmit} className="mt-8">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      {problem && (
        <p role="alert" className={cx(errorClass, 'mb-6')}>
          {problem.error}
        </p>
      )}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <div className={cx(panelClass, 'space-y-5')}>
            <p className="kicker text-ink">Video</p>
            {videoSrc && (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video key={videoSrc} src={videoSrc} controls preload="metadata" playsInline className="aspect-video w-full rounded-[2px] bg-black object-contain" />
            )}
            <Field
              id="videoFile"
              label={values.id ? 'Replace the video' : 'Upload the video *'}
              hint={chosen ? `${chosen.file.name}, ${megabytes(chosen.file.size)}: it is uploaded when you save.` : `MP4 or WebM, up to ${megabytes(maxVideoBytes)}. MP4 plays in every browser.`}
            >
              <input
                id="videoFile"
                name="videoFile"
                type="file"
                accept="video/mp4,video/webm"
                disabled={busy}
                onChange={(event) => onChoose(event.target.files?.[0])}
                className="mt-2 block w-full text-[14px] file:mr-3 file:rounded-[2px] file:border file:border-ink file:bg-transparent file:px-3 file:py-2 file:text-[14px] file:text-ink"
              />
            </Field>
          </div>

          <Field id="advertiser" label="Advertiser *" hint="The business or organisation, as it should appear on the page.">
            <input id="advertiser" name="advertiser" required defaultValue={values.advertiser} className={cx(fieldClass, 'h-12 text-[18px]')} />
          </Field>
          <Field id="title" label="Title" hint="e.g. the product or the campaign. Left empty: the advertiser’s name.">
            <input id="title" name="title" defaultValue={values.title} className={cx(fieldClass, 'h-12')} />
          </Field>
          <Field id="description" label="Description" hint="Optional: a line or two under the video.">
            <textarea id="description" name="description" rows={3} defaultValue={values.description} className={cx(fieldClass, 'py-3 leading-snug')} />
          </Field>
        </div>

        <aside className="space-y-6">
          <div className={cx(panelClass, 'space-y-5')}>
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" name="published" defaultChecked={values.published} className="mt-1 size-4 shrink-0 accent-[var(--color-rbac-red)]" />
              <span>
                <span className="block text-[15.5px] leading-snug">Show on the Advertise page</span>
                <span className="block text-[13.5px] leading-snug text-ink-soft">Unticked: kept here, hidden from visitors.</span>
              </span>
            </label>
            {save}
          </div>

          <div className={cx(panelClass, 'space-y-5')}>
            <p className="kicker text-ink">Picture before it plays</p>
            {values.poster && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={values.poster} alt="" className="aspect-video w-full rounded-[2px] bg-rule object-cover" />
            )}
            <Field id="posterFile" label={values.poster ? 'Replace the picture' : 'Upload a picture'} hint="Optional. JPEG, PNG, WebP or GIF, up to 4 MB. Without one, the video’s first frame is shown.">
              <input
                id="posterFile"
                name="posterFile"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={busy}
                className="mt-2 block w-full text-[14px] file:mr-3 file:rounded-[2px] file:border file:border-ink file:bg-transparent file:px-3 file:py-2 file:text-[14px] file:text-ink"
              />
            </Field>
            {values.poster && (
              <label className="flex cursor-pointer items-center gap-3 text-[15px]">
                <input type="checkbox" name="removePoster" className="size-4 accent-[var(--color-rbac-red)]" />
                Remove the picture
              </label>
            )}
          </div>
        </aside>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-rule pt-6">
        <div className="w-full sm:w-72">{save}</div>
        <Link href="/admin/ads" className="text-[15px] text-ink-soft underline-offset-4 hover:text-ink hover:underline">
          Cancel
        </Link>
      </div>
    </form>
  )
}
