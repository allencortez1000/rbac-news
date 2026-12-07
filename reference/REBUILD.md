# How RBAC News was rebuilt from its deploy

The original source of the site at https://rbac-news.netlify.app was not available. This repo
was reconstructed from two things: the compiled deploy (`deploy-*/`, kept beside the repo, not in
Git) and a read-only capture of the live pages (`reference/`, see `RECON.md`). The goal was the
same markup, Tailwind classes, text and behaviour as the live site, proved by pixel diffs against
reference screenshots.

Use this file if something still has to be recovered from the deploy, or if the comparison has
to be repeated.

## Sources of truth, in order

1. **Client components** exist in the compiled bundle. Print one with
   `python -I reference/jsmodule.py <ExportName | moduleId>` and de-minify it faithfully into
   TypeScript: same markup, classes, state, effects, timings, aria attributes, analytics events.
   Module ids in the December 5, 2026 deploy: LiveBand 83833 · FeatureRail 88032 ·
   NewsletterForm 98769 · LiveBlog 55397 · LiteYouTube 68157 · ShareRow 49336 ·
   ReadingProgress 56659 · SectionFeed 64311 · SearchPage 31054 · EpisodeList 23197 ·
   InquiryForm 38911 · Studio config (Sanity schema) 21796. Inside them, `(0,x.jsx)` is JSX,
   `x.cx` is `cx`, `x.m.div` is Motion `m.div`, `x.N` is `AnimatePresence`, `x.L` is `EASE`,
   `(0,x.fF)` is `relativeTime`, `x.Ph` is `SECTION_LABELS`, `x.yO` is `StoryCard`, `x.Wb` is
   `StoryMeta`, `x.U` is `ArrowButton`, `x.u` is `trackEvent`, `x.F` is `usePlayer`,
   `r(15239).default` is `next/image`, `r(52619)` is `next/link`.
2. **Server-rendered markup** (pages and server components): convert the captured server HTML
   with `python -I reference/html2jsx.py reference/raw-html/<page>.html "<selector>"` (selectors:
   `#id`, `tag`, `tag.class.class`, `tag[attr=value]`, `--nth=N`). It keeps every class, SVG path
   and inline style. `reference/skeletons/<template>.txt` is a quick outline of a page;
   `reference/raw-html/<page>.flight.txt` holds the props each client component received:
   `python -I reference/flightprops.py reference/raw-html/<page>.flight.txt <ComponentName> --max=4000`.
3. **Metadata**: `<title>`, description, canonical, Open Graph and JSON-LD come from the `<head>`
   and body of `reference/raw-html/<page>.html`.
4. **Sample content**: `python -I reference/extract_seed.py` rebuilds `src/content/seed/*.json`
   from the captured pages. Dates are stored as offsets from the capture time.
5. **Design tokens**: `python -I reference/tokens.py <deploy folder>` writes `tokens.json` from
   the compiled CSS; `src/app/globals.css` carries the same values in its `@theme` block.
6. **Screenshots** (`reference/screens/<template>@<width>.png`, widths 390, 768, 1440) are for
   checking layout, never for reading values.

Page files in `reference/raw-html/`: `home`, `news`, `entertainment`, `sports`, `news__<slug>`
etc. for articles, `author__<slug>`, `topic__<tag>`, `shows`, `shows__<slug>`, `live`, `about`,
`advertise`, `contact`, `privacy`, `terms`, `search`, `search__q=storm`, `dev__components`,
`this-page-does-not-exist`.

The bulky capture folders (`html/`, `raw-html/`, `raw/`, `screens/`, `styles/`, `skeletons/`) and
the deploy are not in Git. Keep a copy with the project files; without them the scripts above and
the visual comparison cannot run.

## Conventions the rebuild follows

- TypeScript, strict. Server components by default; `'use client'` only where the original was a
  client component.
- Class names, text and SVGs exactly as the original. No new colours, sizes or spacing.
- Internal links with `next/link`, keeping `prefetch={false}` where the original had it. Images
  with `next/image` and the original's `fill`, `sizes`, `priority` and `quality` (62 for heroes).
- Dates: never `new Date()` for "now"; use `currentTime()` from `src/lib/now.ts` so the frozen
  test clock works.

## Repeating the comparison

Run the site with the clock frozen at the capture time. For a production build the variable must
be set for the build as well as the server, because pages are prerendered:

```bash
export NEXT_PUBLIC_RBAC_FIXED_NOW=2026-12-07T05:47:15.445Z
npx next build && npx next start -p 3100        # or: npx next dev -p 3100
```

Then:

```bash
node tests/visual/compare.mjs [template …] [--widths=390,768,1440]   # pixel diff per width
node tests/visual/side-by-side.mjs <template> <width> <y> <height>   # one region, both versions
python -I reference/compare_html.py                                  # server HTML and <head> of all 75 pages
node tests/visual/report.mjs                                         # writes reports/ui-match.md
```

`compare.mjs` writes `tests/visual/__diff__/<template>@<width>.diff.png` (red = different) and
`.rebuild.png`. A page passes when at most 2.00 % of pixels differ and its height is identical
at 390, 768 and 1440. Timestamps and the breaking-news marquee are masked; anything else that
moves with the real clock on the live site is listed in `tests/visual/masks/*.json`.

The comparison only means something while the live site is still the December 2026 version. Once
the site is redesigned, the reference screenshots describe the old design.
