# UI match: rebuild against the live site

Generated 2026-12-07 by `tests/visual/report.mjs` from `tests/visual/compare.mjs`.

Reference: full-page screenshots of https://rbac-news.netlify.app taken on 2026-12-07
(`reference/screens/`). Rebuild: this repo's production build with the clock frozen at the reference time
(`NEXT_PUBLIC_RBAC_FIXED_NOW=2026-12-07T05:47:15.445Z`). Pass: at most 2.00 % of pixels differ
(pixelmatch, threshold 0.1, anti-aliasing ignored) and the page height is identical.

**57 of 57 pass.**

| Template | Route | Width | Diff | Height (px) | Result |
|---|---|---|---|---|---|
| home | `/` | 390 | 0.00 % | 15407 | pass |
| home | `/` | 768 | 0.01 % | 15884 | pass |
| home | `/` | 1440 | 0.00 % | 11802 | pass |
| section | `/news` | 390 | 0.00 % | 7574 | pass |
| section | `/news` | 768 | 0.00 % | 6058 | pass |
| section | `/news` | 1440 | 0.00 % | 5280 | pass |
| article | `/news/signal-no-2-raised-zambales-bataan-tropical-storm` | 390 | 0.00 % | 7015 | pass |
| article | `/news/signal-no-2-raised-zambales-bataan-tropical-storm` | 768 | 0.00 % | 5432 | pass |
| article | `/news/signal-no-2-raised-zambales-bataan-tropical-storm` | 1440 | 0.00 % | 4925 | pass |
| article-entertainment | `/entertainment/local-indie-film-sweeps-central-luzon-film-festival` | 390 | 0.00 % | 6471 | pass |
| article-entertainment | `/entertainment/local-indie-film-sweeps-central-luzon-film-festival` | 768 | 0.00 % | 5068 | pass |
| article-entertainment | `/entertainment/local-indie-film-sweeps-central-luzon-film-festival` | 1440 | 0.00 % | 4496 | pass |
| article-sports | `/sports/provincial-basketball-finals-deciding-game-five` | 390 | 0.00 % | 6287 | pass |
| article-sports | `/sports/provincial-basketball-finals-deciding-game-five` | 768 | 0.00 % | 4921 | pass |
| article-sports | `/sports/provincial-basketball-finals-deciding-game-five` | 1440 | 0.00 % | 4444 | pass |
| author | `/author/marisol-dagohoy` | 390 | 0.00 % | 5822 | pass |
| author | `/author/marisol-dagohoy` | 768 | 0.00 % | 4078 | pass |
| author | `/author/marisol-dagohoy` | 1440 | 0.00 % | 3052 | pass |
| topic | `/topic/weather` | 390 | 0.00 % | 2015 | pass |
| topic | `/topic/weather` | 768 | 0.00 % | 2035 | pass |
| topic | `/topic/weather` | 1440 | 0.00 % | 1638 | pass |
| shows | `/shows` | 390 | 0.01 % | 5900 | pass |
| shows | `/shows` | 768 | 0.00 % | 4009 | pass |
| shows | `/shows` | 1440 | 0.00 % | 3073 | pass |
| show | `/shows/umagang-balita` | 390 | 0.00 % | 2943 | pass |
| show | `/shows/umagang-balita` | 768 | 0.00 % | 2447 | pass |
| show | `/shows/umagang-balita` | 1440 | 0.00 % | 2033 | pass |
| live | `/live` | 390 | 0.00 % | 4615 | pass |
| live | `/live` | 768 | 0.00 % | 3922 | pass |
| live | `/live` | 1440 | 0.00 % | 3267 | pass |
| about | `/about` | 390 | 0.00 % | 5982 | pass |
| about | `/about` | 768 | 0.00 % | 6133 | pass |
| about | `/about` | 1440 | 0.00 % | 4757 | pass |
| advertise | `/advertise` | 390 | 0.00 % | 8329 | pass |
| advertise | `/advertise` | 768 | 0.00 % | 6482 | pass |
| advertise | `/advertise` | 1440 | 0.00 % | 4547 | pass |
| contact | `/contact` | 390 | 0.00 % | 3747 | pass |
| contact | `/contact` | 768 | 0.00 % | 3153 | pass |
| contact | `/contact` | 1440 | 0.00 % | 2246 | pass |
| privacy | `/privacy` | 390 | 0.00 % | 3924 | pass |
| privacy | `/privacy` | 768 | 0.00 % | 3018 | pass |
| privacy | `/privacy` | 1440 | 0.00 % | 2818 | pass |
| terms | `/terms` | 390 | 0.00 % | 2894 | pass |
| terms | `/terms` | 768 | 0.00 % | 2416 | pass |
| terms | `/terms` | 1440 | 0.00 % | 2170 | pass |
| search | `/search` | 390 | 0.00 % | 2978 | pass |
| search | `/search` | 768 | 0.00 % | 2603 | pass |
| search | `/search` | 1440 | 0.00 % | 2042 | pass |
| search-results | `/search?q=storm` | 390 | 0.00 % | 2073 | pass |
| search-results | `/search?q=storm` | 768 | 0.00 % | 1876 | pass |
| search-results | `/search?q=storm` | 1440 | 0.00 % | 1380 | pass |
| components | `/dev/components` | 390 | 0.00 % | 13328 | pass |
| components | `/dev/components` | 768 | 0.00 % | 13195 | pass |
| components | `/dev/components` | 1440 | 0.00 % | 10790 | pass |
| notfound | `/this-page-does-not-exist` | 390 | 0.00 % | 3282 | pass |
| notfound | `/this-page-does-not-exist` | 768 | 0.00 % | 2236 | pass |
| notfound | `/this-page-does-not-exist` | 1440 | 0.00 % | 1888 | pass |

## Masked regions

Blanked in both images because they change with the real clock rather than with the code:

- every `<time>` element (relative times such as "42 min ago")
- the breaking-news marquee (`.marquee`), which scrolls continuously
- live: `section[aria-label='Live updates'] ol > li > div > p.mono`
- home: 

## Deliberate differences

- None in the rendering. The brand assets (logo, icons) are the owner's and are kept.
- `/api/articles` is no longer cached by the CDN without its query string (a bug on the live site).
- Vercel Web Analytics loads only when `NEXT_PUBLIC_ANALYTICS=vercel` (it cannot report on Netlify).
