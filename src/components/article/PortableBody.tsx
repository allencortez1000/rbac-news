import { PortableText, type PortableTextComponents } from '@portabletext/react'
import Image from 'next/image'
import type { BodyBlock, ImageRef } from '@/lib/content/types'
import { LiteYouTube } from './LiteYouTube'
import { youtubeId } from './youtube'

const ASPECT: Record<string, string> = {
  '3:2': 'aspect-[3/2]',
  '16:9': 'aspect-video',
  '4:5': 'aspect-[4/5]',
  '1:1': 'aspect-square',
}

type FigureImage = Partial<ImageRef> & { hotspot?: { x: number; y: number } | null }

function ImageFigure({ image }: { image: FigureImage }) {
  if (!image.url) return null
  return (
    <figure className="my-10">
      <div className={`relative w-full overflow-hidden bg-rule ${ASPECT[image.crop ?? '3:2']}`}>
        <Image
          src={image.url}
          alt={image.alt ?? ''}
          fill
          sizes="(min-width: 768px) 680px, 100vw"
          className="object-cover"
          style={{ objectPosition: image.hotspot ? `${image.hotspot.x * 100}% ${image.hotspot.y * 100}%` : undefined }}
        />
      </div>
      {(image.caption || image.credit) && (
        <figcaption>
          {image.caption} {image.credit && <span>Photo: {image.credit}</span>}
        </figcaption>
      )}
    </figure>
  )
}

function VideoFigure({ url, caption, captionsUrl }: { url: string; caption?: string | null; captionsUrl?: string | null }) {
  const videoId = youtubeId(url)
  return (
    <figure className="my-10">
      {videoId ? (
        <LiteYouTube videoId={videoId} title={caption ?? 'Video'} />
      ) : (
        <video controls preload="metadata" className="aspect-video w-full bg-night" crossOrigin="anonymous">
          <source src={url} />
          {captionsUrl && <track kind="captions" src={captionsUrl} srcLang="en" label="English" default />}
        </video>
      )}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}

function AudioFigure({ title, src, duration }: { title?: string | null; src?: string | null; duration?: number | null }) {
  if (!src) return null
  return (
    <figure className="my-10 border-y border-rule py-5">
      <figcaption className="mb-3 flex items-baseline justify-between">
        <span className="headline text-[22px] text-ink">{title}</span>
        {duration ? <span className="meta text-ink-soft">{Math.round(duration / 60)} min</span> : null}
      </figcaption>
      <audio controls preload="none" className="w-full" src={src} aria-label={title ?? undefined} />
    </figure>
  )
}

function EmbedFigure({ url, caption }: { url: string; caption?: string | null }) {
  const videoId = youtubeId(url)
  if (videoId) {
    return (
      <figure className="my-10">
        <LiteYouTube videoId={videoId} title={caption ?? 'YouTube video'} />
        {caption && <figcaption>{caption}</figcaption>}
      </figure>
    )
  }
  const onX = /x\.com|twitter\.com/.test(url)
  return (
    <figure className="my-10 border border-rule p-5">
      <p className="kicker text-ink-soft">{onX ? 'Post on X' : 'Embedded link'}</p>
      <a href={url} target="_blank" rel="noopener noreferrer" className="headline mt-2 block text-[22px] text-ink">
        {caption ?? url}
      </a>
      <p className="meta mt-2 text-ink-soft">Opens on {onX ? 'X' : 'the original site'} in a new tab.</p>
    </figure>
  )
}

const components: PortableTextComponents = {
  block: {
    normal: ({ children }) => <p>{children}</p>,
    h2: ({ children }) => <h2>{children}</h2>,
    h3: ({ children }) => <h3>{children}</h3>,
    blockquote: ({ children }) => <blockquote>{children}</blockquote>,
  },
  list: {
    bullet: ({ children }) => <ul>{children}</ul>,
    number: ({ children }) => <ol>{children}</ol>,
  },
  marks: {
    link: ({ value, children }) => {
      const href: string = value?.href ?? '#'
      const external = /^(https?:)?\/\//.test(href) && !href.includes('rbacnews.com')
      const social = /youtube\.com|youtu\.be|facebook\.com|instagram\.com|tiktok\.com|x\.com|twitter\.com|linkedin\.com/.test(href)
      return (
        <a href={href} target={external && social ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}>
          {children}
        </a>
      )
    },
  },
  types: {
    // The content API hands every source's blocks over in one shape: flat image fields with a
    // resolved url, and for audio an uploaded file's url (fileUrl) or an external one (url).
    imageBlock: ({ value }) => <ImageFigure image={value} />,
    audioBlock: ({ value }) => <AudioFigure title={value.title} src={value.fileUrl ?? value.url} duration={value.duration} />,
    pullquote: ({ value }) => (
      <figure className="pullquote">
        <blockquote className="border-0 p-0 text-ink">“{value.text}”</blockquote>
        {value.attribution && <figcaption className="kicker mt-4 text-ink-soft">{value.attribution}</figcaption>}
      </figure>
    ),
    videoBlock: ({ value }) => <VideoFigure url={value.url} caption={value.caption} captionsUrl={value.captionsUrl} />,
    embedBlock: ({ value }) => <EmbedFigure url={value.url} caption={value.caption} />,
    gallery: ({ value }) => (
      <figure className="my-10">
        <div className="grid grid-cols-2 gap-2">
          {((value.images ?? []) as FigureImage[]).map((image, i) =>
            image.url ? (
              <div key={i} className="relative aspect-[3/2] overflow-hidden bg-rule">
                <Image src={image.url} alt={image.alt ?? ''} fill sizes="(min-width: 768px) 340px, 50vw" className="object-cover" />
              </div>
            ) : null,
          )}
        </div>
        {value.caption && <figcaption>{value.caption}</figcaption>}
      </figure>
    ),
  },
}

/** An article body or a live update: Portable Text and its custom objects inside .prose-editorial. */
export function PortableBody({ value, className }: { value: BodyBlock[]; className?: string }) {
  return (
    <div className={`prose-editorial ${className ?? ''}`}>
      <PortableText value={value} components={components} />
    </div>
  )
}
