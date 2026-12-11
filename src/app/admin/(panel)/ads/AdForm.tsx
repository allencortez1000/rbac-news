'use client'

import Link from 'next/link'
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { STORAGE_CACHE_SECONDS, VIDEO_TYPES } from '@/lib/admin/uploads'
import { cx } from '@/lib/cx'
import { prepareVideoUpload, saveAd } from '../../actions'
import { errorClass, fieldClass, hintClass, labelClass, panelClass } from '../../ui'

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

/** Sends the video to the site with its progress; resolves with its address. */
function uploadVideo(file: File, onProgress: (percent: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', '/admin/ads/upload')
    request.setRequestHeader('Content-Type', file.type)
    request.setRequestHeader('X-File-Name', encodeURIComponent(file.name))
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onload = () => {
      let body: { url?: string; error?: string } = {}
      try {
        body = JSON.parse(request.responseText)
      } catch {
        // Not JSON: an error page.
      }
      if (request.status === 200 && body.url) resolve(body.url)
      else reject(new Error(body.error ?? `The upload failed (${request.status}). Try again.`))
    }
    request.onerror = () => reject(new Error('The upload stopped: check the connection and try again.'))
    request.send(file)
  })
}

/** Why the storage refused a video, in the newsroom's words. */
function storageProblem(status: number, responseText: string): string {
  let message = ''
  try {
    message = String((JSON.parse(responseText) as { message?: unknown }).message ?? '')
  } catch {
    // Not JSON.
  }
  if (status === 413 || /too large|maximum allowed size/i.test(message)) return 'The video is larger than the storage takes: make it shorter or smaller and try again.'
  if (status === 415 || /mime type/i.test(message)) return 'The video must be an MP4 or WebM file. Save or export it as MP4 first.'
  return `The upload failed (${status}${message ? `: ${message}` : ''}). Try again.`
}

/**
 * Sends the video straight to the database's storage (Supabase), with its progress, at the
 * one-time address the site gives for it; resolves with the video's address on the site.
 */
async function uploadVideoDirect(file: File, onProgress: (percent: number) => void): Promise<string> {
  const prepared = await prepareVideoUpload({ type: file.type, name: file.name, size: file.size })
  if ('error' in prepared) throw new Error(prepared.error)
  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', prepared.uploadUrl)
    request.setRequestHeader('Content-Type', file.type)
    request.setRequestHeader('Cache-Control', `max-age=${STORAGE_CACHE_SECONDS}`)
    request.setRequestHeader('x-upsert', 'false')
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error(storageProblem(request.status, request.responseText))))
    request.onerror = () => reject(new Error('The upload stopped: check the connection and try again.'))
    request.send(file)
  })
  return prepared.url
}

const megabytes = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`

/**
 * `maxVideoBytes`: 50 MB with the database's storage (Supabase), otherwise 200 MB on a computer
 * and 4 MB on Netlify (see videoMaxBytes in src/lib/admin/data.ts). `direct`: the video goes
 * straight to the database's storage instead of through the site's server.
 */
export function AdForm({ values, maxVideoBytes, direct = false }: { values: AdFormValues; maxVideoBytes: number; direct?: boolean }) {
  const [state, dispatch, saving] = useActionState(saveAd, null)
  const [chosen, setChosen] = useState<{ file: File; preview: string } | null>(null)
  // The upload of the chosen file, kept if saving fails afterwards so it is not sent twice.
  const uploaded = useRef<{ file: File; url: string } | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [problem, setProblem] = useState<{ error: string; field?: string } | null>(null)
  const busy = saving || progress !== null

  useEffect(() => {
    if (state) setProblem(state)
  }, [state])
  useEffect(() => {
    if (problem?.field) document.getElementById(problem.field)?.focus()
  }, [problem])
  useEffect(() => () => (chosen ? URL.revokeObjectURL(chosen.preview) : undefined), [chosen])

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setProblem(null)
    const form = new FormData(event.currentTarget)
    // The video goes on its own, with progress; the form only carries its address.
    form.delete('videoFile')
    if (chosen) {
      if (uploaded.current?.file !== chosen.file) {
        setProgress(0)
        try {
          uploaded.current = { file: chosen.file, url: await (direct ? uploadVideoDirect : uploadVideo)(chosen.file, setProgress) }
        } catch (error) {
          setProgress(null)
          setProblem({ error: (error as Error).message, field: 'videoFile' })
          return
        }
        setProgress(null)
      }
      form.set('video', uploaded.current.url)
    } else if (!values.id) {
      setProblem({ error: 'Choose the video to upload.', field: 'videoFile' })
      return
    }
    startTransition(() => dispatch(form))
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
      {progress !== null ? `Uploading the video… ${progress}%` : saving ? 'Saving…' : values.id ? 'Save changes' : 'Save video'}
    </ArrowButton>
  )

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
            {progress !== null && (
              <div role="progressbar" aria-label="Uploading the video" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-rule">
                <div className="h-full bg-rbac-red transition-[width]" style={{ width: `${progress}%` }} />
              </div>
            )}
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
