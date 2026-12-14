/**
 * The story form of the admin: an article as form values, and form values back into an article.
 * The text is edited as plain paragraphs; a story's other parts (its video, its live updates,
 * tags, pictures in the text) are kept as they are.
 */
import { randomBytes } from 'node:crypto'
import { revalidatePath, revalidateTag } from 'next/cache'
import { SUPABASE_CACHE_TAG } from '../supabase/server'
import { readingMinutes } from '../content/text'
import type { Article, Author, BodyBlock, Section } from '../content/types'
import { LANDSCAPE_CROP, PORTRAIT_CROP, isPortrait } from '../image-loader'
import { SECTION_LABELS, isSection } from '../sections'
import { isScheduled } from './scheduled'
import type { AdminStory, StoredArticle } from './store'

/** Publish now, schedule (out by itself at its date and time: the head's review, R4), or keep hidden. */
export type PublishMode = 'now' | 'schedule' | 'hidden'

export interface StoryFormValues {
  /** Null for a new story. */
  id: string | null
  title: string
  slug: string
  section: Section
  kicker: string
  dek: string
  author: string
  /** "YYYY-MM-DDTHH:mm", Manila time, for <input type="datetime-local">. */
  publishedAt: string
  imageUrl: string
  /** The photo mode (the head's review, R6): a portrait picture is shown whole, a landscape one fills its frame. */
  imageMode: 'portrait' | 'landscape'
  imageAlt: string
  imageCaption: string
  imageCredit: string
  /** Paragraphs, separated by an empty line. */
  body: string
  videoUrl: string
  videoCaption: string
  sourceUrl: string
  breaking: boolean
  top5: boolean
  featured: boolean
  documentary: boolean
  publish: PublishMode
  /** An hourly filler (see src/lib/admin/scheduled.ts). */
  filler: boolean
  /** Parts of the text other than paragraphs and the video (pictures, quotes, embeds), kept as they are. */
  otherParts: number
}

/** The picture a story without one shows. */
export const PLACEHOLDER_IMAGE = { url: '/brand/og-default.png', alt: 'RBAC News' }

const MANILA_OFFSET = '+08:00'

/** An instant as "YYYY-MM-DDTHH:mm" in Manila (UTC+8 all year: no daylight saving time). */
export function toManilaInput(iso: string): string {
  return new Date(new Date(iso).getTime() + 8 * 3600_000).toISOString().slice(0, 16)
}

/** The Manila date of an instant, "2026-12-12". */
export function manilaDayOf(iso: string): string {
  return toManilaInput(iso).slice(0, 10)
}

/** "5 things today" as it stands: today's Manila date, and how many other stories on the site are picked for it today. */
export function fiveToday(stories: AdminStory[], exceptId: string | null, now: Date): { today: string; others: number } {
  const today = manilaDayOf(now.toISOString())
  const others = stories.filter((s) => s.published && s.article.top5 && s.article._id !== exceptId && manilaDayOf(s.article.publishedAt) === today).length
  return { today, others }
}

/** How far ahead a story published now may be dated (clocks differ a little). */
const AHEAD_MS = 5 * 60_000

/** A Manila date and time typed in a form ("2026-12-12T09:00", as <input type="datetime-local"> gives it), as an ISO instant; null when it is not one. */
export function fromManilaInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null
  const date = new Date(`${value}:00${MANILA_OFFSET}`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

const isParagraph = (b: BodyBlock) => b._type === 'block'
const blockText = (b: BodyBlock) => ((b.children as { text?: string }[] | undefined) ?? []).map((c) => c.text ?? '').join('')
const normalise = (text: string) => text.replace(/\r\n?/g, '\n').trim()
const paragraphsOf = (text: string) =>
  normalise(text)
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)

export function storyFormValues(story: AdminStory | null, authors: Author[], section: Section = 'news'): StoryFormValues {
  if (!story) {
    return {
      id: null,
      title: '',
      slug: '',
      section,
      kicker: '',
      dek: '',
      author: authors[0]?.slug ?? '',
      publishedAt: toManilaInput(new Date().toISOString()),
      imageUrl: '',
      // The newsroom's photos are mostly portrait, made for Facebook; a chosen picture sets the mode by its shape.
      imageMode: 'portrait',
      imageAlt: '',
      imageCaption: '',
      imageCredit: '',
      body: '',
      videoUrl: '',
      videoCaption: '',
      sourceUrl: '',
      breaking: false,
      top5: false,
      featured: false,
      documentary: false,
      publish: 'now',
      filler: false,
      otherParts: 0,
    }
  }
  const a = story.article
  const video = a.body.find((b) => b._type === 'videoBlock')
  const placeholder = a.heroImage.url === PLACEHOLDER_IMAGE.url
  return {
    id: a._id,
    title: a.title,
    slug: a.slug,
    section: a.section,
    kicker: a.kicker,
    dek: a.dek,
    author: a.author.slug,
    publishedAt: toManilaInput(a.publishedAt),
    imageUrl: placeholder ? '' : a.heroImage.url,
    imageMode: !placeholder && isPortrait(a.heroImage) ? 'portrait' : 'landscape',
    imageAlt: placeholder ? '' : a.heroImage.alt,
    imageCaption: a.heroImage.caption ?? '',
    imageCredit: a.heroImage.credit ?? '',
    body: a.body.filter(isParagraph).map(blockText).join('\n\n'),
    videoUrl: typeof video?.url === 'string' ? video.url : '',
    videoCaption: typeof video?.caption === 'string' ? video.caption : '',
    sourceUrl: a.sourceUrl ?? '',
    breaking: a.breaking,
    top5: a.top5,
    featured: a.featured,
    documentary: a.documentary,
    publish: story.published ? 'now' : story.schedule === 'scheduled' ? 'schedule' : 'hidden',
    filler: story.filler,
    otherParts: a.body.filter((b) => !isParagraph(b) && b !== video).length,
  }
}

/** A web address for a URL slug: "Gilas, yumuko sa Iran!" → "gilas-yumuko-sa-iran". */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
}

const key = () => randomBytes(6).toString('hex')

function isWebAddress(value: string): boolean {
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

/** A picture's address: a web address or a path on this site. */
const isPictureAddress = (value: string) => value.startsWith('/') || isWebAddress(value)

export interface StoryFormError {
  error: string
  /** The form field the error is about, to focus it. */
  field?: string
}

interface ParseContext {
  /** The story being changed, or null for a new one. */
  existing: AdminStory | null
  /** Every story, to keep web addresses unique. */
  stories: AdminStory[]
  authors: Author[]
  username: string
  /** The address of a picture uploaded with the form, if any. */
  uploadedImage: string | null
  now?: Date
}

/** The story the form describes, or why it cannot be saved. */
export function storyFromForm(form: FormData, context: ParseContext): StoredArticle | StoryFormError {
  const { existing, stories, authors, username, uploadedImage } = context
  const now = context.now ?? new Date()
  const text = (name: string) => String(form.get(name) ?? '').trim()
  const checked = (name: string) => form.get(name) === 'on'

  const title = text('title')
  if (!title) return { error: 'Write a headline.', field: 'title' }
  const sectionValue = text('section')
  if (!isSection(sectionValue)) return { error: 'Choose a section.', field: 'section' }
  const section: Section = sectionValue

  // Left empty, the web address of a story stays what it was, and a new story's is made from its headline.
  const typedSlug = text('slug')
  if (typedSlug && slugify(typedSlug) !== typedSlug) return { error: 'The web address may only have small letters, numbers and dashes.', field: 'slug' }
  const taken = new Set(stories.filter((s) => s.article.section === section && s.article._id !== existing?.article._id).map((s) => s.article.slug))
  let slug = typedSlug || existing?.article.slug || slugify(title) || `story-${key()}`
  if (taken.has(slug)) {
    if (typedSlug && typedSlug !== existing?.article.slug) return { error: `Another ${SECTION_LABELS[section]} story already has the web address "${slug}".`, field: 'slug' }
    let n = 2
    while (taken.has(`${slug}-${n}`)) n++
    slug = `${slug}-${n}`
  }

  const author = authors.find((a) => a.slug === text('author'))
  if (!author) return { error: 'Choose the author.', field: 'author' }

  const publishedInput = text('publishedAt')
  const publishedAt = fromManilaInput(publishedInput)
  if (!publishedAt) return { error: 'Give the date and time of the story.', field: 'publishedAt' }

  // Published now, scheduled for its date and time, or kept hidden (the head's review, R4).
  const chosen = text('publish')
  const publish: PublishMode = chosen === 'now' || chosen === 'schedule' || chosen === 'hidden' ? chosen : checked('published') ? 'now' : 'hidden'
  if (publish === 'schedule' && Date.parse(publishedAt) <= now.getTime()) return { error: 'To schedule the story, give a time still to come: this one has passed.', field: 'publishedAt' }
  if (publish === 'now' && Date.parse(publishedAt) > now.getTime() + AHEAD_MS) return { error: 'This date and time are still to come. To put the story out then, choose “Schedule”.', field: 'publishedAt' }

  // "5 things today" takes only stories of today, Manila time, five a day at most (the head's review, R5).
  if (checked('top5')) {
    const { today, others } = fiveToday(stories, existing?.article._id ?? null, now)
    if (manilaDayOf(publishedAt) !== today) return { error: '“5 things today” takes only a story dated today (Manila time). Untick it, or change the date.', field: 'top5' }
    if (others >= 5) return { error: '“5 things today” already has 5 stories today. Untick one of them first.', field: 'top5' }
  }

  const videoUrl = text('videoUrl')
  if (videoUrl && !isWebAddress(videoUrl)) return { error: 'The video address must be a web address (https://…).', field: 'videoUrl' }
  const sourceUrl = text('sourceUrl')
  if (sourceUrl && !isWebAddress(sourceUrl)) return { error: 'The source must be a web address (https://…).', field: 'sourceUrl' }
  const imageUrl = text('imageUrl')
  if (imageUrl && !isPictureAddress(imageUrl)) return { error: 'The picture address must be a web address (https://…).', field: 'imageUrl' }

  // The text: unchanged text keeps its blocks (and their links); changed text keeps every paragraph it still has word for word.
  const before = existing?.article.body ?? []
  const beforeVideo = before.find((b) => b._type === 'videoBlock')
  const others = before.filter((b) => !isParagraph(b) && b !== beforeVideo)
  const paragraphs = paragraphsOf(String(form.get('body') ?? ''))
  if (paragraphs.length === 0 && !videoUrl) return { error: 'Write the story, or give a video.', field: 'body' }

  const video: BodyBlock[] = videoUrl ? [{ ...(beforeVideo ?? {}), _type: 'videoBlock', _key: (beforeVideo?._key as string) ?? key(), url: videoUrl, caption: text('videoCaption') || null }] : []
  const textUnchanged = paragraphsOf(before.filter(isParagraph).map(blockText).join('\n\n')).join('\n') === paragraphs.join('\n')
  let body: BodyBlock[]
  if (textUnchanged) {
    body = beforeVideo ? before.map((b) => (b === beforeVideo ? video[0] : b)).filter(Boolean) : [...video, ...before]
  } else {
    const kept = new Map(before.filter(isParagraph).map((b) => [blockText(b).trim(), b]))
    const blocks = paragraphs.map((p): BodyBlock => {
      const same = kept.get(p)
      kept.delete(p)
      return same ?? { _type: 'block', _key: key(), style: 'normal', markDefs: [], children: [{ _type: 'span', _key: key(), text: p, marks: [] }] }
    })
    body = [...video, ...blocks, ...others]
  }

  const dek = text('dek') || (paragraphs[0] ? (paragraphs[0].length > 220 ? `${paragraphs[0].slice(0, 217).trimEnd()}…` : paragraphs[0]) : title)

  // The photo mode, and the picture's pixel size as the admin's browser measured it (after any rotation).
  const mode = text('imageMode')
  const crop = mode === 'portrait' ? PORTRAIT_CROP : mode === 'landscape' ? LANDSCAPE_CROP : null
  const pixels = (name: string) => {
    const n = Number(text(name))
    return Number.isInteger(n) && n > 0 && n <= 20000 ? n : null
  }
  const width = pixels('imageWidth')
  const height = pixels('imageHeight')
  const pictureUrl = uploadedImage ?? (imageUrl || null)
  const heroImage: Article['heroImage'] = pictureUrl
    ? {
        ...(existing && existing.article.heroImage.url === pictureUrl ? existing.article.heroImage : { crop: '16:9' }),
        url: pictureUrl,
        alt: text('imageAlt') || title,
        caption: text('imageCaption') || null,
        credit: text('imageCredit') || null,
        ...(crop ? { crop } : {}),
        ...(width && height ? { width, height } : {}),
      }
    : { ...PLACEHOLDER_IMAGE }

  const previous = existing?.article
  const article: StoredArticle = {
    ...(previous ?? {}),
    _id: previous?._id ?? `admin-${key()}`,
    title,
    slug,
    section,
    kicker: text('kicker') || SECTION_LABELS[section],
    dek,
    heroImage,
    author: { name: author.name, slug: author.slug, role: author.role, initials: author.initials, avatar: author.avatar },
    tags: previous?.tags ?? [],
    publishedAt,
    readTime: readingMinutes(body),
    breaking: checked('breaking'),
    top5: checked('top5'),
    featured: checked('featured'),
    documentary: checked('documentary'),
    type: previous?.type ?? 'standard',
    body,
    sourceUrl: sourceUrl || null,
    published: publish === 'now',
    schedule: publish === 'schedule' ? 'scheduled' : null,
    // Ticked only while scheduling; a story that went out or was hidden stays what it was.
    filler: publish === 'schedule' ? checked('filler') : Boolean(existing?.filler),
    savedAt: now.toISOString(),
    savedBy: username,
  }
  // Unticked from "5 things today", it loses its place there.
  if (!article.top5) delete article.top5Rank
  // A story with an unknown time of day keeps showing the date alone, unless its time was changed.
  if (previous?.dateOnly && publishedInput !== toManilaInput(previous.publishedAt)) delete article.dateOnly
  // A correction made well after publication shows as an update; hiding, showing or moving a story is not one.
  const corrected =
    previous &&
    (previous.title !== title || previous.dek !== dek || previous.heroImage.url !== heroImage.url || JSON.stringify(previous.body) !== JSON.stringify(body))
  if (corrected && now.getTime() - new Date(publishedAt).getTime() > 30 * 60_000) article.updatedAt = now.toISOString()
  return article
}

/** The stories waiting to go out, soonest first (the head's review, R4). */
export function upcomingStories(stories: AdminStory[]): AdminStory[] {
  return stories.filter(isScheduled).sort((a, b) => Date.parse(a.article.publishedAt) - Date.parse(b.article.publishedAt))
}

/** Shows the change everywhere at once instead of after the five-minute cache (of the pages, and of what they read from Supabase). */
export function refreshSite(): void {
  revalidateTag(SUPABASE_CACHE_TAG)
  revalidatePath('/', 'layout')
  for (const path of ['/feed.xml', '/sitemap.xml', '/news-sitemap.xml', '/search-index.json']) revalidatePath(path)
}
