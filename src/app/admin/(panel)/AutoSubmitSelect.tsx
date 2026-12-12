'use client'

import type { ChangeEvent } from 'react'
import { cx } from '@/lib/cx'

interface AutoSubmitSelectProps {
  id: string
  name: string
  /** For screen readers; on screen, the options say what the box is for. */
  label: string
  value: string
  options: readonly (readonly [value: string, text: string])[]
  /** The id of the form it belongs to, when it is not inside it. */
  form?: string
  /** A cookie (for /admin) that keeps the choice for the next visit. */
  remember?: string
  /** Smaller, for the foot of the list. */
  compact?: boolean
  className?: string
}

/**
 * One of the list's choices (a section, an order, the stories per page…): picking one shows the
 * list again at once, from its first page. Without JavaScript, the Search button applies it.
 */
export function AutoSubmitSelect({ id, name, label, value, options, form, remember, compact, className }: AutoSubmitSelectProps) {
  function change(event: ChangeEvent<HTMLSelectElement>) {
    if (remember) document.cookie = `${remember}=${encodeURIComponent(event.target.value)}; path=/admin; max-age=${60 * 60 * 24 * 365}; samesite=lax`
    event.target.form?.requestSubmit()
  }
  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        key={value}
        id={id}
        name={name}
        form={form}
        defaultValue={value}
        autoComplete="off"
        onChange={change}
        className={cx(
          'cursor-pointer rounded-[2px] border border-field bg-paper-raised text-ink outline-none transition-colors focus-visible:border-ink',
          // Narrower on a phone, where two share a row. Its own sizes rather than controlClass's: given both, Tailwind lets text-[16px] win over text-[15px].
          compact ? 'h-9 pl-2.5 pr-7 text-[14px]' : 'h-11 w-full pl-2.5 pr-6 text-[15px] sm:pl-3.5 sm:pr-8 sm:text-[16px]',
        )}
      >
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </div>
  )
}
