# RBAC News

News, entertainment, sports and live radio from Rabino Broadcasting and Advertising Corporation
(RBAC), Zambales. Next.js 15 (App Router), React 19, Tailwind CSS 4 and Motion, with its own admin
(`/admin`) for the newsroom. Deployed on Netlify.

This repository is a rebuild of the site that was live at https://rbac-news.netlify.app on
December 7, 2026. That deploy was made from a computer whose source code is not available, so
the site was reconstructed from its compiled output and a capture of the live pages, and checked
against screenshots of the original. How that was done, and what was found, is in
[`reference/RECON.md`](reference/RECON.md); the screenshot comparison is in
[`reports/ui-match.md`](reports/ui-match.md).

## Run it locally

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local   # optional: every variable has a working default
npm run dev                  # http://localhost:3000
```

With no environment variables the site runs on its built-in content: the posts, company text and
radio programmes of the official site, rbacnews.com (75 articles, 8 programmes).
`NEXT_PUBLIC_RBAC_CONTENT=demo` switches to a made-up sample set that exercises every template.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm test` | Checks the admin's sign-in and saving, the Sanity schema, queries and import, and the Facebook live check, without a Sanity project or Facebook |
| `npm run admin:password -- "…"` | Prints the hash of a password for the admin's accounts (see Admin) |
| `npm run sanity:import` | Writes the built-in content for import into Sanity (see Admin) |
| `node tests/visual/compare.mjs` | Screenshot comparison with the original (see below) |

## Content

`src/lib/content/index.ts` is the only way pages read content. It uses one of two sources:

- **Built-in content** (default): `src/content/seed/*.json`, taken from the official site, with
  the stories the newsroom writes, changes, hides or deletes in the admin (below) laid over it.
- **Sanity**, as soon as `NEXT_PUBLIC_SANITY_PROJECT_ID` is set: what the newsroom writes in
  Sanity Studio. Its schema is in `src/sanity/`.

## Admin: posting stories, setting the live and advertisers' videos

The admin is part of the site, at **`/admin`**. It opens with a sign-in page; until the
newsroom's database (Supabase) is connected, the accounts are mock data in
[`src/lib/admin/users.ts`](src/lib/admin/users.ts): one account, **`rbacadmin`**. Its password
is not in the code, only its hash: ask the site's owner for it. `npm run admin:password -- "new
password"` prints the hash for a new or changed password, to put in that file. A sign-in lasts
twelve hours.

In it, editors can:

- **Post a story**: Stories → **New story**. Headline, summary, the text (paragraphs with an
  empty line between them), section, kicker, author, date and time (Manila), a picture (an upload,
  up to 4 MB, or its address) with a description, a YouTube video, and the source; then **Save
  story**. Breaking, The Big Story, "5 things today" and documentaries are switches under
  Placement.
- **Change, hide or delete any story**, including the ones that came with the site. Untick
  **Show on the site** to keep a story but hide it.
- **Put a live on the site**: Live → under **Facebook** or **YouTube**, paste the live video's
  address (Facebook: from the browser bar while the video is open, `…/videos/1234…/`; YouTube:
  `youtube.com/watch?v=…`, `youtube.com/live/…` or `youtu.be/…`) → **Put it on the site**.
  It shows within half a minute on pages opened from then on and on the site's tabs open in the
  same browser; pages already open elsewhere show it within about two minutes. Press **End the
  live** when it ends. Before a YouTube address is saved, YouTube is asked whether the video may
  be shown on other sites, and the video's own title is used when none is given. Facebook comes first when both are set;
  `RBAC_FACEBOOK_LIVE_URL`, when set, comes before the admin's Facebook address (the page says so).
- **Show an advertiser's video**: Advertisers → **Add a video**. The video (MP4 or WebM, up to
  200 MB; MP4 plays in every browser), the advertiser's name, and if wanted a title, a line of
  description and a picture shown before it plays; then **Save video**. The upload shows its
  progress. The videos show on the Advertise page (`/advertise#advertisers`), under "What we
  do.", in the order of the list (↑ and ↓ move them); that part of the page is hidden while there
  is none. Untick **Show on the Advertise page** to keep a video but hide it. Deleting a video also
  deletes its files.

Where it saves, until the database is connected (the site shows the changes at once):

- **On a computer** (`npm run dev`, `npm start`): a file, `.data/admin.json`, with the uploaded
  pictures and videos in `.data/uploads/` (served at `/uploads/…`; `ADMIN_DATA_DIR` moves the
  folder). The folder is not in git: back it up if it matters.
- **On Netlify**, whose disk is read-only: Netlify Blobs, the host's own storage, which Netlify
  sets up by itself (stores `rbac-admin` and `rbac-uploads`, kept across deploys; see Netlify →
  Blobs). A Netlify function takes at most about 6 MB, so there an advertiser's video can be at
  most 4 MB; larger ones need the database's storage.

The two do not share: what is saved on a computer is not on Netlify, and the other way round. The
code that reads and writes them is [`src/lib/admin/store.ts`](src/lib/admin/store.ts), which is
what the database will replace.

Set `ADMIN_SESSION_SECRET` (any long random text, see `.env.example`) wherever the site runs:
without it, sign-ins end when the server restarts, and on Netlify at any time.

`npm test` checks, with no browser, that passwords are kept as hashes and only the right one
matches, that the sign-in cookie cannot be changed, made up or used after it expires, and that
the site shows the admin's new, changed, hidden and deleted stories as it should, and that only
real MP4 and WebM files are kept as advertisers' videos.

### Sanity Studio, instead

The site can also take its content from Sanity, with Sanity Studio at `/studio` as the editors'
tool: set `NEXT_PUBLIC_SANITY_PROJECT_ID` and `NEXT_PUBLIC_SANITY_DATASET`. Changes made in
`/admin` then no longer show on the site. Until a project ID is set, `/studio` leads to `/admin`.

1. Create a project at [sanity.io/manage](https://www.sanity.io/manage) (dataset `production`).
2. In its **API → CORS origins**, add `http://localhost:3000` and the site's address, each with
   **Allow credentials**.
3. Set the two variables in `.env.local` and in Netlify.
4. Copy the site's content into it: `npx sanity login`, then
   `node scripts/sanity-import.mjs --import` (`--replace` overwrites documents already there).
5. For updates at once instead of within five minutes: in Sanity, **API → Webhooks**, add
   `https://<site>/api/revalidate` (POST, on create, update and delete) with a secret, and set it
   as `SANITY_REVALIDATE_SECRET`.
6. Invite the editors under the project's **Members**.

## Live: Facebook and YouTube

The home banner and the Live page switch to the broadcast by themselves, and a small player
follows the visitor to other pages. **Facebook comes first**: while the RBAC News Page is live on
Facebook, that broadcast is shown, even if YouTube is live too.

Every **Live** and **Watch Live!** button checks first (Facebook, a YouTube live set in the
admin, then the YouTube channel): live, it opens the Live page; not live, a window says so, with
the next programme, instead of an empty player (`src/components/live/LiveGate.tsx`).

- **YouTube** needs nothing: the site asks YouTube's player whether the channel is live (public
  streams that allow embedding only). For anything else (an unlisted stream, another channel, or
  to show it at once), an editor pastes the video's address in the admin (Live → YouTube); that
  wins over the channel check. If YouTube's player then refuses the video or the broadcast ends,
  the page shows its picture again instead of an error (`src/components/live/YouTubeSetLive.tsx`).
- **Facebook**: an editor pastes the broadcast's address in the admin (above), or the site finds
  it by itself with the Page's access token. Unlike YouTube, Facebook only answers the Page's own
  app. With `RBAC_FACEBOOK_PAGE_TOKEN` set, the server asks the Graph API for the Page's live
  videos at most every 30 seconds (`src/lib/facebook-live.ts`). An address set by hand wins over
  the token: first `RBAC_FACEBOOK_LIVE_URL`, then the admin's.

Getting the token, once, by an admin of the RBAC News Facebook Page:

1. At developers.facebook.com, create an app (a business app) with that Facebook account.
2. In **Graph API Explorer**, pick the app, add the permissions `pages_show_list` and
   `pages_read_engagement`, choose **Get Page Access Token**, and select RBAC News.
3. Make it last: in the **Access Token Debugger**, extend the user token; then, in the Explorer
   with that long-lived token, run `me/accounts` and copy RBAC News's `access_token`. A Page token
   taken from a long-lived user token does not expire (a Business Manager system-user token is the
   other way to get one that does not).
4. In Netlify, set `RBAC_FACEBOOK_PAGE_TOKEN` to it and redeploy.
5. Check `https://<site>/api/live/facebook`: `"via":"page"` with no `"problem"` means the site can
   ask Facebook. `"problem":"token"` means the token is wrong, expired, or Facebook wants another
   permission for this (its documentation does not say which for certain); fix the token and
   redeploy.

`RBAC_FACEBOOK_LIVE_URL` names a broadcast by hand instead, for a test or if the token stops
working: the video's own address from the browser bar while it is open (`…/videos/1234…/`), not a
Share link (`facebook.com/share/…`, `fb.watch/…`), which Facebook's player refuses. Empty it when the
broadcast ends.
`npm test` checks the Facebook check against a stand-in for Facebook, and
`tests/visual/live-facebook.mjs` checks the pages in a browser.

## Environment variables

See [`.env.example`](.env.example). All are optional.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public address, for canonical URLs, sitemaps and feeds |
| `ADMIN_SESSION_SECRET` | Signs the admin's sign-in cookie (see Admin) |
| `ADMIN_DATA_DIR` | Where the admin saves stories, pictures and videos; default `.data` |
| `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET` | Turn on Sanity as the content source |
| `SANITY_API_READ_TOKEN` | Drafts in preview mode |
| `SANITY_API_WRITE_TOKEN` | Store newsletter sign-ups and advertising inquiries in Sanity |
| `SANITY_REVALIDATE_SECRET`, `SANITY_PREVIEW_SECRET` | Protect `/api/revalidate` and `/api/preview` |
| `RESEND_API_KEY`, `INQUIRY_TO_EMAIL`, `INQUIRY_FROM_EMAIL` | Email inquiries through Resend |
| `RBAC_FACEBOOK_PAGE_TOKEN`, `RBAC_FACEBOOK_PAGE_ID` | Find out by itself when RBAC News is live on Facebook (see above) |
| `RBAC_FACEBOOK_LIVE_URL`, `RBAC_FACEBOOK_LIVE_TITLE` | Name a Facebook broadcast by hand instead |
| `NEXT_PUBLIC_ANALYTICS` | `vercel` loads Vercel Web Analytics (it only reports on Vercel) |
| `NEXT_PUBLIC_RBAC_FIXED_NOW` | Freezes the clock, for visual tests only |

## Deploy

Netlify builds with `npm run build` and the Next.js runtime (`netlify.toml`). Set the
environment variables in the Netlify project, not in the repository.

## Project layout

```
src/app/                 routes: (site)/ for pages, admin/ for the admin, api/ for endpoints, studio/ for Sanity
src/components/          site chrome, cards, player, motion, and one folder per page area
src/lib/                 content API, admin (sign-in, accounts, saving), dates (Asia/Manila), radio schedule, helpers
src/content/seed/        the sample content
src/sanity/              Sanity schema and Studio configuration
public/brand/, audio/    logo, icons, social image, demo stream
reference/               how the site was reconstructed (RECON.md, REBUILD.md, capture and extraction scripts)
tests/visual/            screenshot comparison with the original
```

## Visual comparison with the original

`reference/screens/` holds full-page screenshots of the original at 390, 768 and 1440 px.
`tests/visual/compare.mjs` takes the same screenshots of this build and reports the share of
pixels that differ. Run the site with the clock frozen at the moment the reference was
captured, then compare (for a production build, set the variable for the build too):

```bash
NEXT_PUBLIC_RBAC_FIXED_NOW=2026-12-07T05:47:15.445Z npx next dev -p 3100
node tests/visual/compare.mjs                 # every page, or name some: home article
node tests/visual/compare.mjs --json=tests/visual/__diff__/results.json
node tests/visual/report.mjs                  # writes reports/ui-match.md
```

Diff images are written to `tests/visual/__diff__/`. The reference screenshots themselves are
not in Git (`reference/screens/` is large); keep a copy with the project files.
