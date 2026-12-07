'use client'

import { useId, useState, type ChangeEvent, type FormEvent, type InputHTMLAttributes } from 'react'
import { trackEvent } from '@/lib/analytics'
import { cx } from '@/lib/cx'

const BUDGETS = ['Under ₱25,000', '₱25,000 – ₱75,000', '₱75,000 – ₱200,000', 'Over ₱200,000', 'Not sure yet']

type Field = 'name' | 'company' | 'email' | 'phone' | 'budget' | 'message'
type Values = Record<Field, string>
type Errors = Partial<Record<Field | 'form', string>>

interface InquiryFormProps {
  /** "advertise" adds the budget field and words the form for the sales team. */
  kind: 'advertise' | 'contact'
  initialMessage?: string
  className?: string
  tone?: 'light' | 'dark'
}

interface InquiryResponse {
  ok: boolean
  emailed?: boolean
  error?: string
}

/** The advertising and contact form. Posts to /api/inquiry; "website" is a honeypot for bots. */
export function InquiryForm({ kind, initialMessage = '', className, tone = 'light' }: InquiryFormProps) {
  const dark = tone === 'dark'
  const labelClass = cx('kicker block', dark ? 'text-night-soft' : 'text-ink-soft')
  const fieldClass = cx(
    'mt-2 w-full rounded-[2px] border bg-transparent px-4 text-[17px] outline-none transition-colors',
    dark
      ? 'border-night-field text-white placeholder:text-night-soft focus-visible:border-white'
      : 'border-field text-ink placeholder:text-ink-soft focus-visible:border-ink',
  )
  const errorClass = cx('mt-1.5 text-[14px]', dark ? 'text-white' : 'text-rbac-red-deep')
  const id = useId()
  const [values, setValues] = useState<Values>({ name: '', company: '', email: '', phone: '', budget: '', message: initialMessage })
  const [errors, setErrors] = useState<Errors>({})
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle')
  const [emailed, setEmailed] = useState(false)

  const update = (field: Field) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setValues((v) => ({ ...v, [field]: event.target.value }))

  const validate = (): Errors => {
    const found: Errors = {}
    if (values.name.trim().length < 2) found.name = 'Please enter your name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email)) found.email = 'Enter a valid email address.'
    if (values.phone && !/^[0-9+()\-\s]{7,20}$/.test(values.phone)) found.phone = 'Enter a valid phone number.'
    if (values.message.trim().length < 10) found.message = 'Tell us a little more (at least 10 characters).'
    return found
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const website = (event.currentTarget.elements.namedItem('website') as HTMLInputElement | null)?.value ?? ''
    const found = validate()
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      document.getElementById(`${id}-${first}`)?.focus()
      return
    }
    setStatus('sending')
    try {
      const response = await fetch('/api/inquiry', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, ...values, website }),
      })
      const data = (await response.json()) as InquiryResponse
      if (!response.ok || !data.ok) throw new Error(data.error ?? 'Something went wrong. Please try again or email us directly.')
      setEmailed(Boolean(data.emailed))
      setStatus('done')
      trackEvent('inquiry_submit', { kind })
    } catch (error) {
      setStatus('idle')
      setErrors({ form: (error as Error).message })
    }
  }

  if (status === 'done') {
    return (
      <div role="status" className={cx('border-t pt-6', dark ? 'border-night-rule' : 'border-rule', className)}>
        <p className={cx('headline text-[36px] leading-[1.02]', dark ? 'text-white' : 'text-ink')}>Thank you, we’ve got it.</p>
        <p className={cx('mt-3', dark ? 'text-night-soft' : 'text-ink-soft')}>
          {kind === 'advertise' ? 'A member of the RBAC sales team will reply within one business day.' : 'We read every message and reply within one business day.'}
          {emailed ? '' : ' Your inquiry is saved in our system.'}
        </p>
      </div>
    )
  }

  const input = (name: Exclude<Field, 'budget' | 'message'>, label: string, extra: InputHTMLAttributes<HTMLInputElement> = {}, required = false) => (
    <div>
      <label htmlFor={`${id}-${name}`} className={labelClass}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      <input
        id={`${id}-${name}`}
        name={name}
        value={values[name]}
        onChange={update(name)}
        required={required}
        aria-required={required}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${id}-${name}-error` : undefined}
        className={cx(fieldClass, 'h-14')}
        {...extra}
      />
      {errors[name] && (
        <p id={`${id}-${name}-error`} className={errorClass}>
          {errors[name]}
        </p>
      )}
    </div>
  )

  return (
    <form onSubmit={onSubmit} noValidate className={cx('space-y-6', className)}>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {input('name', 'Name', { autoComplete: 'name' }, true)}
        {input('company', kind === 'advertise' ? 'Company' : 'Organization', { autoComplete: 'organization' })}
        {input('email', 'Email', { type: 'email', inputMode: 'email', autoComplete: 'email' }, true)}
        {input('phone', 'Phone', { type: 'tel', inputMode: 'tel', autoComplete: 'tel' })}
      </div>
      {kind === 'advertise' && (
        <div>
          <label htmlFor={`${id}-budget`} className={labelClass}>
            Budget range
          </label>
          <select id={`${id}-budget`} name="budget" value={values.budget} onChange={update('budget')} className={cx(fieldClass, 'h-14', dark && '[&>option]:text-ink')}>
            <option value="">Select a range</option>
            {BUDGETS.map((budget) => (
              <option key={budget} value={budget}>
                {budget}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label htmlFor={`${id}-message`} className={labelClass}>
          Message
          <span aria-hidden="true"> *</span>
        </label>
        <textarea
          id={`${id}-message`}
          name="message"
          rows={5}
          value={values.message}
          onChange={update('message')}
          required
          aria-required
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? `${id}-message-error` : undefined}
          className={cx(fieldClass, 'py-3')}
        />
        {errors.message && (
          <p id={`${id}-message-error`} className={errorClass}>
            {errors.message}
          </p>
        )}
      </div>
      <div className="absolute -left-[9999px] top-0 h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Website</label>
        <input id={`${id}-website`} type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {errors.form && (
        <p role="alert" className={cx('text-[15px]', dark ? 'text-white' : 'text-rbac-red-deep')}>
          {errors.form}
        </p>
      )}
      <div>
        <button
          type="submit"
          disabled={status === 'sending'}
          className={cx('btn-arrow w-full justify-between py-2 pl-4 disabled:opacity-60', dark ? 'btn-white' : 'btn-dark')}
        >
          <span>{status === 'sending' ? 'Sending…' : kind === 'advertise' ? 'Send inquiry' : 'Send message'}</span>
          <span className="btn-arrow-box" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12h15M13 6l6 6-6 6" />
            </svg>
          </span>
        </button>
        <p className={cx('meta mt-3', dark ? 'text-night-soft' : 'text-ink-soft')}>We only use your details to reply. See our privacy policy.</p>
      </div>
    </form>
  )
}
