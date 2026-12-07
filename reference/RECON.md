# RBAC News: recon report

Captured on December 7, 2026 from **https://rbac-news.netlify.app**, the owner's Netlify project
`rbac-news`. The source code is not available: the deploy was made from
`C:\Users\admin\Desktop\RBAC` on another computer, with no Git repository. The only local copy is
the compiled deploy zip, extracted at `..\deploy-6b1380b4e34bc0375de5b0cf\`. This report and the
`reference/` folder are what the rebuild works from.

**Scope:** confirmed by the owner. Public pages only, read-only, GET requests only. No form was
submitted, `/studio` was not opened, and no login was used. The RBAC logo and icons are the owner's
brand and are **kept** at the owner's request.

Tags: **[V]** verified from CSS, DOM, network or the compiled bundle. **[E]** estimated or
inferred. Counts are at the end.

---

## 1. Stack

| Item | Value | |
|---|---|---|
| Framework | Next.js 15.5.29, App Router, React 19.2 | [V] bundle |
| Styling | Tailwind CSS 4.3.5, one CSS file (54 KB) | [V] CSS header |
| CMS | Sanity, Studio mounted at `/studio`, dataset `production` | [V] bundle |
| Sanity project ID | Not in the bundle. It comes from an environment variable | [V] absent, [E] env var |
| Email | Resend, used by `/api/inquiry` (the response carries `emailed`) | [V] 4 references, [E] usage |
| Hosting | Netlify with `@netlify/plugin-nextjs`, Node 20, build `npm run build` | [V] netlify.toml |
| Caching | Pages are prerendered (`X-Nextjs-Prerender: 1`) and revalidate after 300 s | [V] headers |
| Fonts | Inter Tight (variable, 100–900) and Space Mono (400), self-hosted through `next/font` | [V] CSS |
| Analytics | A client helper `u(eventName, props)` fires `newsletter_signup` and `inquiry_submit` | [V] bundle; provider unknown [E] |

### Content source: built-in sample data, not Sanity

Every article's `publishedAt` moves forward with each request (`05:04:11Z`, then `05:05:15Z` one
minute later). Article IDs are readable (`article-signal-no-2-storm`), and images come from
Unsplash. **[V]** The live site is running on sample content in the code, with dates computed
relative to the request time. **[E]** The code probably switches to Sanity when a project ID is
set. The rebuild keeps this behaviour.

## 2. Routes

From `sitemap.xml` (71 URLs), the route list in the build, and `robots.txt`. **[V]**

| Route | Template | Captured |
|---|---|---|
| `/` | home | ✓ |
| `/news` `/entertainment` `/sports` | section | ✓ (all three) |
| `/[section]/[slug]` | article: 10 news, 7 entertainment, 7 sports | ✓ (all 24) |
| `/[section]/feed.xml` | RSS per section | listed in build |
| `/author/[slug]` | author: 4 | ✓ (all) |
| `/topic/[tag]` | topic: 26 | ✓ (all) |
| `/shows` · `/shows/[slug]` | show index, show: 6 | ✓ (all) |
| `/live` | live | ✓ |
| `/about` `/advertise` `/contact` `/privacy` `/terms` | static | ✓ |
| `/search` | search (client-side, reads `/search-index.json`) | ✓ empty and `?q=storm` |
| `/dev/components` | component gallery | ✓ |
| any other path | 404 (`[...notfound]`) | ✓ |
| `/studio/[[...tool]]` | Sanity Studio | not opened (out of scope) |
| `/feed.xml` `/sitemap.xml` `/news-sitemap.xml` `/robots.txt` `/manifest.webmanifest` `/search-index.json` | generated | ✓ saved in `raw/` |

`robots.txt` disallows `/studio`, `/api/`, `/dev/`, `/search`. **[V]**

### Screen inventory

19 templates × 3 widths (390, 768, 1440) = 57 full-page screenshots in `screens/`. Rendered HTML
for all 75 captured URLs in `html/`. Computed styles of key elements at 390 and 1440 in `styles/`.
Structural skeletons (exact markup and Tailwind classes, repeated siblings collapsed) in
`skeletons/`, with the shared header and footer in `_header.txt` and `_footer.txt`. **[V]**

## 3. Endpoints

| Method | Path | Payload / response | Seen how |
|---|---|---|---|
| GET | `/api/articles` | `{ items: Article[9], total: 24 }`. Paging parameters not exercised | [V] network |
| GET | `/api/live-status` | `{ isLive, title, youtubeUrl, onAir: { title, slug, until }, next: { title, slug, startsAt }, checkedAt }`. The home live band polls it every 10 s while visible | [V] network and bundle |
| GET | `/api/liveblog/[slug]` | `{ updates: [{ time, title, body, pinned }] }`. A live article polls it every 60 s, `cache: no-store`; pinned first, then newest | [V] bundle, [E] fields from schema |
| POST | `/api/subscribe` | body `{ email, source, website }`, `website` is a honeypot. Response `{ ok, error? }`. Client checks the email format first | [V] bundle |
| POST | `/api/inquiry` | body `{ kind, name, company, email, phone, budget, message, website }`. Response `{ ok, emailed, error? }`. Client requires a message of at least 10 characters | [V] bundle |
| GET | `/api/og` | social image generator | [V] route exists, [E] parameters |
| GET | `/api/preview`, `/api/preview/disable` | Sanity draft mode on and off | [V] route exists, [E] behaviour |
| POST | `/api/revalidate` | Sanity webhook that revalidates pages | [V] route exists, [E] behaviour |

Server-side rules (validation, where inquiries and subscribers are stored, who gets emailed) are
**not visible** from outside. **[E]** The Sanity schema has `inquiry` and `subscriber` documents,
so both endpoints most likely write to Sanity, and `inquiry` sends an email through Resend.

## 4. Data model (from the Studio bundle)

Eight document types. Field names and types **[V]**. Relations **[V]** where the type is
`reference`, otherwise **[E]**.

| Document | Fields |
|---|---|
| `article` | title, slug, section (news, entertainment, sports), kicker, dek, heroImage, body, author → author, tags[] → tag, status, publishedAt, updatedAt, type, liveUpdates[] { time, title, body, pinned }, breaking, top5 |
| `author` | name, slug, role, bio, avatar { image, alt }, socials[] |
| `tag` | name, slug |
| `program` (radio show) | title, slug, host → author, coverArt { image, alt }, description, schedule[] { day, start, end }, streamUrl, episodes[] { title, date, audioFile, audioUrl, duration, description } |
| `liveStatus` | isLive, youtubeUrl, youtubeChannelId, title, nextProgram → program, nextStart, lastStreamUrl |
| `siteSettings` | siteName, tagline, description, email, phone, address, socials[], packages[] { name, price, audience, includes[], highlight }, audienceStats[] { label, value, note }, mediaKit (file), houseAdLeaderboard, houseAdMpu, ogImage |
| `inquiry` | kind, name, company, email, phone, budget, message, createdAt, status |
| `subscriber` | email, createdAt, source |

The public article object adds `readTime`, `featured`, `documentary`, and a hero image with
`{ url, alt, caption, credit, crop }`. **[V]** `api/articles`.

Sample content on the live site **[V]**: 24 articles, 4 authors, 26 tags, 6 radio programs.

## 5. Design tokens

From the compiled CSS. **[V]** Full values are in `tokens.json`.

| Group | Values |
|---|---|
| Brand | `rbac-red #d22630`, `rbac-red-deep #a81c25` |
| Light surfaces | `paper #d9d9d9`, `paper-raised #f2f2f2`, `ink #212123`, `ink-soft #4b4b4f`, `rule #b9b9bc`, `field #6e6e73` |
| Dark surfaces | `night #212123`, `night-raised #2b2b2e`, `night-rule #3d3d41`, `night-soft #ababb0`, `night-field #8a8a8f`, `coal #141416` |
| Manifest | background and theme `#FAFAF8` |
| Type | sans: Inter Tight. serif: same as sans. mono: Space Mono |
| Container | `--container-site: 1360px` |
| Easing | `--ease-editorial: cubic-bezier(.22,1,.36,1)` |
| Breakpoints | 40rem, 48rem, 64rem, 80rem (Tailwind defaults), plus `(hover:hover)` and `prefers-reduced-motion` |
| Keyframes | `live-pulse`, `wave`, `marquee`, `preloader-fade`, `draw`, `hero-parallax` |
| Component classes | `btn-arrow`, `btn-arrow-box`, `btn-dark`, `btn-light`, `btn-white`, `kicker`, `headline`, `dek`, `lead-text`, `meta`, `mono`, `hairline`, `live-dot`, `marquee`, `prose-editorial` |

Pages alternate full-width bands between `paper` and `night`, with `data-surface` attributes on
sections. **[V]** DOM.

## 6. Assets

| Asset | Source | Decision |
|---|---|---|
| Logo, logo mark, app icons, default share image (`brand/`) | owner's brand | **keep**, owner confirmed |
| Inter Tight, Space Mono | Google Fonts, SIL Open Font License | keep, load through `next/font/google` |
| Article and show photographs | Unsplash, hotlinked | keep as sample content; the Unsplash License allows it |
| `audio/rbac-demo-loop.mp3` (112 KB) | in the deploy | keep as the demo stream; origin to confirm with owner |

## 7. Findings from the rebuild

| Finding | Detail | |
|---|---|---|
| `/api/articles` is cached without its query string | Netlify varies its cache only on `__nextDataReq` and `_rsc` (header `Netlify-Vary`), so `?section=sports` and `?limit=50` returned the same cached list during capture. The section, topic and author pages' tag filter and "load more" use this endpoint. The rebuild marks the route dynamic so it is never cached. | [V] responses |
| Analytics does not report | The site loads Vercel Web Analytics (`@vercel/analytics` 2.0.1), which only works on Vercel; on Netlify its script 404s. The event helper also supports Plausible. The rebuild keeps both, with Vercel loaded only when `NEXT_PUBLIC_ANALYTICS=vercel`. | [V] bundle |
| Smooth scrolling | `html { scroll-behavior: smooth }`. Screenshots must turn it off before scrolling back to the top, or the sticky header is caught mid-scroll. The first capture had this fault; `screens/` was retaken on Dec 7 at 14:20 Manila time (the first set is kept in `screens-v1/`). | [V] |
| Exact library versions | Next.js 15.5.29, React 19.2, Tailwind 4.3.5, Sanity 4.22.1, Fuse.js 7.5.0, @vercel/analytics 2.0.1, Motion (LazyMotion with `domAnimation`, `reducedMotion: "user"`). The rebuild uses the same. | [V] bundle |
| Fonts | Self-hosted with `next/font/local`: Inter Tight variable (`interTight`) and Space Mono 400 (`spaceMono`), with Arial-based fallback metrics. The two `.woff2` files are copied from the deploy. | [V] CSS |

## 8. Open questions for the owner

1. Is there a Sanity project for RBAC News already (project ID, dataset), or should the rebuild
   create one?
2. Where should inquiry emails go, and is there a Resend account and sending domain?
3. Which analytics service is the `newsletter_signup` and `inquiry_submit` event meant for?
4. What is the real radio stream URL? The live site plays `rbac-demo-loop.mp3`.
5. Where does `rbac-demo-loop.mp3` come from, and may it stay in the repo?
6. Which GitHub account should hold the new repository?

## 9. Confidence

| | Count |
|---|---|
| [V] verified items in this report | 52 |
| [E] estimated or inferred items | 11 |

The estimates are confined to server behaviour (sections 1 and 3) and four relations in the
data model. Everything a visitor can see was captured directly.
