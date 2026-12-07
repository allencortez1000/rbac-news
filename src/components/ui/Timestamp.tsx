'use client'

import { useEffect, useState } from 'react'
import { formatLongDate, relativeTime } from '@/lib/dates'

/** A <time> that reads "42 min ago" and keeps itself current. */
export function Timestamp({ iso, className, prefix }: { iso: string; className?: string; prefix?: string }) {
  const [text, setText] = useState(() => relativeTime(iso))
  useEffect(() => {
    setText(relativeTime(iso))
    const id = window.setInterval(() => setText(relativeTime(iso)), 60000)
    return () => window.clearInterval(id)
  }, [iso])
  return (
    <time dateTime={iso} title={`${formatLongDate(iso)} (${iso})`} className={className} suppressHydrationWarning>
      {`${prefix ?? ''}${text}`}
    </time>
  )
}
