# RBAC News

News, entertainment, sports and live radio from Rabino Broadcasting and Advertising Corporation
(RBAC), Zambales. Next.js 15 (App Router), React 19, Tailwind CSS 4, Motion, and Sanity for
content. Deployed on Netlify.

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
| `npm test` | Checks the Sanity schema, queries and import, and the Facebook live check, without a Sanity project or Facebook |
| `npm run sanity:import` | Writes the built-in content for import into Sanity (see Admin) |
| `node tests/visual/compare.mjs` | Screenshot comparison with the original (see below) |

## Content

`src/lib/content/index.ts` is the only way pages read content. It uses one of two sources:

- **Built-in content** (default): `src/content/seed/*.json`, taken from the official site.
- **Sanity**, as soon as `NEXT_PUBLIC_SANITY_PROJECT_ID` is set: what the newsroom writes in the
  admin (below). Its schema is in `src/sanity/`.

## Admin: posting stories and setting the live

The admin is Sanity Studio, part of the site at **`/admin`** (it opens `/studio`). Editors sign in
with their Sanity account. In it they can:

- **Post a story**: Articles → the pencil (new). Fill in the headline, section (News,
  Entertainment, Sports), kicker, summary, picture (with alt text), the text, and the author; then
  **Publish**. It shows on the site within five minutes, or at once with the webhook below. A
  publish time in the future keeps it off the site until then; Workflow status *Draft* or *In
  review* keeps it off even when published. Breaking, "5 things today", The Big Story and
  documentaries are switches under Placement. A live blog is a story of type Liveblog with timed
  updates.
- **Put a Facebook live on the site**: Live status → *Facebook live address*: open the live video
  on facebook.com, copy the address from the browser bar (`…/videos/1234…/`), paste, **Publish**.
  New visitors see it within a minute, pages already open within about three. Clear it and Publish
  when the live ends. With the Page token set (see Live), the site finds a Facebook live by itself
  and this field is not needed.
- **Radio programmes and episodes** (an episode takes a YouTube address), the **author**, **tags**,
  and in Site settings the contact details, social accounts, the home **ticker** and advertising
  packages.
- Read **inquiries** and **newsletter sign-ups** sent from the site.

Setting it up, once:

1. Create a free project at [sanity.io/manage](https://www.sanity.io/manage) (dataset
   `production`, public: published stories are public anyway; sign-ups and inquiries are stored
   under private IDs and need a token to read).
2. In the project's **API → CORS origins**, add `http://localhost:3000` (and the port you use
   locally) and the site's address (`https://rbac-news.netlify.app`, later the real domain), each
   with **Allow credentials**.
3. In `.env.local`, set `NEXT_PUBLIC_SANITY_PROJECT_ID` to the project's ID and
   `NEXT_PUBLIC_SANITY_DATASET=production`.
4. Copy the site's content into it: `npx sanity login` (in the browser, no token needed), then
   `node scripts/sanity-import.mjs --import`. It uploads the pictures and keeps documents already
   there, so it is safe to run again (`--replace` overwrites them).
5. Run the site, open `/admin`, and check the stories are there.
6. In Netlify, set the same two variables and redeploy. For updates at once instead of within five
   minutes: in Sanity, **API → Webhooks**, add `https://<site>/api/revalidate` (POST, on create,
   update and delete) with a secret, and set that secret as `SANITY_REVALIDATE_SECRET` in Netlify.
7. Invite the editors under the project's **Members**.

`npm test` checks, with no project needed, that the Studio's schema opens without errors, that
the site's queries read what editors write, and that the import carries every post, programme and
setting as the site shows it now.

## Live: Facebook and YouTube

The home banner and the Live page switch to the broadcast by themselves, and a small player
follows the visitor to other pages. **Facebook comes first**: while the RBAC News Page is live on
Facebook, that broadcast is shown, even if YouTube is live too.

- **YouTube** needs nothing: the site asks YouTube's player whether the channel is live (public
  streams that allow embedding only).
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
src/app/                 routes: (site)/ for pages, api/ for endpoints, studio/ for Sanity
src/components/          site chrome, cards, player, motion, and one folder per page area
src/lib/                 content API, dates (Asia/Manila), radio schedule, helpers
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
