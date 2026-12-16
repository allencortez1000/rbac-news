import Head from 'next/head'
import { LostSignal, lostSignalBody, lostSignalButton } from '@/components/errors/LostSignal'

/**
 * The page Next serves, as a static file, when a cached page (a story, a section) fails its first
 * render, for instance while the database does not answer: error.tsx only runs once the app is
 * loaded. Without this file it would be Next's bare "500 | Internal Server Error".
 */
export default function ServerError() {
  return (
    <div style={lostSignalBody}>
      <Head>
        <title>We lost the signal · RBAC News</title>
        <meta name="robots" content="noindex" />
        <style>{"body{margin:0}"}</style>
      </Head>
      <LostSignal
        tryAgain={
          // The same address again: the page is usually back in a moment.
          <a href="" style={lostSignalButton}>
            Try again
          </a>
        }
      />
    </div>
  )
}
