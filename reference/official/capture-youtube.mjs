// Read-only capture of RBAC's own YouTube channel (youtube.com/@rbacnews, linked from the official
// site's "Watch Live!" button): every live stream on its Live tab, with the title, description,
// date, length and the largest thumbnail YouTube has. GET requests only.
//
// Usage: node reference/official/capture-youtube.mjs   → youtube.json, images/youtube/<id>.jpg
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.join(HERE, 'images', 'youtube')
fs.mkdirSync(OUT, { recursive: true })
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
const get = (url) => fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en' } })
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

/** The JSON object assigned to `var <name> =` in a YouTube page, read brace by brace. */
function initialData(html, name) {
  const at = html.indexOf(`var ${name} = `)
  const start = at < 0 ? -1 : html.indexOf('{', at)
  if (start < 0) return null
  let depth = 0
  let inString = false
  for (let i = start; i < html.length; i++) {
    const c = html[i]
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return JSON.parse(html.slice(start, i + 1))
  }
  return null
}

// the Live tab: ids and titles of every past stream
const tab = await (await get('https://www.youtube.com/@rbacnews/streams')).text()
const ids = []
;(function walk(o) {
  if (Array.isArray(o)) return o.forEach(walk)
  if (o && typeof o === 'object') {
    if (o.lockupViewModel?.contentId) ids.push(o.lockupViewModel.contentId)
    Object.values(o).forEach(walk)
  }
})(initialData(tab, 'ytInitialData'))
// the channel feed also lists the newest episode, which the Live tab can leave out
const feed = await (await get('https://www.youtube.com/feeds/videos.xml?channel_id=UCA18GtEGGsfW7yxDrEFMsxg')).text()
for (const [, id, title] of feed.matchAll(/<yt:videoId>([^<]+)<\/yt:videoId>\s*<yt:channelId>[^<]+<\/yt:channelId>\s*<title>([^<]+)</g)) {
  if (/HANGOUT SESSION|Live Stream/i.test(title) && !ids.includes(id)) ids.unshift(id)
}

const videos = []
for (const id of [...new Set(ids)]) {
  const html = await (await get(`https://www.youtube.com/watch?v=${id}`)).text()
  const player = initialData(html, 'ytInitialPlayerResponse')
  const details = player?.videoDetails ?? {}
  const micro = player?.microformat?.playerMicroformatRenderer ?? {}
  if (!details.videoId || micro.isUnlisted || player?.playabilityStatus?.status !== 'OK') {
    console.log('skip', id, player?.playabilityStatus?.status)
    continue
  }
  let thumb = null
  for (const size of ['maxresdefault', 'sddefault', 'hqdefault']) {
    const response = await get(`https://i.ytimg.com/vi/${id}/${size}.jpg`)
    if (response.ok) {
      const file = path.join(OUT, `${id}.jpg`)
      fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()))
      thumb = { file: `youtube/${id}.jpg`, size }
      break
    }
  }
  const video = {
    id,
    title: details.title,
    description: details.shortDescription ?? '',
    seconds: Number(details.lengthSeconds) || null,
    live: Boolean(details.isLiveContent),
    started: micro.liveBroadcastDetails?.startTimestamp ?? null,
    published: micro.publishDate ?? micro.uploadDate ?? null,
    thumb,
  }
  videos.push(video)
  console.log(id, (video.started || video.published || '').slice(0, 16), video.seconds, thumb?.size, '|', video.title.slice(0, 50), '|', video.description.replace(/\s+/g, ' ').slice(0, 60))
  await pause(400)
}
fs.writeFileSync(path.join(HERE, 'youtube.json'), JSON.stringify(videos, null, 1))
console.log(videos.length, 'videos')
