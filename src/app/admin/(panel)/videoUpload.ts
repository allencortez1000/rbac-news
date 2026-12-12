// Sending a video from the admin's browser, with its progress: to the site's own server, or with
// the database (Supabase) straight to its storage. Used by the advertisers' and the seasonal video forms.
import { STORAGE_CACHE_SECONDS } from '@/lib/admin/uploads'
import { prepareVideoUpload } from '../actions'

/** Sends the video to the site with its progress; resolves with its address. */
export function uploadVideo(file: File, onProgress: (percent: number) => void): Promise<string> {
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
export async function uploadVideoDirect(file: File, onProgress: (percent: number) => void): Promise<string> {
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

export const megabytes = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`
