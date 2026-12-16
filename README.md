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

Requires Node.js 22 or newer (the Supabase client needs it); Netlify builds and runs the site on
Node.js 24 (`netlify.toml`).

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
| `npm test` | Checks the admin's sign-in and saving, the database's tables and rows, the Sanity schema, queries and import, and the Facebook live check, without a database, a Sanity project or Facebook |
| `npm run verify:browser` | After `npm run build`: presses every button of the admin in Chrome, on a copy of the site without the database that saves into a folder it deletes afterwards (see Admin) |
| `npm run supabase:import` | Copies the built-in content into the database (see Database) |
| `npm run admin:user -- …` | Adds, changes, removes or lists the admin's accounts in the database (see Database) |
| `npm run admin:password -- "…"` | Prints the hash of a password for the admin's accounts without the database (see Admin) |
| `npm run sanity:import` | Writes the built-in content for import into Sanity (see Admin) |
| `node tests/visual/compare.mjs` | Screenshot comparison with the original (see below) |

## Content

`src/lib/content/index.ts` is the only way pages read content. It uses one of three sources:

- **The database (Supabase)**, when `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are set: the
  stories, the newsroom, the programmes, the live and the site settings in its tables, which the
  admin (below) writes. It starts with the built-in content (`npm run supabase:import`).
- **Built-in content**, without the database: `src/content/seed/*.json`, taken from the official
  site, with the stories the newsroom writes, changes, hides or deletes in the admin laid over it.
- **Sanity**, as soon as `NEXT_PUBLIC_SANITY_PROJECT_ID` is set, before either: what the
  newsroom writes in Sanity Studio. Its schema is in `src/sanity/`.

## Admin: posting stories, setting the live and advertisers' videos

The admin is part of the site, at **`/admin`**. It opens with a sign-in page. The accounts are in
the database (the table `admin_users`; `npm run admin:user`, see Database); without it, in
[`src/lib/admin/users.ts`](src/lib/admin/users.ts), where `npm run admin:password -- "new
password"` prints the hash to put for a new or changed password. Either way there is one account
to start with, **`rbacadmin`**, whose password is not in the code, only its hash: ask the site's
owner for it. A sign-in lasts twelve hours.

In it, editors can:

- **Post a story**: Stories → **New story**. Headline, summary, the text (paragraphs with an
  empty line between them), section, kicker, author, date and time (Manila), a picture (an upload,
  up to 4 MB, or its address) with a description, a YouTube video, and the source; then **Save
  story**. Breaking, The Big Story, "5 things today" and documentaries are switches under
  Placement.
- **Change, hide or delete any story**, including the ones that came with the site. Untick
  **Show on the site** to keep a story but hide it, or use the buttons on its row in Stories
  (below).
- **Find and manage the stories**: Stories shows them as a table, newest first, 10 to a page
  (**20, 50 or 100 per page** at its foot; that browser keeps the choice for the next visit).
  Search them, filter them by section, placement or date, or by **All**, **On the site** and
  **Hidden**; press **Story** or **Date** to order the table by it. The tiles above it show what
  the home page has (The Big Story, 5 things today, Breaking, Documentary) and list those stories
  when pressed. Each row has **Edit**, a button to see the story on the site, **Hide** or
  **Show**, and **Delete**, which asks first.
- **Put a live on the site**: Live → under **Facebook** or **YouTube**, paste the live video's
  address (Facebook: from the browser bar while the video is open, `…/videos/1234…/`; YouTube:
  `youtube.com/watch?v=…`, `youtube.com/live/…` or `youtu.be/…`) → **Put it on the site**.
  It shows within half a minute on pages opened from then on and on the site's tabs open in the
  same browser; pages already open elsewhere show it within about two minutes. Press **End the
  live** when it ends. Before a YouTube address is saved, YouTube is asked whether the video may
  be shown on other sites, and the video's own title is used when none is given. Facebook comes first when both are set;
  `RBAC_FACEBOOK_LIVE_URL`, when set, comes before the admin's Facebook address (the page says so).
- **Play a greeting for the season**: Seasonal video → upload the video (MP4 or WebM, up to 50 MB
  with the database; best kept to a minute and a half) or paste its address on Facebook or
  YouTube, give it a title if wanted, and if wanted its dates, **Show from** and **Until**
  (Philippine time; empty: at once, and until it is switched off) → **Save**. While **Show it on the
  home page** is ticked and within its dates, the home page plays it in its banner, in place of the
  picture, like an ad: without sound and without the player's buttons, over and over (visitors who
  asked their browser for less motion or to save data get the buttons, to start it themselves);
  while RBAC is live, the live takes the banner and the greeting moves down to the Live slot. It
  comes and goes at its dates to the minute, by the visitor's clock, also on pages already open,
  and a home page left open follows what is switched off or changed here within about ten
  seconds. A visitor who goes on to another page while it
  plays keeps it, small in the bottom-right
  corner, as with the live's small player: an uploaded video carries on where it was, and the home
  page plays it big again. A live takes the corner: the corner asks every two minutes whether RBAC is
  live (on Facebook, or on YouTube as set in the admin) and plays the live instead, and the greeting
  comes back once it is over. The visitor can drag it, or close it for the rest of the visit.
  **Remove the video** takes it away, with its file. Every visitor of the home page then
  downloads the video as it plays, so keep the file small, or use a YouTube address, which streams
  at the size the visitor's connection takes.
- **Show an advertiser's video**: Advertisers → **Add a video**. The video (MP4 or WebM, up to
  50 MB with the database; MP4 plays in every browser), the advertiser's name, and if wanted a title, a line of
  description and a picture shown before it plays; then **Save video**. The upload shows its
  progress. The videos show on the Advertise page (`/advertise#advertisers`), under "What we
  do.", in the order of the list (↑ and ↓ move them); that part of the page is hidden while there
  is none. Untick **Show on the Advertise page** to keep a video but hide it. Deleting a video also
  deletes its files.

While anything is saved, uploaded, moved or deleted, a window in the middle of the page says what
is being done, with an upload's progress in percent. It cannot be closed until the work is done:
Esc and a click beside it do nothing, the page under it cannot be used, Back is held where the
browser lets a page hold it (Chrome, Edge), and closing or reloading the tab asks first. It goes by
itself once the change is made, and where a save opens another page (the list, after a story, a
show or a video is saved or deleted), once that page is on screen.

What was done, or what could not be and why, then shows in a window in the same place ("Saved",
"Deleted"; "Not saved" in red, with the reason), until it is closed with OK, Esc or a click beside
it; a refused file, picture or date says so the same way, and so does a wrong password at sign-in.
Closed, it gives the keyboard to the box to put right, if any. A list that opens with a notice
(`?saved=…`, `?deleted=…`) shows it once: the address then loses it, so a reload or Back does not
show it again. Only what stands on a page, such as the Live page's notes, stays on the page.

Where it saves: in the database (Supabase, below) when it is set up; otherwise (the site shows the
changes at once):

- **On a computer** (`npm run dev`, `npm start`): a file, `.data/admin.json`, with the uploaded
  pictures and videos in `.data/uploads/` (served at `/uploads/…`; `ADMIN_DATA_DIR` moves the
  folder). The folder is not in git: back it up if it matters.
- **On Netlify**, whose disk is read-only: Netlify Blobs, the host's own storage, which Netlify
  sets up by itself (stores `rbac-admin` and `rbac-uploads`, kept across deploys; see Netlify →
  Blobs). A Netlify function takes at most about 6 MB, so there an advertiser's video can be at
  most 4 MB; larger ones need the database's storage.

The two do not share: what is saved on a computer is not on Netlify, and the other way round. The
admin reads and writes through [`src/lib/admin/data.ts`](src/lib/admin/data.ts), which uses the
database or, without it, [`src/lib/admin/store.ts`](src/lib/admin/store.ts).

Set `ADMIN_SESSION_SECRET` (any long random text, see `.env.example`) wherever the site runs:
without it, sign-ins end when the server restarts, and on Netlify at any time.

`npm test` checks, with no browser, that passwords are kept as hashes and only the right one
matches, that the sign-in cookie cannot be changed, made up or used after it expires, and that
the site shows the admin's new, changed, hidden and deleted stories as it should, that only
real MP4 and WebM files are kept as advertisers' videos, and that the admin's list of stories
filters, orders and pages them as asked. With no database either, it checks that
every row the import and the admin write fits the tables, and that stories, programmes, the live,
the site settings and advertisers' videos read back from them as the site has them.

`npm run verify:browser` does what the newsroom does, in Chrome: it signs in (a wrong password
is refused), publishes, edits, turns, hides, schedules, drafts and deletes stories, moves the
"5 things today" picks, saves and deletes a show, puts the Facebook live on and ends it, uploads
the seasonal video and advertisers' videos, and signs out, each ending without an error, and each
saying what was done, or why not, in the window in the middle of the page. On the
home page it sees the seasonal video play in the banner, move down to the Live slot while the
Facebook live is on and come back once it ends, and wait for its start; and on the next pages,
carry on small in the corner, give the corner to the Facebook live and come back after it, and
stay away once closed. It starts
the built site itself without the database (`SUPABASE_URL` and `SUPABASE_SECRET_KEY` empty), so
nothing real is changed, and stops before anything else if a save lands anywhere but its own folder.

### Database: Supabase

With `SUPABASE_URL` and `SUPABASE_SECRET_KEY` set, the site's content and everything the admin
saves are in the newsroom's Supabase project:

| Table | What it holds |
|---|---|
| `articles` | Every story: those that came with the site (`origin` built-in) and those written in the admin; `published` false hides one |
| `authors`, `tags` | The newsroom and its topics |
| `programs`, `episodes` | The radio programmes and their past episodes |
| `live_settings` | The YouTube channel, and the Facebook and YouTube lives set in the admin |
| `site_settings` | The company's details and words: contact, socials, rate card, About, the ticker |
| `ad_videos` | The advertisers' videos on the Advertise page, in order |
| `admin_users` | Who can sign in to the admin, with the hash of each password |
| `subscribers`, `inquiries` | Newsletter sign-ups and the Contact and Advertise forms |

The uploaded pictures and videos are in its storage, in the public bucket `uploads` (at most 50
MB a file, Supabase's limit on the Free plan), and the pages load them from there. The admin's
browser sends a video straight to the storage, so the 4 MB limit of Netlify's functions does not
apply. The tables are made by [`supabase/migrations/`](supabase/migrations). Only the site's
server reads and writes them, with the secret key: row level security is on and the public roles
have no rights, so the key must stay on the server (never in a `NEXT_PUBLIC_` variable).

To set up a project:

1. Create a project at [supabase.com](https://supabase.com/dashboard) and apply the migration:
   `supabase db push` with the Supabase CLI, or paste the file into the dashboard's SQL Editor and
   run it.
2. Put the project's URL (`https://<ref>.supabase.co`) and a secret key (Project Settings → API
   Keys, `sb_secret_…`) in `.env.local` as `SUPABASE_URL` and `SUPABASE_SECRET_KEY`, and in
   Netlify (Site configuration → Environment variables), then deploy again.
3. `npm run supabase:import` copies the built-in content in: the stories, the newsroom, the
   programmes and their episodes, the live and site settings, and the accounts of `users.ts`. It
   fills only the tables that are still empty; `npm run supabase:import -- --replace` writes the
   built-in rows again, over the newsroom's changes to them.
4. Accounts: `npm run admin:user -- <username> "<name>" "<password>"` adds one or changes its
   name and password, `npm run admin:user -- --remove <username>` removes one (its person is
   signed out at their next page), `npm run admin:user -- --list` lists them.

What the admin saved on Netlify before the database (in Netlify Blobs) is not lost: once the site
runs with the database, the admin's Stories page offers **Copy into the database**, which copies
those stories, deletions, lives, videos and their files, once.

The site's reads are kept for five minutes in Next.js's data cache, and refreshed at once when the
admin saves, so visitors and the live checks of every open page do not each ask the database. A
change made in Supabase's own dashboard (Table Editor) shows on the site within five minutes.
When the database cannot be read, a page whose refresh fails stays as it was, and the admin says
it cannot save. Supabase pauses a Free plan project that has had almost no database activity for
a week (it emails a week before): the site's visitors keep it active, and a paused project is
resumed in the dashboard (Resume project) within 90 days.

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
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | The database: content, the admin's saves, accounts, sign-ups and inquiries, uploads (see Database). Server only |
| `ADMIN_DATA_DIR` | Where the admin saves stories, pictures and videos without the database; default `.data` |
| `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET` | Turn on Sanity as the content source |
| `SANITY_API_READ_TOKEN` | Drafts in preview mode |
| `SANITY_API_WRITE_TOKEN` | Store newsletter sign-ups and advertising inquiries in Sanity instead of the database |
| `SANITY_REVALIDATE_SECRET`, `SANITY_PREVIEW_SECRET` | Protect `/api/revalidate` and `/api/preview` |
| `RESEND_API_KEY`, `INQUIRY_TO_EMAIL`, `INQUIRY_FROM_EMAIL` | Email inquiries through Resend |
| `RBAC_FACEBOOK_PAGE_TOKEN`, `RBAC_FACEBOOK_PAGE_ID` | Find out by itself when RBAC News is live on Facebook (see above) |
| `RBAC_FACEBOOK_LIVE_URL`, `RBAC_FACEBOOK_LIVE_TITLE` | Name a Facebook broadcast by hand instead |
| `NEXT_PUBLIC_ANALYTICS` | `vercel` loads Vercel Web Analytics (it only reports on Vercel) |
| `NEXT_PUBLIC_RBAC_FIXED_NOW` | Freezes the clock, for visual tests only |

## Deploy

Netlify builds with `npm run build` and the Next.js runtime (`netlify.toml`). Set the
environment variables in the Netlify project, not in the repository: at least
`ADMIN_SESSION_SECRET`, `SUPABASE_URL` and `SUPABASE_SECRET_KEY`.

On Netlify, pictures uploaded through the admin (to Supabase Storage or `/uploads/`) are made
smaller for each screen by Netlify's image service (`/.netlify/images`); `netlify.toml` allows the
Supabase storage address for it. Elsewhere they are sent as they were uploaded.

Netlify bills in credits: each production deploy (each push to `main`), each request, and each
run of the server. `/api/live-status`, which the home page asks every 30 seconds while it is in
view, is kept for those 30 seconds in Netlify's shared CDN cache (`Netlify-CDN-Cache-Control:
public, durable`), so the server answers it about twice a minute however many pages are open; the
Facebook check (`/api/live/facebook`) is kept the same way. A live or greeting switched in the admin
therefore reaches pages already open within about a minute; a greeting's start and end times stay
exact, by the visitor's clock.

### Forms

The newsletter and the inquiry form keep scripts out without a puzzle for the reader
(`src/lib/server/formGuard.ts`):

- the form asks `/api/form-ticket` for a signed ticket when it is first used, and the server takes
  a send only with a ticket that is at least 2 seconds and at most 24 hours old;
- one address may send each form at most 5 times in 10 minutes;
- the database takes at most 3 inquiries an hour from one email, 30 inquiries an hour in all,
  and 60 sign-ups an hour;
- an inquiry may carry at most 5 links;
- on both forms, a hidden field catches bots that fill in everything.

If a page cannot be made (the database not answering, say), the reader sees "We lost the signal"
with Try again, not a bare error: `error.tsx` in the site and the admin, `global-error.tsx`, and
`src/pages/500.tsx` for a cached page that fails its first render.

## Project layout

```
src/app/                 routes: (site)/ for pages, admin/ for the admin, api/ for endpoints, studio/ for Sanity
src/components/          site chrome, cards, player, motion, and one folder per page area
src/lib/                 content API, admin (sign-in, accounts, saving), Supabase, dates (Asia/Manila), radio schedule, helpers
src/content/seed/        the sample content
src/sanity/              Sanity schema and Studio configuration
supabase/migrations/     the database's tables and storage (Supabase)
scripts/                 copying content into Supabase or Sanity, the admin's accounts and passwords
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
