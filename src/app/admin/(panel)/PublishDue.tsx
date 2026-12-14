'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/**
 * Shown while a scheduled story is past its time: asks the site to put it out (src/app/api/scheduled),
 * then shows the list again. Supabase's cron does this every minute; this covers a minute it missed,
 * or a site whose cron is not set up yet.
 */
export function PublishDue() {
  const router = useRouter()
  useEffect(() => {
    let left = false
    fetch('/api/scheduled', { method: 'POST' })
      .then((response) => {
        if (response.ok && !left) router.refresh()
      })
      .catch(() => undefined)
    return () => {
      left = true
    }
  }, [router])
  return null
}
