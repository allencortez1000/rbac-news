// Read-only capture of the public RBAC News site: rendered HTML for every sitemap URL,
// full-page screenshots of one page per template at 390 / 768 / 1440, key computed styles,
// and a log of the non-static requests each page makes. GET only. No forms are submitted.
// Usage: node capture.mjs <path to this reference folder> [--screens-only]   (run where playwright-core is installed)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const ORIGIN = 'https://rbac-news.netlify.app';
const OUT = process.argv[2] || path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const sitemap = fs.readFileSync(path.join(OUT, 'raw', 'sitemap.xml'), 'utf8');
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(/^https?:\/\/[^/]+/, '') || '/');
const extra = ['/search', '/search?q=storm', '/dev/components', '/this-page-does-not-exist'];
const all = [...new Set([...paths, ...extra])];

// one representative per template gets screenshots and styles
const first = re => all.find(p => re.test(p));
const templates = {
  home: '/', section: '/news', article: first(/^\/news\/.+/), 'article-entertainment': first(/^\/entertainment\/.+/), 'article-sports': first(/^\/sports\/.+/),
  author: first(/^\/author\//), topic: first(/^\/topic\//), shows: '/shows', show: first(/^\/shows\/.+/), live: '/live', about: '/about', advertise: '/advertise',
  contact: '/contact', privacy: '/privacy', terms: '/terms', search: '/search', 'search-results': '/search?q=storm', components: '/dev/components', notfound: '/this-page-does-not-exist',
};
const slug = p => (p === '/' ? 'home' : p.replace(/^\//, '').replace(/[\/?=&]+/g, '__'));

const STYLES = () => {
  const pick = (el) => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return { tag: el.tagName.toLowerCase(), cls: (el.className && el.className.baseVal === undefined ? el.className : '').toString().slice(0, 160), text: (el.innerText || '').trim().slice(0, 60),
    font: `${s.fontWeight} ${s.fontSize}/${s.lineHeight} ${s.fontFamily.split(',')[0]}`, ls: s.letterSpacing, tt: s.textTransform, color: s.color, bg: s.backgroundColor, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top + scrollY),
    pad: s.padding, radius: s.borderRadius, border: s.borderTopWidth + ' ' + s.borderTopColor, display: s.display, gap: s.gap, gtc: s.gridTemplateColumns.slice(0, 80) }; };
  const out = {};
  for (const sel of ['body', 'header', 'nav', 'main', 'footer', 'h1', 'h2', 'h3', 'p', 'a', 'button', 'input', 'article', 'figure', 'img', 'time', 'section', 'aside', 'ul', 'form', 'blockquote', 'figcaption'])
    out[sel] = [...document.querySelectorAll(sel)].filter(e => e.getBoundingClientRect().width > 0).slice(0, sel.length <= 2 || sel === 'img' ? 14 : 8).map(pick);
  out.meta = { title: document.title, lang: document.documentElement.lang, htmlClass: document.documentElement.className, bodyClass: document.body.className, docH: document.documentElement.scrollHeight,
    metas: [...document.querySelectorAll('meta[name],meta[property]')].map(m => [(m.getAttribute('name') || m.getAttribute('property')), (m.content || '').slice(0, 160)]),
    links: [...document.querySelectorAll('link[rel]')].map(l => [l.rel, (l.getAttribute('href') || '').slice(0, 120), l.type || '']).filter(l => !/stylesheet|preload|modulepreload/.test(l[0]) || /font/.test(l[2])),
    jsonld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent.slice(0, 3000)) };
  return out;
};
const HTML = () => { const d = document.documentElement.cloneNode(true); d.querySelectorAll('script:not([type="application/ld+json"]), next-route-announcer, link[rel="preload"], link[rel="modulepreload"]').forEach(e => e.remove()); return '<!DOCTYPE html>\n' + d.outerHTML; };

const browser = await chromium.launch({ channel: 'chrome' });
const network = {}; const index = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-PH', timezoneId: 'Asia/Manila' });

async function capture(p) {
  const page = await ctx.newPage(); const reqs = [];
  page.on('response', r => { const u = new URL(r.url()); if (/\/_next\/static\/|\.(woff2?|png|jpg|jpeg|svg|webp|avif|ico|css|mp3)(\?|$)/.test(u.pathname + u.search) && u.origin === ORIGIN) return; reqs.push(`${r.request().method()} ${r.status()} ${u.origin === ORIGIN ? '' : u.origin}${u.pathname}${u.search ? '?' + [...u.searchParams.keys()].join('&') : ''} [${(r.headers()['content-type'] || '').split(';')[0]}]`); });
  const res = await page.goto(ORIGIN + p, { waitUntil: 'networkidle', timeout: 60000 }).catch(e => ({ status: () => 'ERR ' + e.message.slice(0, 60) }));
  await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 800) { scrollTo(0, y); await new Promise(r => setTimeout(r, 90)); } scrollTo(0, 0); }).catch(() => {});
  await page.waitForTimeout(400);
  const html = await page.evaluate(HTML).catch(() => '');
  fs.writeFileSync(path.join(OUT, 'html', slug(p) + '.html'), html);
  network[p] = [...new Set(reqs)];
  index.push({ path: p, status: typeof res.status === 'function' ? res.status() : '?', title: await page.title().catch(() => ''), bytes: html.length });
  await page.close();
}
const SCREENS_ONLY = process.argv.includes('--screens-only');
const queue = SCREENS_ONLY ? [] : [...all];
await Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) await capture(queue.shift()); }));
await ctx.close();

for (const [name, p] of Object.entries(templates)) {
  if (!p) continue;
  for (const w of [1440, 768, 390]) {
    const c = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, deviceScaleFactor: 1, isMobile: w === 390, hasTouch: w === 390, locale: 'en-PH', timezoneId: 'Asia/Manila' });
    const page = await c.newPage();
    await page.goto(ORIGIN + p, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
    // Instant scrolling: the site sets scroll-behavior: smooth, which left the page mid-scroll
    // (and the sticky header displaced) in the first capture.
    await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' }).catch(() => {});
    await page.evaluate(async () => { await document.fonts.ready; for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { scrollTo(0, y); await new Promise(r => setTimeout(r, 100)); } scrollTo(0, 0); }).catch(() => {});
    await page.waitForFunction(() => window.scrollY === 0).catch(() => {});
    await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur()).catch(() => {});
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, 'screens', `${name}@${w}.png`), fullPage: true }).catch(() => {});
    if (w !== 768) fs.writeFileSync(path.join(OUT, 'styles', `${name}@${w}.json`), JSON.stringify(await page.evaluate(STYLES).catch(e => ({ error: String(e) })), null, 1));
    await c.close();
  }
}
await browser.close();
if (!SCREENS_ONLY) {
  fs.writeFileSync(path.join(OUT, 'network.json'), JSON.stringify(network, null, 1));
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ capturedAt: new Date().toISOString(), templates, pages: index.sort((a, b) => a.path.localeCompare(b.path)) }, null, 1));
}
console.log('pages', index.length, 'non-200:', index.filter(i => i.status !== 200).map(i => i.path + ' ' + i.status).join(', ') || 'none');
console.log('templates:', JSON.stringify(templates));
