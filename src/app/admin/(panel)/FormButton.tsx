'use client'

import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

/** A form's submit button that stays pressed while the form is being sent (the list's Hide, Show and Undo). */
export function FormButton({ children, label, title, className }: { children: ReactNode; label?: string; title?: string; className?: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} aria-label={label} title={title} className={className}>
      {children}
    </button>
  )
}
