'use client'

import Image from 'next/image'
import Link from 'next/link'
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { WEEK, autoAlt, type AiringRow, type ShowFormValues } from '@/lib/admin/shows'
import { PICTURE_MAX_BYTES, PICTURE_TYPES } from '@/lib/admin/uploads'
import { cx } from '@/lib/cx'
import { DAY_LABELS } from '@/lib/sections'
import { saveShow } from '../../actions'
import { errorClass, fieldClass, hintClass, labelClass, panelClass } from '../../ui'
import { landingAction, useBusyWindow } from '../busyWindow'

interface ShowFormProps {
  values: ShowFormValues
  /** The show the home page features now, when it is another one: featuring this one stops featuring it. */
  featuredElsewhere: string | null
}

/** Saved, the list of shows opens, with the window over the page up until it is on screen. */
const saveAndOpen = landingAction(saveShow)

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

/** A line of the times on air, with a key of its own so removing one keeps the others' boxes as they are. */
interface Line extends AiringRow {
  key: number
}

const fileClass =
  'mt-2 block w-full text-[14px] file:mr-3 file:rounded-[2px] file:border file:border-ink file:bg-transparent file:px-3 file:py-2 file:text-[14px] file:text-ink'

/**
 * A show (the head's review, R9): its name, host or hosts, description, times on air (Manila
 * time), picture, and whether the home page features it. Two shows cannot be on air at the same
 * time: the server refuses a time that is taken, naming the show that has it.
 */
export function ShowForm({ values, featuredElsewhere }: ShowFormProps) {
  const [state, dispatch, busy] = useActionState(saveAndOpen, null)
  const [problem, setProblem] = useState<{ error: string; field?: string } | null>(null)
  const [title, setTitle] = useState(values.title)
  const [host, setHost] = useState(values.host)
  const nextKey = useRef(values.rows.length + 1)
  const [lines, setLines] = useState<Line[]>(() =>
    (values.rows.length ? values.rows : [{ days: [], start: '', end: '' }]).map((row, index) => ({ ...row, key: index })),
  )
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    if (state?.error) setProblem({ error: state.error, field: state.field })
  }, [state])
  useEffect(() => {
    if (problem?.field) document.getElementById(problem.field)?.focus()
    else if (problem) document.getElementById('show-error')?.focus()
  }, [problem])
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview])

  const change = (key: number, update: Partial<AiringRow>) => setLines((all) => all.map((line) => (line.key === key ? { ...line, ...update } : line)))
  const toggle = (line: Line, day: AiringRow['days'][number]) =>
    change(line.key, { days: line.days.includes(day) ? line.days.filter((d) => d !== day) : WEEK.filter((d) => d === day || line.days.includes(d)) })
  const addLine = () => setLines((all) => [...all, { days: [], start: '', end: '', key: nextKey.current++ }])
  const removeLine = (key: number) => setLines((all) => (all.length === 1 ? [{ days: [], start: '', end: '', key: nextKey.current++ }] : all.filter((line) => line.key !== key)))

  const onChoose = (file: File | undefined) => {
    setProblem(null)
    setPreview(null)
    if (!file) return
    if (!PICTURE_TYPES[file.type]) return setProblem({ error: 'The picture must be a JPEG, PNG, WebP or GIF file.', field: 'pictureFile' })
    if (file.size > PICTURE_MAX_BYTES) return setProblem({ error: 'The picture is larger than 4 MB: make it smaller and try again.', field: 'pictureFile' })
    setPreview(URL.createObjectURL(file))
  }

  // Send the form ourselves: a form given an action directly is emptied after each try, which would lose what was typed on an error.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    setProblem(null)
    const form = new FormData(event.currentTarget)
    // A picture refused above is not sent.
    if (!preview) form.delete('pictureFile')
    startTransition(() => dispatch(form))
  }

  useBusyWindow(busy ? { title: values.id ? 'Saving the changes…' : 'Saving the show…', detail: title.trim() ? `“${title.trim()}”` : undefined } : null)

  const picture = preview ?? values.picture
  const save = (
    <ArrowButton type="submit" variant="dark" disabled={busy} className="w-full justify-between">
      {busy ? 'Saving…' : values.id ? 'Save changes' : 'Save show'}
    </ArrowButton>
  )

  return (
    <form onSubmit={onSubmit} className="mt-8">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <input type="hidden" name="rows" value={lines.length} />
      {problem && (
        <p id="show-error" role="alert" tabIndex={-1} className={cx(errorClass, 'mb-6 outline-none')}>
          {problem.error}
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Field id="title" label="Name *">
            <input id="title" name="title" required value={title} onChange={(event) => setTitle(event.target.value)} className={cx(fieldClass, 'h-14 text-[20px] font-medium')} />
          </Field>
          <Field id="host" label="Host or hosts" hint="As the site shows it after “with”: DJ Babes, or Junard Acapulco & Sir Manny.">
            <input id="host" name="host" value={host} onChange={(event) => setHost(event.target.value)} className={cx(fieldClass, 'h-12')} />
          </Field>
          <Field id="description" label="Description" hint="On the show’s own page.">
            <textarea id="description" name="description" rows={4} defaultValue={values.description} className={cx(fieldClass, 'py-3 leading-snug')} />
          </Field>

          <fieldset className={cx(panelClass, 'space-y-5')}>
            <legend className="sr-only">Times on air</legend>
            <div>
              <p className="kicker text-ink" aria-hidden="true">
                Times on air
              </p>
              <p className={hintClass}>
                Philippine time. Tick the days that share a time; another time goes on a line of its own. With no time, the show is not on the weekly schedule and its card says
                “On YouTube”.
              </p>
            </div>
            {lines.map((line, n) => (
              <div key={line.key} role="group" aria-label={lines.length > 1 ? `Time on air, line ${n + 1}` : 'Time on air'} className="border-t border-rule pt-5">
                <div className="flex flex-wrap gap-1.5">
                  {WEEK.map((day) => {
                    const on = line.days.includes(day)
                    return (
                      <label
                        key={day}
                        className={cx(
                          'flex h-10 min-w-[3.25rem] cursor-pointer items-center justify-center rounded-[2px] border px-2 text-[14px] transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
                          on ? 'border-ink bg-ink text-white' : 'border-field bg-paper-raised text-ink hover:border-ink',
                        )}
                      >
                        <input id={`day-${n}-${day}`} type="checkbox" name={`day-${n}`} value={day} checked={on} onChange={() => toggle(line, day)} className="sr-only" />
                        <span aria-hidden="true">{DAY_LABELS[day].slice(0, 3)}</span>
                        <span className="sr-only">{DAY_LABELS[day]}</span>
                      </label>
                    )
                  })}
                </div>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <div>
                    <label htmlFor={`start-${n}`} className={labelClass}>
                      Starts
                    </label>
                    <input id={`start-${n}`} name={`start-${n}`} type="time" value={line.start} onChange={(event) => change(line.key, { start: event.target.value })} className={cx(fieldClass, 'h-11 w-40')} />
                  </div>
                  <div>
                    <label htmlFor={`end-${n}`} className={labelClass}>
                      Ends
                    </label>
                    <input id={`end-${n}`} name={`end-${n}`} type="time" value={line.end} onChange={(event) => change(line.key, { end: event.target.value })} className={cx(fieldClass, 'h-11 w-40')} />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(line.key)}
                    aria-label={lines.length > 1 ? `Remove line ${n + 1}` : 'Clear this time'}
                    className="h-11 rounded-[2px] px-3 text-[14px] text-ink-soft underline-offset-4 transition-colors hover:text-ink hover:underline"
                  >
                    {lines.length > 1 ? 'Remove' : 'Clear'}
                  </button>
                </div>
              </div>
            ))}
            <button type="button" onClick={addLine} className="h-11 rounded-[2px] border border-ink px-4 text-[15px] transition-colors hover:bg-ink hover:text-white">
              Add another time
            </button>
          </fieldset>
        </div>

        <aside className="space-y-6">
          <div className={cx(panelClass, 'space-y-5')}>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                id="featured"
                type="checkbox"
                name="featured"
                defaultChecked={values.featured}
                aria-describedby="featured-hint"
                className="mt-1 size-4 shrink-0 accent-[var(--color-rbac-red)]"
              />
              <span>
                <span className="block text-[15.5px] leading-snug">Feature it on the home page</span>
                <span id="featured-hint" className="block text-[13.5px] leading-snug text-ink-soft">
                  The Up next card of the home page’s Live band shows this show, with its next time on air, instead of the next show on the schedule.
                  {featuredElsewhere ? ` Featuring it stops featuring “${featuredElsewhere}”.` : ' One show at a time.'}
                </span>
              </span>
            </label>
            {save}
          </div>

          <div className={cx(panelClass, 'space-y-5')}>
            <p className="kicker text-ink">Picture</p>
            {picture && (
              <div className="relative aspect-video overflow-hidden rounded-[2px] bg-rule">
                {preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="" className="absolute inset-0 size-full object-cover" />
                ) : (
                  <Image src={picture} alt="" fill sizes="360px" className="object-cover" />
                )}
              </div>
            )}
            <Field
              id="pictureFile"
              label={values.picture ? 'Replace the picture' : 'Upload a picture'}
              hint={`JPEG, PNG, WebP or GIF, up to 4 MB. Wide, 16:9 (such as 1280 × 720): the Shows page and the home page show it at that shape.${values.picture ? '' : ' Without one, a picture of the studio is shown.'}`}
            >
              <input id="pictureFile" name="pictureFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => onChoose(event.target.files?.[0])} className={fileClass} />
            </Field>
            <Field id="pictureAlt" label="Describe the picture" hint={`For people who cannot see it. Left empty: “${autoAlt(title.trim() || 'The show', host.trim())}”.`}>
              <input id="pictureAlt" name="pictureAlt" defaultValue={values.pictureAlt} className={cx(fieldClass, 'h-11')} />
            </Field>
          </div>
        </aside>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-rule pt-6">
        <div className="w-full sm:w-72">{save}</div>
        <Link href="/admin/shows" className="text-[15px] text-ink-soft underline-offset-4 hover:text-ink hover:underline">
          Cancel
        </Link>
      </div>
    </form>
  )
}
