'use client'

import Image from 'next/image'
import Link from 'next/link'
import { startTransition, useActionState, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowButton } from '@/components/ui/ArrowButton'
import type { StoryFormValues } from '@/lib/admin/stories'
import { cx } from '@/lib/cx'
import { SECTIONS, SECTION_LABELS } from '@/lib/sections'
import { saveStory } from '../../actions'
import { errorClass, fieldClass, hintClass, labelClass, panelClass } from '../../ui'

interface StoryFormProps {
  values: StoryFormValues
  authors: { slug: string; name: string }[]
  /** Today's Manila date ("2026-12-12") and how many other stories on the site are picked for "5 things today" today. */
  fiveToday: { today: string; others: number }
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

interface CheckProps {
  name: string
  label: string
  /** One line saying where the story will appear (the head's review, R12). */
  hint: string
  defaultChecked?: boolean
  /** Given with onChange, the box follows the form's own state. */
  checked?: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
}

function Check({ name, label, hint, defaultChecked, checked, onChange, disabled }: CheckProps) {
  return (
    <label className={cx('flex items-start gap-3', disabled ? 'cursor-not-allowed' : 'cursor-pointer')}>
      <input
        id={name}
        type="checkbox"
        name={name}
        {...(checked === undefined ? { defaultChecked } : { checked, onChange: (event) => onChange?.(event.target.checked) })}
        disabled={disabled}
        aria-describedby={`${name}-hint`}
        className="mt-1 size-4 shrink-0 accent-[var(--color-rbac-red)] disabled:opacity-50"
      />
      <span>
        <span className={cx('block text-[15.5px] leading-snug', disabled && 'text-ink-soft')}>{label}</span>
        <span id={`${name}-hint`} className="block text-[13.5px] leading-snug text-ink-soft">
          {hint}
        </span>
      </span>
    </label>
  )
}

/** The "5 things today" box: open only to a story dated today (Manila time), while fewer than 5 are picked. */
function fiveTodayState(date: string, ticked: boolean, { today, others }: StoryFormProps['fiveToday']): { disabled: boolean; hint: string } {
  if (date.slice(0, 10) !== today) return { disabled: true, hint: 'Only for a story dated today (Manila time): the strip under the home page’s banner shows today’s stories alone.' }
  if (others >= 5) return { disabled: true, hint: 'Already 5 picked today: untick one of them to pick this one.' }
  return { disabled: false, hint: `The numbered strip under the home page’s banner, today’s stories only. ${others + (ticked ? 1 : 0)} of 5 picked today.` }
}

export function StoryForm({ values, authors, fiveToday }: StoryFormProps) {
  const [state, dispatch, pending] = useActionState(saveStory, null)
  const [preview, setPreview] = useState<string | null>(null)
  // The date as typed, and the "5 things today" tick, which only a story dated today can have.
  const [date, setDate] = useState(values.publishedAt)
  const [top5, setTop5] = useState(values.top5)
  const five = fiveTodayState(date, top5, fiveToday)

  // Send the form ourselves: a form given an action directly is emptied after each try, which would lose the text on an error.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    startTransition(() => dispatch(form))
  }

  useEffect(() => {
    if (state?.field) document.getElementById(state.field)?.focus()
    else if (state?.error) document.getElementById('story-error')?.focus()
  }, [state])

  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview])

  const picture = preview ?? values.imageUrl
  const save = (
    <ArrowButton type="submit" variant="dark" disabled={pending} className="w-full justify-between">
      {pending ? 'Saving…' : values.id ? 'Save changes' : 'Save story'}
    </ArrowButton>
  )

  return (
    <form onSubmit={onSubmit} className="mt-8">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      {state?.error && (
        <p id="story-error" role="alert" tabIndex={-1} className={cx(errorClass, 'mb-6 outline-none')}>
          {state.error}
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Field id="title" label="Headline *">
            <input id="title" name="title" required defaultValue={values.title} className={cx(fieldClass, 'h-14 text-[20px] font-medium')} />
          </Field>
          <Field id="dek" label="Summary" hint="Under the headline, and on the story's card. Left empty: the first paragraph.">
            <textarea id="dek" name="dek" rows={3} defaultValue={values.dek} className={cx(fieldClass, 'py-3 leading-snug')} />
          </Field>
          <Field
            id="body"
            label="The story *"
            hint={
              <>
                One paragraph after another, with an empty line between them.
                {values.otherParts > 0 && ` This story also has ${values.otherParts} other part${values.otherParts === 1 ? '' : 's'} (pictures, quotes, embeds) that stay as they are.`}
              </>
            }
          >
            <textarea id="body" name="body" rows={18} defaultValue={values.body} className={cx(fieldClass, 'py-3 leading-relaxed')} />
          </Field>

          <div className={cx(panelClass, 'space-y-5')}>
            <p className="kicker text-ink">Video</p>
            <Field id="videoUrl" label="YouTube address" hint="Shown at the top of the story, e.g. https://www.youtube.com/watch?v=…">
              <input id="videoUrl" name="videoUrl" type="url" inputMode="url" defaultValue={values.videoUrl} className={cx(fieldClass, 'h-11')} />
            </Field>
            <Field id="videoCaption" label="Video caption">
              <input id="videoCaption" name="videoCaption" defaultValue={values.videoCaption} className={cx(fieldClass, 'h-11')} />
            </Field>
          </div>

          <Field id="sourceUrl" label="Source" hint="Where the newsroom took the story from, if anywhere (a link).">
            <input id="sourceUrl" name="sourceUrl" type="url" inputMode="url" defaultValue={values.sourceUrl} className={cx(fieldClass, 'h-11')} />
          </Field>
        </div>

        <aside className="space-y-6">
          <div className={cx(panelClass, 'space-y-5')}>
            <Check name="published" label="Show on the site" hint="Unticked: the story is kept here, hidden from visitors." defaultChecked={values.published} />
            <Field id="publishedAt" label="Date and time (Manila) *">
              <input id="publishedAt" name="publishedAt" type="datetime-local" required defaultValue={values.publishedAt} onChange={(event) => setDate(event.target.value)} className={cx(fieldClass, 'h-11')} />
            </Field>
            {save}
          </div>

          <div className={cx(panelClass, 'space-y-5')}>
            <Field id="section" label="Section *">
              <select id="section" name="section" required defaultValue={values.section} className={cx(fieldClass, 'h-11')}>
                {SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {SECTION_LABELS[s]}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="kicker" label="Kicker" hint="The small word above the headline, e.g. Basketball. Left empty: the section.">
              <input id="kicker" name="kicker" defaultValue={values.kicker} className={cx(fieldClass, 'h-11')} />
            </Field>
            <Field id="author" label="Author *">
              <select id="author" name="author" required defaultValue={values.author} className={cx(fieldClass, 'h-11')}>
                {authors.map((a) => (
                  <option key={a.slug} value={a.slug}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="slug" label="Web address" hint={values.id ? 'Changing it breaks links already shared.' : 'Left empty: made from the headline.'}>
              <input id="slug" name="slug" defaultValue={values.slug} placeholder="made-from-the-headline" spellCheck={false} className={cx(fieldClass, 'h-11 font-mono text-[14px]')} />
            </Field>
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
            <Field id="imageFile" label="Upload a picture" hint="JPEG, PNG, WebP or GIF, up to 4 MB.">
              <input
                id="imageFile"
                name="imageFile"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  setPreview(file ? URL.createObjectURL(file) : null)
                }}
                className="mt-2 block w-full text-[14px] file:mr-3 file:rounded-[2px] file:border file:border-ink file:bg-transparent file:px-3 file:py-2 file:text-[14px] file:text-ink"
              />
            </Field>
            <Field id="imageUrl" label="…or its address" hint={values.id ? 'The current picture. An upload replaces it.' : 'No picture: the RBAC News logo is shown.'}>
              <input id="imageUrl" name="imageUrl" defaultValue={values.imageUrl} placeholder="https://…" spellCheck={false} className={cx(fieldClass, 'h-11 text-[14px]')} />
            </Field>
            <Field id="imageAlt" label="Describe the picture" hint="For people who cannot see it. Left empty: the headline.">
              <input id="imageAlt" name="imageAlt" defaultValue={values.imageAlt} className={cx(fieldClass, 'h-11')} />
            </Field>
            <Field id="imageCaption" label="Caption">
              <input id="imageCaption" name="imageCaption" defaultValue={values.imageCaption} className={cx(fieldClass, 'h-11')} />
            </Field>
            <Field id="imageCredit" label="Credit">
              <input id="imageCredit" name="imageCredit" defaultValue={values.imageCredit} placeholder="e.g. RBAC News" className={cx(fieldClass, 'h-11')} />
            </Field>
          </div>

          <div className={cx(panelClass, 'space-y-4')}>
            <p className="kicker text-ink">Placement</p>
            <Check name="breaking" label="Breaking" hint="The red strip at the top of every page, and the ticker on the home page’s banner." defaultChecked={values.breaking} />
            <Check name="featured" label="The Big Story" hint="Leads its section on the home page, in large (the newest ticked)." defaultChecked={values.featured} />
            <Check name="top5" label="5 things today" hint={five.hint} checked={top5 && !five.disabled} onChange={setTop5} disabled={five.disabled} />
            <Check name="documentary" label="Documentary" hint="The Documentaries band on the home page." defaultChecked={values.documentary} />
          </div>
        </aside>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-rule pt-6">
        <div className="w-full sm:w-64">{save}</div>
        <Link href="/admin" className="text-[15px] text-ink-soft underline-offset-4 hover:text-ink hover:underline">
          Cancel
        </Link>
      </div>
    </form>
  )
}
