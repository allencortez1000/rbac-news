/**
 * The GROQ queries of the Sanity content source. Plain strings with no imports, so
 * tests/sanity-queries.test.mjs can run them against a mock dataset.
 */

const AUTHOR = `{
  name,
  "slug": slug.current,
  "role": coalesce(role, ""),
  "avatar": select(defined(avatar.asset) => avatar{ "url": asset->url, "alt": coalesce(alt, ""), hotspot }, null)
}`

// Body blocks keep their Portable Text fields; blocks that hold assets get their URLs resolved.
const BODY = `[]{
  ...,
  _type == "imageBlock" => { "url": image.asset->url, "hotspot": image.hotspot },
  _type == "audioBlock" => { "fileUrl": file.asset->url },
  _type == "gallery" => { "images": images[]{ _key, "url": image.asset->url, alt, caption, credit, crop, "hotspot": image.hotspot } }
}`

const ARTICLE = `{
  _id,
  title,
  "slug": slug.current,
  section,
  "kicker": coalesce(kicker, ""),
  "dek": coalesce(dek, ""),
  "heroImage": heroImage{
    "url": asset->url, "alt": coalesce(alt, ""), caption, credit, "crop": coalesce(aspect, "16:9"), hotspot,
    "width": asset->metadata.dimensions.width, "height": asset->metadata.dimensions.height
  },
  "author": author->${AUTHOR},
  "tags": coalesce(tags[]->{ name, "slug": slug.current }, []),
  publishedAt,
  updatedAt,
  "dateOnly": coalesce(dateOnly, false),
  sourceUrl,
  videoSeconds,
  "type": coalesce(type, "standard"),
  "breaking": coalesce(breaking, false),
  "top5": coalesce(top5, false),
  "featured": coalesce(featured, false),
  "documentary": coalesce(documentary, false),
  "body": coalesce(body${BODY}, []),
  "liveUpdates": liveUpdates[]{ _key, time, title, "body": coalesce(body${BODY}, []), pinned }
}`

// Drafts and stories still in review only show in draft mode; a future publish time hides a
// story until it arrives.
export const ARTICLES = `*[_type == "article" && defined(slug.current) && defined(publishedAt)
  && ($preview || (status == "published" && publishedAt <= now()))] | order(publishedAt desc) ${ARTICLE}`

export const AUTHORS = `*[_type == "author" && defined(slug.current)] | order(_createdAt asc) {
  name,
  "slug": slug.current,
  "role": coalesce(role, ""),
  "bio": coalesce(bio, ""),
  "avatar": select(defined(avatar.asset) => avatar{ "url": asset->url, "alt": coalesce(alt, ""), hotspot }, null),
  "socials": coalesce(socials[]{ platform, url }, [])
}`

export const TAGS = `*[_type == "tag" && defined(slug.current)] | order(_createdAt asc) { name, "slug": slug.current }`

export const PROGRAMS = `*[_type == "program" && defined(slug.current)] {
  _id,
  title,
  "slug": slug.current,
  "host": host->${AUTHOR},
  hostName,
  "coverArt": coverArt{ "url": asset->url, "alt": coalesce(alt, ""), hotspot },
  "description": coalesce(description, ""),
  "schedule": coalesce(schedule[]{ day, start, end }, []),
  "streamUrl": coalesce(streamUrl, ""),
  "episodes": coalesce(episodes[]{ _key, title, date, videoId, "audioUrl": coalesce(audioFile.asset->url, audioUrl), duration, description }, [])
}`

export const LIVE_STATUS = `*[_type == "liveStatus"][0]{
  isLive, youtubeUrl, youtubeChannelId, title, "nextProgram": nextProgram->slug.current, lastStreamUrl
}`

// The Facebook live address an editor set by hand in the Studio, read fresh for /api/live/facebook.
export const FACEBOOK_LIVE = `*[_type == "liveStatus"][0]{ facebookUrl, facebookTitle }`

export const SITE_SETTINGS = `*[_type == "siteSettings"][0]{
  siteName, tagline, description, email, phone, address,
  "socials": socials[]{ platform, url },
  "ticker": select(defined(ticker) => ticker{ "labels": coalesce(labels, []), "items": coalesce(items, []) }, null),
  "packages": packages[]{ name, "price": coalesce(price, ""), "audience": coalesce(audience, ""), "includes": coalesce(includes, []), "highlight": coalesce(highlight, false) },
  "audienceStats": audienceStats[]{ label, value, note }
}`
