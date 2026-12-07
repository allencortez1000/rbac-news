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

With no environment variables the site runs on its built-in sample content (24 articles, 4
authors, 6 radio programs), the same content the live site was showing. Dates in the sample are
relative to the current time, so the stories always read as recent.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm test` | Checks the Sanity queries against a mock dataset |
| `node tests/visual/compare.mjs` | Screenshot comparison with the original (see below) |

## Content

`src/lib/content/index.ts` is the only way pages read content. It uses one of two sources:

- **Sample content** (default): `src/content/seed/*.json`, extracted from the live site by
  `reference/extract_seed.py`.
- **Sanity**, as soon as `NEXT_PUBLIC_SANITY_PROJECT_ID` is set. The Studio is part of the site at
  `/studio`; its schema is in `src/sanity/`.

To move to Sanity: create a project at sanity.io, add your site's address (and
`http://localhost:3000`) to the project's CORS origins with credentials allowed, fill in the
Sanity variables in `.env.local` and in Netlify, and open `/studio`.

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
