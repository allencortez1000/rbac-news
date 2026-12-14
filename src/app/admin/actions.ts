'use server'

import { randomBytes } from 'node:crypto'
import { redirect } from 'next/navigation'
import { verifyPassword } from '@/lib/admin/auth'
import {
  checkUploadedVideo,
  directUploadAddress,
  dropUpload,
  findAccount,
  importLegacyChanges,
  keepUpload,
  listAds,
  listPrograms,
  listStories,
  moveAd as moveAdBy,
  putAd,
  putFeaturedProgram,
  putLive,
  putProgram,
  putSeasonal,
  putStory,
  readFeaturedProgram,
  readLive,
  setPickOrder,
  removeAd,
  removeProgram,
  removeStory,
  usingSupabase,
  videoMaxBytes,
} from '@/lib/admin/data'
import { currentAdmin, endSession, requireAdmin, sessionConfigured, startSession } from '@/lib/admin/session'
import { isReadOnlyError, type StoredAdVideo } from '@/lib/admin/store'
import { showFromForm, type ShowFormError } from '@/lib/admin/shows'
import { backToList } from '@/lib/admin/storyList'
import { fiveToday, fromManilaInput, manilaDayOf, refreshSite, slugify, storyFromForm, type StoryFormError } from '@/lib/admin/stories'
import { inPickOrder } from '@/components/home/todayPicks'
import { PICTURE_MAX_BYTES, PICTURE_TYPES, VIDEO_TYPES, uploadName } from '@/lib/admin/uploads'
import { getAuthors } from '@/lib/content'
import { currentTime } from '@/lib/now'
import { formatManilaMoment } from '@/lib/dates'
import { youtubeId } from '@/components/article/youtube'
import { isFacebookShareLink, isFacebookVideoUrl } from '@/lib/facebook-live'
import { checkYouTubeVideo, youtubeWatchUrl } from '@/lib/youtube-live'

const READ_ONLY =
  'This copy of the site cannot save. Without its database (Supabase: SUPABASE_URL and SUPABASE_SECRET_KEY), the admin keeps its changes in the .data folder of the computer that runs the site, and this server has no disk to write to (a host such as Netlify). Set up the database, or make the change on a computer that runs the site with npm run dev or npm start.'

function saveProblem(error: unknown): string {
  if (isReadOnlyError(error)) return READ_ONLY
  console.error('[admin] saving failed', error)
  return `Saving failed: ${error instanceof Error ? error.message : 'unknown error'}.`
}

/** A form's save or delete that went through: the page to open next (see landing). */
export interface Landing {
  next: string
  error?: undefined
  field?: undefined
}

/** A form's refusal: it has no page to open next. */
type Refused<Problem> = Problem & { next?: undefined }

/**
 * Where a form's save or delete ends: the page to show next. The form's script asks for the address
 * and opens it itself (landingAction in (panel)/busyWindow.ts), so that the window over the page
 * stays up until that page is on screen; a plain form post is sent there.
 */
function landing(form: FormData, href: string): Landing {
  if (form.get('via') === 'script') return { next: href }
  redirect(href)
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
  let user: Awaited<ReturnType<typeof findAccount>>
  try {
    user = await findAccount(username)
  } catch (error) {
    console.error('[admin] the accounts could not be read', error)
    return { error: 'The accounts could not be read from the database. Try again in a moment.', username, attempt: previous.attempt + 1 }
  }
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

export type StoryFormState = Refused<StoryFormError> | Landing | null

export async function saveStory(_previous: StoryFormState, form: FormData): Promise<StoryFormState> {
  const user = await requireAdmin()
  const id = String(form.get('id') ?? '') || null
  let savedId: string
  try {
    const stories = await listStories()
    const existing = id ? (stories.find((s) => s.article._id === id) ?? null) : null
    if (id && !existing) return { error: 'This story no longer exists: it may have been deleted.' }

    // A picture sent with the form is kept with the uploads and served at /uploads/<name>.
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
    const result = storyFromForm(form, { existing, stories, authors: await getAuthors(), username: user.username, uploadedImage, now: currentTime() })
    if ('error' in result) return result
    if (picture && pictureName) await keepUpload(pictureName, new Uint8Array(await picture.arrayBuffer()))
    await putStory(result, existing)
    savedId = result._id
  } catch (error) {
    return { error: saveProblem(error) }
  }
  refreshSite()
  return landing(form, `/admin?saved=${encodeURIComponent(savedId)}`)
}

export async function deleteStory(_previous: StoryFormState, form: FormData): Promise<StoryFormState> {
  await requireAdmin()
  const id = String(form.get('id') ?? '')
  try {
    await removeStory(id)
  } catch (error) {
    return { error: saveProblem(error) }
  }
  refreshSite()
  return landing(form, '/admin?deleted=1')
}

// The buttons on the list of stories. Each goes back to the view of the list it was pressed in.

const GONE = 'This story no longer exists: it may have been deleted.'

/**
 * Where a button of the list ends: the list again, with a notice. The page's script (ActionForm)
 * asks for the address and opens it itself, so that its window over the page stays up until the
 * list is back; a plain form post (before the script has loaded) is sent there.
 */
function landOn(form: FormData, href: string): string {
  if (form.get('via') === 'script') return href
  redirect(href)
}

/** Hides a story from the site, or shows it (a scheduled one goes out at once). */
export async function setStoryShown(form: FormData): Promise<string> {
  const user = await requireAdmin()
  const id = String(form.get('id') ?? '')
  const show = form.get('show') === '1'
  let notice: Record<string, string>
  try {
    const existing = (await listStories()).find((s) => s.article._id === id)
    if (!existing) notice = { problem: GONE }
    else {
      if (existing.published !== show) {
        // Put out before its time, a scheduled story is dated now.
        const now = currentTime()
        const early = show && existing.schedule === 'scheduled' && Date.parse(existing.article.publishedAt) > now.getTime()
        const article = { ...existing.article, ...(early ? { publishedAt: now.toISOString() } : {}) }
        await putStory({ ...article, published: show, schedule: null, filler: existing.filler, savedAt: now.toISOString(), savedBy: user.username }, existing)
        refreshSite()
      }
      notice = { did: !show ? 'hid' : existing.schedule === 'scheduled' ? 'out' : 'showed', story: id }
    }
  } catch (error) {
    notice = { problem: saveProblem(error) }
  }
  return landOn(form, backToList(form.get('back'), notice))
}

/** Cancels a story's schedule (the head's review, R4): it stays in the admin, hidden, until shown or scheduled again. */
export async function cancelSchedule(form: FormData): Promise<string> {
  const user = await requireAdmin()
  const id = String(form.get('id') ?? '')
  let notice: Record<string, string>
  try {
    const existing = (await listStories()).find((s) => s.article._id === id)
    if (!existing) notice = { problem: GONE }
    else if (existing.schedule !== 'scheduled') notice = { problem: existing.published ? `“${existing.article.title}” already went out.` : `“${existing.article.title}” is not scheduled.` }
    else {
      await putStory({ ...existing.article, published: false, schedule: null, filler: existing.filler, savedAt: new Date().toISOString(), savedBy: user.username }, existing)
      notice = { did: 'unscheduled', story: id }
    }
  } catch (error) {
    notice = { problem: saveProblem(error) }
  }
  return landOn(form, backToList(form.get('back'), notice))
}

/** Deletes a story for good (its button asks first). */
export async function deleteStoryFromList(form: FormData): Promise<string> {
  await requireAdmin()
  const id = String(form.get('id') ?? '')
  let notice: Record<string, string>
  try {
    const existing = (await listStories()).find((s) => s.article._id === id)
    if (!existing) notice = { problem: GONE }
    else {
      await removeStory(id)
      refreshSite()
      notice = { deleted: existing.article.title }
    }
  } catch (error) {
    notice = { problem: saveProblem(error) }
  }
  return landOn(form, backToList(form.get('back'), notice))
}

/** Moves one of today's "5 things today" picks a place up or down; every pick of today then has its place. */
export async function movePick(form: FormData): Promise<string> {
  const user = await requireAdmin()
  const id = String(form.get('id') ?? '')
  const step = form.get('direction') === 'up' ? -1 : 1
  let notice: Record<string, string> = {}
  try {
    const stories = await listStories()
    const { today } = fiveToday(stories, null, currentTime())
    const picks = inPickOrder(stories.filter((s) => s.published && s.article.top5 && manilaDayOf(s.article.publishedAt) === today).map((s) => s.article))
    const at = picks.findIndex((a) => a._id === id)
    const to = at + step
    if (at === -1) notice = { problem: 'This story is no longer in “5 things today”.' }
    else if (to >= 0 && to < picks.length) {
      ;[picks[at], picks[to]] = [picks[to], picks[at]]
      await setPickOrder(
        picks.map((a) => a._id),
        user.username,
      )
      refreshSite()
    }
  } catch (error) {
    notice = { problem: saveProblem(error) }
  }
  return landOn(form, backToList(form.get('back'), notice))
}

/** Copies what the admin saved before the site had its database (on Netlify, in Netlify Blobs) into the database. */
export async function copyLegacyChanges(form: FormData): Promise<string> {
  const user = await requireAdmin()
  let copied: Awaited<ReturnType<typeof importLegacyChanges>>
  try {
    copied = await importLegacyChanges(user.username)
  } catch (error) {
    return landOn(form, `/admin?problem=${encodeURIComponent(saveProblem(error))}`)
  }
  refreshSite()
  return landOn(form, `/admin?copied=${copied.stories + copied.ads}`)
}

/** What a form's save did, for the window that says so (NoticeDialog): in a few words, then the rest. */
export interface Done {
  title: string
  text: string
  /** Saved, but not shown as it was meant to be: the window says it in red. */
  attention?: boolean
}

// ── Facebook live ─────────────────────────────────────────────────────────

export interface LiveFormState {
  error: string | null
  done: Done | null
  /** What is saved now: an empty address when no live is set. */
  live: { url: string; title: string }
}

/** Saves or ends the Facebook live ("platform" facebook) or the YouTube live ("platform" youtube) set by hand. */
export async function saveLive(previous: LiveFormState, form: FormData): Promise<LiveFormState> {
  const user = await requireAdmin()
  const youtube = form.get('platform') === 'youtube'
  const name = youtube ? 'YouTube' : 'Facebook'
  const clear = form.get('intent') === 'clear'
  let url = String(form.get('url') ?? '').trim()
  let title = String(form.get('title') ?? '').trim()
  const refuse = (error: string): LiveFormState => ({ error, done: null, live: previous.live })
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
    await putLive(youtube ? 'youtube' : 'facebook', clear ? null : { url, title }, user.username)
  } catch (error) {
    return refuse(saveProblem(error))
  }
  refreshSite()
  return clear
    ? {
        error: null,
        done: {
          title: 'Ended',
          text: `The ${name} live comes off the site within half a minute, also off the pages open in this browser. Pages already open on other computers and phones drop it within about two minutes.`,
        },
        live: { url: '', title: '' },
      }
    : {
        error: null,
        done: {
          title: 'Saved',
          text: `The broadcast shows on the site within half a minute, also on the pages open in this browser. Pages already open on other computers and phones show it within about two minutes.${note}`,
        },
        live: { url, title },
      }
}

// ── the seasonal video ────────────────────────────────────────────────────

export interface SeasonalFormState {
  error: string | null
  field?: string
  done: Done | null
  /** What is saved now: the video, whether it is switched on, and from when until when (ISO instants, or null). */
  seasonal: { url: string; title: string; on: boolean; startsAt: string | null; endsAt: string | null } | null
}

/**
 * Saves the seasonal greeting video (the head's review, R7): a video already uploaded (see
 * prepareVideoUpload), or a Facebook or YouTube video's address; its title; whether the home page
 * shows it; and its dates, typed in Philippine time: from (empty: at once) and until (empty: until it
 * is switched off). The home page plays it in its banner while nothing is live, and in its Live slot
 * while RBAC is live. "remove" takes it away, with its file.
 */
export async function saveSeasonal(previous: SeasonalFormState, form: FormData): Promise<SeasonalFormState> {
  const user = await requireAdmin()
  const text = (name: string) => String(form.get(name) ?? '').trim()
  const refuse = (error: string, field?: string): SeasonalFormState => ({ error, field, done: null, seasonal: previous.seasonal })
  let saved: SeasonalFormState['seasonal']
  try {
    saved = (await readLive()).seasonal
  } catch (error) {
    return refuse(saveProblem(error))
  }

  if (form.get('intent') === 'remove') {
    try {
      await putSeasonal(null, user.username)
    } catch (error) {
      return refuse(saveProblem(error))
    }
    await dropUpload(uploadName(saved?.url)).catch(() => undefined)
    refreshSite()
    return { error: null, done: { title: 'Removed', text: 'The home page no longer plays it.' }, seasonal: null }
  }

  const on = form.get('on') === 'on'
  const now = currentTime().getTime()
  const startsAt = text('startsAt') ? fromManilaInput(text('startsAt')) : null
  const endsAt = text('endsAt') ? fromManilaInput(text('endsAt')) : null
  if (text('startsAt') && !startsAt) return refuse('Give the start as a date and a time, or leave it empty.', 'seasonal-starts')
  if (text('endsAt') && !endsAt) return refuse('Give the end as a date and a time, or leave it empty.', 'seasonal-ends')
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) return refuse('The end must come after the start.', 'seasonal-ends')
  // A new end already past is a mistake; one saved before, kept while the video is switched off or changed, is not.
  const endChanged = !saved?.endsAt || !endsAt || Date.parse(endsAt) !== Date.parse(saved.endsAt)
  if (on && endsAt && endChanged && Date.parse(endsAt) <= now)
    return refuse('That end has passed: give a later one, or leave it empty to show the video until you switch it off.', 'seasonal-ends')

  const uploaded = text('video')
  let link = text('link')
  let url: string
  if (uploaded) {
    const name = uploadName(uploaded)
    if (!name) return refuse('The video was not uploaded: choose it again.', 'seasonal-file')
    if (`/uploads/${name}` !== saved?.url) {
      const check = await checkUploadedVideo(name)
      if (check === 'missing') return refuse('The uploaded video is missing: choose it again.', 'seasonal-file')
      if (check === 'not-video') return refuse('That file is not a video the site can play. Save or export it as MP4 and try again.', 'seasonal-file')
    }
    url = `/uploads/${name}`
  } else if (link) {
    const videoId = youtubeId(link)
    if (videoId) {
      const check = await checkYouTubeVideo(videoId)
      if (check.ok === false)
        return refuse(
          check.problem === 'not-found'
            ? 'YouTube does not know this video: check the address.'
            : 'YouTube will not show this video on other sites: in YouTube Studio, make it Public or Unlisted and tick “Allow embedding”, then try again.',
          'seasonal-link',
        )
      link = youtubeWatchUrl(videoId)
    } else if (isFacebookShareLink(link)) {
      return refuse('That is a Share link, which Facebook’s player cannot show. Open the video on facebook.com and copy the address from the browser bar (…/videos/1234…/).', 'seasonal-link')
    } else if (!isFacebookVideoUrl(link)) {
      return refuse('Give the address of a video on YouTube or Facebook, or upload the video.', 'seasonal-link')
    }
    url = link
  } else if (saved?.url) {
    url = saved.url
  } else {
    return refuse('Upload the video, or paste its address on Facebook or YouTube.', 'seasonal-file')
  }

  const seasonal = { url, title: text('title'), on, startsAt, endsAt }
  try {
    await putSeasonal(seasonal, user.username)
  } catch (error) {
    return refuse(saveProblem(error))
  }
  // The file of the video it replaces.
  if (saved?.url && saved.url !== url) await dropUpload(uploadName(saved.url)).catch(() => undefined)
  refreshSite()
  const when = (iso: string) => formatManilaMoment(iso, new Date(now))
  const where = 'in its banner while nothing is live, and in the Live slot while RBAC is live'
  return {
    error: null,
    done: !on
      ? { title: 'Saved, switched off', text: 'The home page does not show it until you switch it on.' }
      : endsAt && Date.parse(endsAt) <= now
        ? { title: 'Saved, but not on the home page', text: `Its end (${when(endsAt)}) has passed, so the home page does not show it: give a later end, or empty it.`, attention: true }
        : startsAt && Date.parse(startsAt) > now
          ? { title: 'Saved', text: `The home page plays it from ${when(startsAt)}${endsAt ? ` until ${when(endsAt)}` : ''}, ${where}.` }
          : { title: 'Saved', text: `The home page plays it ${endsAt ? `until ${when(endsAt)}` : 'from now on'}, ${where}, within half a minute.` },
    seasonal,
  }
}

// ── shows ─────────────────────────────────────────────────────────────────

export type ShowFormState = Refused<ShowFormError> | Landing | null

const SHOW_GONE = 'This show no longer exists: it may have been deleted.'

/**
 * Saves a show (the head's review, R9): its name, host, description, times on air and picture,
 * and whether the home page features it. One show is featured at a time: featuring this one stops
 * featuring the one before.
 */
export async function saveShow(_previous: ShowFormState, form: FormData): Promise<ShowFormState> {
  const user = await requireAdmin()
  const id = String(form.get('id') ?? '') || null

  const file = form.get('pictureFile')
  const picture = file instanceof File && file.size > 0 ? file : null
  let pictureName: string | null = null
  if (picture) {
    const extension = PICTURE_TYPES[picture.type]
    if (!extension) return { error: 'The picture must be a JPEG, PNG, WebP or GIF file.', field: 'pictureFile' }
    if (picture.size > PICTURE_MAX_BYTES) return { error: 'The picture is larger than 4 MB: make it smaller and try again.', field: 'pictureFile' }
    pictureName = `${slugify(String(form.get('title') ?? '')).slice(0, 50) || 'show'}-${randomBytes(4).toString('hex')}.${extension}`
  }

  let savedId: string
  const unused: (string | null)[] = []
  try {
    const programs = await listPrograms()
    const existing = id ? (programs.find((p) => p.program._id === id) ?? null) : null
    if (id && !existing) return { error: SHOW_GONE }
    const show = showFromForm(form, {
      existing,
      programs,
      username: user.username,
      uploadedPicture: pictureName ? `/uploads/${pictureName}` : null,
      slugify,
      newId: `program-${randomBytes(6).toString('hex')}`,
      now: currentTime(),
    })
    if ('error' in show) return show
    if (picture && pictureName) await keepUpload(pictureName, new Uint8Array(await picture.arrayBuffer()))
    await putProgram(show)
    const featured = await readFeaturedProgram()
    const feature = form.get('featured') === 'on'
    if (feature && featured !== show.slug) await putFeaturedProgram(show.slug, user.username)
    if (!feature && featured === show.slug) await putFeaturedProgram(null, user.username)
    // The picture it no longer uses (never one that came with the site).
    if (existing && existing.program.coverArt.url !== show.coverArt.url) unused.push(uploadName(existing.program.coverArt.url))
    savedId = show._id
  } catch (error) {
    return { error: saveProblem(error) }
  }
  await Promise.all(unused.map((name) => dropUpload(name).catch(() => undefined)))
  refreshSite()
  return landing(form, `/admin/shows?saved=${encodeURIComponent(savedId)}`)
}

/** Deletes a show for good, with its past episodes; the home page stops featuring it. */
export async function deleteShow(_previous: ShowFormState, form: FormData): Promise<ShowFormState> {
  const user = await requireAdmin()
  const id = String(form.get('id') ?? '')
  let title: string
  try {
    const existing = (await listPrograms()).find((p) => p.program._id === id)
    if (!existing) return { error: SHOW_GONE }
    title = existing.program.title
    await removeProgram(id)
    if ((await readFeaturedProgram()) === existing.program.slug) await putFeaturedProgram(null, user.username)
    await dropUpload(uploadName(existing.program.coverArt.url)).catch(() => undefined)
  } catch (error) {
    return { error: saveProblem(error) }
  }
  refreshSite()
  return landing(form, `/admin/shows?deleted=${encodeURIComponent(title)}`)
}

// ── advertisers' videos ───────────────────────────────────────────────────

export type AdFormState = Refused<StoryFormError> | Landing | null

const megabytes = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${Math.round(bytes / 1024 / 1024)} MB`)

/**
 * With the database's storage: where the admin's browser sends a video, straight to the storage
 * (see directUploadAddress in src/lib/admin/data.ts), and the address it will have on the site.
 */
export async function prepareVideoUpload(file: { type: string; name: string; size: number }): Promise<{ uploadUrl: string; url: string } | { error: string }> {
  if (!(await currentAdmin())) return { error: 'You are signed out: sign in again, then upload the video.' }
  if (!usingSupabase()) return { error: 'This copy of the site takes videos through its own server: reload the page and try again.' }
  const extension = VIDEO_TYPES[file.type]
  if (!extension) return { error: 'The video must be an MP4 or WebM file. Save or export it as MP4 first.' }
  if (!(file.size > 0)) return { error: 'That file is empty: choose the video again.' }
  if (file.size > videoMaxBytes()) return { error: `The video is ${megabytes(file.size)}, and the most the site takes is ${megabytes(videoMaxBytes())}: make it shorter or smaller and try again.` }
  const name = `${slugify(String(file.name).replace(/\.[^.]*$/, '')).slice(0, 50) || 'video'}-${randomBytes(4).toString('hex')}.${extension}`
  try {
    return { uploadUrl: await directUploadAddress(name), url: `/uploads/${name}` }
  } catch (error) {
    console.error('[admin] the video upload could not start', error)
    return { error: 'The upload could not start: the storage did not answer. Try again in a moment.' }
  }
}

/** Saves an advertiser's video: its details, the video already uploaded (see ads/upload/route.ts or prepareVideoUpload), and a picture shown before it plays. */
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
    const ads = await listAds()
    const existing = id ? ads.find((ad) => ad.id === id) : undefined
    if (id && !existing) return { error: 'This video no longer exists: it may have been deleted.' }
    if (!existing && !video) return { error: 'Choose the video to upload.', field: 'videoFile' }
    if (video && video !== uploadName(existing?.video)) {
      const check = await checkUploadedVideo(video)
      if (check === 'missing') return { error: 'The uploaded video is missing: choose it again.', field: 'videoFile' }
      if (check === 'not-video') return { error: 'That file is not a video the site can play. Save or export it as MP4 and try again.', field: 'videoFile' }
    }
    if (poster && posterName) await keepUpload(posterName, new Uint8Array(await poster.arrayBuffer()))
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
    await putAd(ad)
    // Files the video no longer uses.
    if (existing && existing.video !== ad.video) unused.push(uploadName(existing.video))
    if (existing?.poster && existing.poster !== ad.poster) unused.push(uploadName(existing.poster))
  } catch (error) {
    return { error: saveProblem(error) }
  }
  await Promise.all(unused.map((name) => dropUpload(name).catch(() => undefined)))
  refreshSite()
  return landing(form, '/admin/ads?saved=1')
}

export async function deleteAd(_previous: AdFormState, form: FormData): Promise<AdFormState> {
  await requireAdmin()
  const id = String(form.get('id') ?? '')
  let removed: StoredAdVideo | undefined
  try {
    removed = await removeAd(id)
  } catch (error) {
    return { error: saveProblem(error) }
  }
  if (removed) await Promise.all([dropUpload(uploadName(removed.video)), dropUpload(uploadName(removed.poster))].map((p) => p.catch(() => undefined)))
  refreshSite()
  return landing(form, '/admin/ads?deleted=1')
}

/** Moves a video one place up or down on the Advertise page (a button of the list: see landOn). */
export async function moveAd(form: FormData): Promise<string> {
  await requireAdmin()
  const id = String(form.get('id') ?? '')
  try {
    await moveAdBy(id, form.get('direction') === 'up' ? -1 : 1)
  } catch (error) {
    return landOn(form, `/admin/ads?problem=${encodeURIComponent(saveProblem(error))}`)
  }
  refreshSite()
  return landOn(form, '/admin/ads')
}
