'use client'

import { useEffect } from 'react'
import { LostSignal, lostSignalBody, lostSignalButton } from '@/components/errors/LostSignal'

/** When even the site's frame could not be made: it stands in place of the root layout. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <html lang="en">
      <body style={lostSignalBody}>
        <LostSignal
          digest={error.digest}
          tryAgain={
            <button type="button" onClick={() => reset()} style={lostSignalButton}>
              Try again
            </button>
          }
        />
      </body>
    </html>
  )
}
