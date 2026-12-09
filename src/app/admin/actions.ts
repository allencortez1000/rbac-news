'use server'

import { randomBytes } from 'node:crypto'
import { mkdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { redirect } from 'next/navigation'
import { verifyPassword } from '@/lib/admin/auth'
import { endSession, requireAdmin, sessionConfigured, startSession } from '@/lib/admin/session'
import { adminStories, isReadOnlyError, readAdminStore, removeUpload, updateAdminStore, uploadsDir, type StoredAdVideo } from '@/lib/admin/store'
import { refreshSite, slugify, storyFromForm, type StoryFormError } from '@/lib/admin/stories'
import { PICTURE_MAX_BYTES, PICTURE_TYPES, uploadName } from '@/lib/admin/uploads'
import { findAdminUser } from '@/lib/admin/users'
import { getAuthors } from '@/lib/content'
import { seedArticles } from '@/lib/content/seed'
import { youtubeId } from '@/components/article/youtube'
import { isFacebookShareLink, isFacebookVideoUrl } from '@/lib/facebook-live'
import { checkYouTubeVideo, youtubeWatchUrl } from '@/lib/youtube-live'

const READ_ONLY =
  'This copy of the site cannot save. Until the database is connected, the admin keeps its changes in the .data folder of the computer that runs the site, and this server has no disk to write to (a host such as Netlify). Make the change on a computer that runs the site with npm run dev or npm start.'

function saveProblem(error: unknown): string {
  if (isReadOnlyError(error)) return READ_ONLY
  console.error('[admin] saving failed', error)
  return `Saving failed: ${error instanceof Error ? error.message : 'unknown error'}.`
}

// ── signing in ────────────────────────────────────────────────────────────

export interface SignInState {
  error: string | null
  username: string
  /** Counts failed tries, to reset the form after each. */
  attempt: number
}

export async function signIn(previous: SignInState, form: FormData): Promise<SignInState> {
  const username = String(form.get('username') ?? '').trim()
  const password = String(form.get('password') ?? '')
  if (!sessionConfigured()) return { error: 'Sign-in is not set up on this server yet: see the note above.', username, attempt: previous.attempt + 1 }
  const user = findAdminUser(username)
  if (!username || !password || !verifyPassword(password, user?.passwordHash) || !user) {
    // A pause makes guessing passwords slow.
    await new Promise((resolve) => setTimeout(resolve, 600))
    return { error: 'Wrong username or password.', username, attempt: previous.attempt + 1 }
  }
  await startSession(user)
  redirect('/admin')
}

export async function signOut(): Promise<void> {
  await endSession()
  redirect('/admin/login')
}

// ── stories ───────────────────────────────────────────────────────────────

export type StoryFormState = StoryFormError | null

export async function saveStory(_previous: StoryFormState, form: FormData): Promise<StoryFormState> {
  const user = await requireAdmin()
  const id = String(form.get('id') ?? '') || null
  let savedId: string
  try {
    const stories = adminStories(seedArticles(), await readAdminStore())
    const existing = id ? (stories.find((s) => s.article._id === id) ?? null) : null
    if (id && !existing) return { error: 'This story no longer exists: it may have been deleted.' }

    // A picture sent with the form is kept in .data/uploads and served at /uploads/<name>.
    const file = form.get('imageFile')
    const picture = file instanceof File && file.size > 0 ? file : null
    let pictureName: string | null = null
    if (picture) {
      const extension = PICTURE_TYPES[picture.type]
      if (!extension) return { error: 'The picture must be a JPEG, PNG, WebP or GIF file.', field: 'imageFile' }
      if (picture.size > PICTURE_MAX_BYTES) return { error: 'The picture is larger than 4 MB: make it smaller and try again.', field: 'imageFile' }
      pictureName = `${slugify(String(form.get('title') ?? '')).slice(0, 50) || 'picture'}-${randomBytes(4).toString('hex')}.${extension}`
    }

    const uploadedImage = pictureName ? `/uploads/${pictureName}` : null
    const result = storyFromForm(form, { existing, stories, authors: await getAuthors(), username: user.username, uploadedImage })
    if ('error' in result) return result
    if (picture && pictureName) {
      await mkdir(uploadsDir(), { recursive: true })
      await writeFile(path.join(uploadsDir(), pictureName), Buffer.from(await picture.arrayBuffer()))
    }
    await updateAdminStore((store) => {
      store.articles[result._id] = result
    })
    savedId = result._id
  } catch (error) {
    return { error: saveProblem(error) }
  }
  refreshSite()
  redirect(`/admin?saved=${encodeURIComponent(savedId)}`)
}

export async function deleteStory(_previous: StoryFormState, form: FormData): Promise<StoryFormState> {
  await requireAdmin()
  const id = String(form.get('id') ?? '')
  const builtIn = seedArticles().some((a) => a._id === id)
  try {
    await updateAdminStore((store) => {
      delete store.articles[id]
      if (builtIn && !store.deleted.includes(id)) store.deleted.push(id)
    })
  } catch (error) {
    return { error: saveProblem(error) }
  }
  refreshSite()
  redirect('/admin?deleted=1')
}

// ── Facebook live ─────────────────────────────────────────────────────────

export interface LiveFormState {
  error: string | null
  message: string | null
  /** What is saved now: an empty address when no live is set. */
  live: { url: string; title: string }
}

/** Saves or ends the Facebook live ("platform" facebook) or the YouTube live ("platform" youtube) set by hand. */
export async function saveLive(previous: LiveFormState, form: FormData): Promise<LiveFormState> {
  await requireAdmin()
  const youtube = form.get('platform') === 'youtube'
  const name = youtube ? 'YouTube' : 'Facebook'
  const clear = form.get('intent') === 'clear'
  let url = String(form.get('url') ?? '').trim()
  let title = String(form.get('title') ?? '').trim()
  const refuse = (error: string): LiveFormState => ({ error, message: null, live: previous.live })
  let note = ''

  if (!clear && !url) return refuse('Paste the address of the live video, or press “End the live” to take it off the site.')
  if (!clear && !youtube) {
    if (isFacebookShareLink(url))
      return refuse('That is a Share link, which Facebook’s player cannot show. Open the live video on facebook.com and copy the address from the browser bar (…/videos/1234…/).')
    if (!isFacebookVideoUrl(url)) return refuse('That is not the address of a video on facebook.com (it should start with https://www.facebook.com/).')
  }
  if (!clear && youtube) {
    const videoId = youtubeId(url)
    if (!videoId)
      return refuse(
        'That is not the address of a video on YouTube. Open the live video and copy its address (youtube.com/watch?v=… or youtube.com/live/…). The channel’s own address is not needed: the site finds a public live on the channel by itself.',
      )
    // Ask YouTube first, so the site never shows "Video unavailable".
    const check = await checkYouTubeVideo(videoId)
    if (check.ok === false)
      return refuse(
        check.problem === 'not-found'
          ? 'YouTube does not know this video: check the address. A video that was removed cannot be shown either.'
          : 'YouTube will not show this video on other sites: it is private, or embedding is turned off. In YouTube Studio, make it Public or Unlisted and tick “Allow embedding”, then try again.',
      )
    if (check.ok === null) note = ' YouTube could not be asked whether the video can be shown on other sites: look at the home page to be sure.'
    url = youtubeWatchUrl(videoId)
    if (!title && check.ok) title = check.title ?? ''
  }

  try {
    await updateAdminStore((store) => {
      if (youtube) store.youtube = clear ? null : { url, title }
      else store.live = clear ? null : { facebookUrl: url, facebookTitle: title }
    })
  } catch (error) {
    return refuse(saveProblem(error))
  }
  refreshSite()
  return clear
    ? {
        error: null,
        message: `Ended: the ${name} live is off the site, and off the pages open in this browser. Pages already open on other computers and phones drop it within about two minutes.`,
        live: { url: '', title: '' },
      }
    : {
        error: null,
        message: `Saved: the broadcast is on the site now, also on the pages open in this browser. Pages already open on other computers and phones show it within about two minutes.${note}`,
        live: { url, title },
      }
}

// ── advertisers' videos ───────────────────────────────────────────────────

export type AdFormState = StoryFormError | null

/** Saves an advertiser's video: its details, the video already uploaded (see ads/upload/route.ts), and a picture shown before it plays. */
export async function saveAd(_previous: AdFormState, form: FormData): Promise<AdFormState> {
  const user = await requireAdmin()
  const text = (name: string) => String(form.get(name) ?? '').trim()
  const id = text('id') || null
  const advertiser = text('advertiser')
  if (!advertiser) return { error: 'Write the advertiser’s name.', field: 'advertiser' }
  const video = uploadName(text('video'))
  if (text('video') && !video) return { error: 'The video was not uploaded: choose it again.', field: 'videoFile' }

  const file = form.get('posterFile')
  const poster = file instanceof File && file.size > 0 ? file : null
  let posterName: string | null = null
  if (poster) {
    const extension = PICTURE_TYPES[poster.type]
    if (!extension) return { error: 'The picture must be a JPEG, PNG, WebP or GIF file.', field: 'posterFile' }
    if (poster.size > PICTURE_MAX_BYTES) return { error: 'The picture is larger than 4 MB: make it smaller and try again.', field: 'posterFile' }
    posterName = `${slugify(advertiser).slice(0, 50) || 'ad'}-poster-${randomBytes(4).toString('hex')}.${extension}`
  }

  const unused: (string | null)[] = []
  try {
    const store = await readAdminStore()
    const existing = id ? store.ads.find((ad) => ad.id === id) : undefined
    if (id && !existing) return { error: 'This video no longer exists: it may have been deleted.' }
    if (!existing && !video) return { error: 'Choose the video to upload.', field: 'videoFile' }
    if (video && !(await stat(path.join(uploadsDir(), video)).then(() => true, () => false)))
      return { error: 'The uploaded video is missing: choose it again.', field: 'videoFile' }
    if (poster && posterName) {
      await mkdir(uploadsDir(), { recursive: true })
      await writeFile(path.join(uploadsDir(), posterName), Buffer.from(await poster.arrayBuffer()))
    }
    const keepPoster = existing?.poster && form.get('removePoster') !== 'on' ? existing.poster : null
    const ad: StoredAdVideo = {
      id: existing?.id ?? `ad-${randomBytes(6).toString('hex')}`,
      advertiser,
      title: text('title') || advertiser,
      description: text('description') || null,
      video: video ? `/uploads/${video}` : existing!.video,
      poster: posterName ? `/uploads/${posterName}` : keepPoster,
      published: form.get('published') === 'on',
      savedAt: new Date().toISOString(),
      savedBy: user.username,
    }
    await updateAdminStore((s) => {
      const at = s.ads.findIndex((a) => a.id === ad.id)
      // A new video goes first on the page.
      if (at === -1) s.ads.unshift(ad)
      else s.ads[at] = ad
    })
    // Files the video no longer uses.
    if (existing && existing.video !== ad.video) unused.push(uploadName(existing.video))
    if (existing?.poster && existing.poster !== ad.poster) unused.push(uploadName(existing.poster))
  } catch (error) {
    return { error: saveProblem(error) }
  }
  await Promise.all(unused.map((name) => removeUpload(name).catch(() => undefined)))
  refreshSite()
  redirect('/admin/ads?saved=1')
}

export async function deleteAd(_previous: AdFormState, form: FormData): Promise<AdFormState> {
  await requireAdmin()
  const id = String(form.get('id') ?? '')
  let removed: StoredAdVideo | undefined
  try {
    await updateAdminStore((s) => {
      removed = s.ads.find((ad) => ad.id === id)
      s.ads = s.ads.filter((ad) => ad.id !== id)
    })
  } catch (error) {
    return { error: saveProblem(error) }
  }
  if (removed) await Promise.all([removeUpload(uploadName(removed.video)), removeUpload(uploadName(removed.poster))].map((p) => p.catch(() => undefined)))
  refreshSite()
  redirect('/admin/ads?deleted=1')
}

/** Moves a video one place up or down on the Advertise page. */
export async function moveAd(form: FormData): Promise<void> {
  await requireAdmin()
  const id = String(form.get('id') ?? '')
  const step = form.get('direction') === 'up' ? -1 : 1
  try {
    await updateAdminStore((s) => {
      const at = s.ads.findIndex((ad) => ad.id === id)
      const to = at + step
      if (at === -1 || to < 0 || to >= s.ads.length) return
      ;[s.ads[at], s.ads[to]] = [s.ads[to], s.ads[at]]
    })
  } catch (error) {
    redirect(`/admin/ads?problem=${encodeURIComponent(saveProblem(error))}`)
  }
  refreshSite()
  redirect('/admin/ads')
}
