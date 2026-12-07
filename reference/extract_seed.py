"""Build the sample content (src/content/seed/*.json) from the captured live site.

Usage: python -I extract_seed.py <reference dir> <seed output dir>

Sources, all captured read-only from rbac-news.netlify.app on 2026-12-07:
  raw/api_articles_all.json        article metadata and flags (24)
  raw-html/<section>__<slug>.html  article bodies, rendered server-side
  raw-html/*.flight.txt            props of client components (live blog, programs, live status)
  raw-html/author__*.html          author roles, bios and social links
  raw-html/advertise.html          packages and audience figures
  raw-html/home.html               organisation details (JSON-LD)

Dates on the live site are offsets from the time of the request. They are stored here as
minutes (articles, live updates) or days (episodes) before "now" and turned back into dates
when the site renders.
"""
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser

sys.stdout.reconfigure(encoding="utf-8")
REF, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
ANCHOR_MINUTES = 42  # the breaking storm story reads "42 min ago" on every captured page


def iso(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


class Node:
    __slots__ = ("tag", "attrs", "kids", "text")

    def __init__(self, tag, attrs=None, text=None):
        self.tag, self.attrs, self.kids, self.text = tag, dict(attrs or []), [], text

    def cls(self):
        return (self.attrs.get("class") or "").split()

    def find(self, pred):
        for k in self.kids:
            if k.tag != "#text" and pred(k):
                return k
            r = k.find(pred) if k.tag != "#text" else None
            if r:
                return r
        return None

    def find_all(self, pred, out=None):
        out = [] if out is None else out
        for k in self.kids:
            if k.tag != "#text":
                if pred(k):
                    out.append(k)
                k.find_all(pred, out)
        return out

    def textc(self):
        if self.tag == "#text":
            return self.text
        return "".join(k.textc() for k in self.kids if k.tag not in ("script", "style"))


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root")
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs)
        self.stack[-1].kids.append(n)
        if tag not in VOID:
            self.stack.append(n)

    def handle_startendtag(self, tag, attrs):
        self.stack[-1].kids.append(Node(tag, attrs))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        self.stack[-1].kids.append(Node("#text", text=data))


def load(path):
    h = open(path, encoding="utf-8", errors="replace").read()
    h = re.sub(r"<!--.*?-->", "", h, flags=re.S)
    t = Tree()
    t.feed(h)
    return t.root


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def flight_rows(name):
    data = open(os.path.join(REF, "raw-html", name + ".flight.txt"), encoding="utf-8").read()
    rows = dict(re.findall(r"^([0-9a-f]+):(.*)$", data, re.M))
    mods = {k: m.group(1) for k, v in rows.items() for m in [re.match(r'I\[\d+,\[.*?\],"([^"]*)"', v)] if m}
    return data, rows, mods


def match_obj(s, i):
    depth, j, ins, esc = 0, i, False, False
    while j < len(s):
        c = s[j]
        if ins:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                ins = False
        else:
            if c == '"':
                ins = True
            elif c in "{[":
                depth += 1
            elif c in "}]":
                depth -= 1
                if depth == 0:
                    return s[i:j + 1]
        j += 1
    raise ValueError("unbalanced")


def props_of(name, component):
    data, rows, mods = flight_rows(name)
    out = []
    for k, n in mods.items():
        if n != component:
            continue
        for m in re.finditer(r'\["\$","\$L%s",(?:null|"[^"]*"),\{' % k, data):
            out.append(json.loads(match_obj(data, m.end() - 1)))
    return out, rows


def deref(value, rows, root_props):
    """Resolve "$undefined" and "$6:props:...:path" references the flight format uses."""
    if value == "$undefined":
        return None
    if isinstance(value, str) and value.startswith("$") and ":" in value:
        parts = value[1:].split(":")
        try:
            cur = json.loads(rows[parts[0]])
        except Exception:
            return value
        for p in parts[1:]:
            if isinstance(cur, list) and len(cur) == 4 and cur[0] == "$" and p == "props":
                cur = cur[3]
                continue
            cur = cur[int(p)] if isinstance(cur, list) else cur.get(p)
            if isinstance(cur, str) and cur.startswith("$") and ":" in cur:
                cur = deref(cur, rows, root_props)
        # The resolved value can itself hold "$undefined" or further references.
        return deref(cur, rows, root_props) if isinstance(cur, (dict, list)) else (None if cur == "$undefined" else cur)
    if isinstance(value, list):
        return [deref(v, rows, root_props) for v in value]
    if isinstance(value, dict):
        return {k: deref(v, rows, root_props) for k, v in value.items()}
    return value


# ── articles ────────────────────────────────────────────────────────────────
api = json.load(open(os.path.join(REF, "raw", "api_articles_all.json"), encoding="utf-8"))["items"]
storm = next(a for a in api if a["breaking"])
api_now = iso(storm["publishedAt"]) + timedelta(minutes=ANCHOR_MINUTES)


def minutes_before(now, when):
    return round((now - iso(when)).total_seconds() / 60)


def spans(node, key):
    text = norm(node.textc())
    return [{"_type": "span", "_key": key + "s", "text": text, "marks": []}]


def body_blocks(slug, root):
    prose = root.find(lambda n: n.tag == "div" and "prose-editorial" in n.cls())
    blocks = []
    for i, el in enumerate(k for k in prose.kids if k.tag != "#text"):
        key = "%s-b%02d" % (slug[:24], i)
        if el.tag in ("p", "h2", "h3", "h4", "blockquote"):
            blocks.append({"_type": "block", "_key": key, "style": "normal" if el.tag == "p" else el.tag, "markDefs": [], "children": spans(el, key)})
        elif el.tag in ("ul", "ol"):
            for j, li in enumerate(k for k in el.kids if k.tag == "li"):
                lk = "%s-%d" % (key, j)
                blocks.append({"_type": "block", "_key": lk, "style": "normal", "listItem": "bullet" if el.tag == "ul" else "number", "level": 1, "markDefs": [], "children": spans(li, lk)})
        elif el.tag == "figure" and "pullquote" in el.cls():
            quote = norm(el.find(lambda n: n.tag == "blockquote").textc()).strip("“”\"")
            cap = el.find(lambda n: n.tag == "figcaption")
            blocks.append({"_type": "pullquote", "_key": key, "text": quote, "attribution": norm(cap.textc()) if cap else None})
        elif el.tag == "figure" and el.find(lambda n: n.tag == "audio"):
            audio = el.find(lambda n: n.tag == "audio")
            title = norm(el.find(lambda n: n.tag == "span" and "headline" in n.cls()).textc())
            mins = re.search(r"(\d+)", norm(el.find(lambda n: n.tag == "span" and "meta" in n.cls()).textc()))
            blocks.append({"_type": "audioBlock", "_key": key, "title": title, "url": audio.attrs.get("src"), "duration": int(mins.group(1)) * 60 if mins else None})
        elif el.tag == "figure" and el.find(lambda n: n.tag == "img" and "i.ytimg.com/vi/" in (n.attrs.get("src") or "")):
            # A YouTube embed: the page shows the poster frame until it is played.
            video_id = re.search(r"/vi/([\w-]+)/", el.find(lambda n: n.tag == "img").attrs["src"]).group(1)
            cap = el.find(lambda n: n.tag == "figcaption")
            blocks.append({"_type": "videoBlock", "_key": key, "url": "https://www.youtube.com/watch?v=" + video_id, "caption": norm(cap.textc()) if cap else None})
        elif el.tag == "figure" and el.find(lambda n: n.tag == "img"):
            img = el.find(lambda n: n.tag == "img")
            cap = el.find(lambda n: n.tag == "figcaption")
            credit_span = cap.find(lambda n: n.tag == "span") if cap else None
            credit = norm(credit_span.textc()).replace("Photo:", "").strip() if credit_span else None
            caption = norm(cap.textc()) if cap else None
            if caption and credit_span:
                caption = norm(caption.replace(norm(credit_span.textc()), ""))
            aspect = re.search(r"aspect-\[(\d+)/(\d+)\]", " ".join(el.find(lambda n: n.tag == "div").cls()))
            blocks.append({"_type": "imageBlock", "_key": key,
                           "url": re.sub(r"\?.*$", "", img.attrs.get("src") or ""), "alt": img.attrs.get("alt") or "",
                           "caption": caption or None, "credit": credit, "crop": "%s:%s" % aspect.groups() if aspect else "3:2"})
        else:
            raise SystemExit("unknown body element %s %s in %s" % (el.tag, el.cls(), slug))
    return blocks


# The live blog's own page carries every update; the /live page only shows the newest four.
LIVE_PAGES = {a["slug"]: "%s__%s" % (a["section"], a["slug"]) for a in api if a["type"] == "liveblog"}


def live_updates(slug):
    page = LIVE_PAGES[slug]
    props, rows = props_of(page, "LiveBlog")
    lb = next(p for p in props if p.get("slug") == slug)
    flight = open(os.path.join(REF, "raw-html", page + ".flight.txt"), encoding="utf-8").read()
    m = re.search(r'"slug":"%s"[^{}]*?"publishedAt":"([^"]+)"' % storm["slug"], flight)
    if not m:
        raise SystemExit("could not anchor the clock of " + page)
    now = iso(m.group(1)) + timedelta(minutes=ANCHOR_MINUTES)
    return [{"_key": u["_key"], "minutesAgo": minutes_before(now, u["time"]), "title": u["title"], "body": u["body"],
             "pinned": bool(u.get("pinned"))} for u in deref(lb["initial"], rows, lb)]


articles = []
for a in api:
    root = load(os.path.join(REF, "raw-html", "%s__%s.html" % (a["section"], a["slug"])))
    art = {
        "_id": a["_id"], "title": a["title"], "slug": a["slug"], "section": a["section"], "kicker": a["kicker"], "dek": a["dek"],
        "heroImage": a["heroImage"], "author": a["author"]["slug"], "tags": [t["slug"] for t in a["tags"]],
        "publishedMinutesAgo": minutes_before(api_now, a["publishedAt"]),
        "updatedMinutesAgo": minutes_before(api_now, a["updatedAt"]) if a.get("updatedAt") else None,
        "type": a["type"], "breaking": a["breaking"], "top5": a["top5"], "featured": a["featured"], "documentary": a["documentary"],
        "body": body_blocks(a["slug"], root),
    }
    if a["type"] == "liveblog":
        art["liveUpdates"] = live_updates(a["slug"])
    articles.append(art)

# ── authors and tags ───────────────────────────────────────────────────────
authors, seen = [], set()
for a in api:
    au = a["author"]
    if au["slug"] in seen:
        continue
    seen.add(au["slug"])
    root = load(os.path.join(REF, "raw-html", "author__%s.html" % au["slug"]))
    main = root.find(lambda n: n.tag == "main")
    head = main.find(lambda n: n.tag == "header")
    bio = head.find(lambda n: n.tag == "p" and "dek" in n.cls())
    social_ul = head.find(lambda n: n.tag == "ul" and (n.attrs.get("aria-label") or "").endswith("on social media"))
    socials = [{"platform": norm(l.attrs.get("aria-label") or ""), "url": l.attrs.get("href")} for l in social_ul.find_all(lambda n: n.tag == "a")] if social_ul else []
    authors.append({"name": au["name"], "slug": au["slug"], "role": au["role"], "initials": au["initials"], "avatar": au["avatar"],
                    "bio": norm(bio.textc()) if bio else "", "socials": socials})

tags, seen = [], set()
for a in api:
    for t in a["tags"]:
        if t["slug"] not in seen:
            seen.add(t["slug"])
            tags.append({"name": t["name"], "slug": t["slug"]})
# The original lists tags in its own order (the sitemap's), which the tag filters follow.
sitemap = open(os.path.join(REF, "raw", "sitemap.xml"), encoding="utf-8").read()
topic_order = re.findall(r"<loc>[^<]*/topic/([^<]+)</loc>", sitemap)
tags.sort(key=lambda t: topic_order.index(t["slug"]) if t["slug"] in topic_order else len(topic_order))

# ── radio programs ─────────────────────────────────────────────────────────
programs = []
shows_root = load(os.path.join(REF, "raw-html", "shows.html"))
show_slugs = []
for a in shows_root.find_all(lambda n: n.tag == "a" and re.fullmatch(r"/shows/[\w-]+", n.attrs.get("href") or "")):
    s = a.attrs["href"].split("/")[-1]
    if s not in show_slugs:
        show_slugs.append(s)
capture_day = datetime(2026, 12, 7)
for s in show_slugs:
    props, rows = props_of("shows__" + s, "EpisodeList")
    p = deref(props[0]["program"], rows, props[0])
    programs.append({
        "_id": p["_id"], "title": p["title"], "slug": p["slug"], "host": p["host"]["slug"] if p.get("host") else None,
        "coverArt": p["coverArt"], "description": p["description"], "schedule": p["schedule"], "streamUrl": p["streamUrl"],
        "episodes": [{"_key": e["_key"], "title": e["title"], "daysAgo": (capture_day - datetime.fromisoformat(e["date"])).days,
                      "audioUrl": e.get("audioUrl"), "duration": e.get("duration"), "description": e.get("description")} for e in p.get("episodes") or []],
    })

# The original lists programs in airing order (the sitemap's), not with the one on air first.
show_order = re.findall(r"<loc>[^<]*/shows/([^<]+)</loc>", sitemap)
programs.sort(key=lambda p: show_order.index(p["slug"]) if p["slug"] in show_order else len(show_order))

# ── live status ────────────────────────────────────────────────────────────
band, brows = props_of("home", "LiveBand")
live = deref(band[0]["live"], brows, band[0])
live_status = {"isLive": live["isLive"], "youtubeUrl": live["youtubeUrl"], "youtubeChannelId": live.get("youtubeChannelId") or "",
               "title": live["title"], "nextProgram": (live.get("nextProgram") or {}).get("slug"), "lastStreamUrl": live.get("lastStreamUrl")}

# ── site settings ──────────────────────────────────────────────────────────
home_html = open(os.path.join(REF, "raw-html", "home.html"), encoding="utf-8").read()
org = next(json.loads(s) for s in re.findall(r'<script type="application/ld\+json">(.*?)</script>', home_html, re.S) if '"NewsMediaOrganization"' in s)
desc = re.search(r'<meta name="description" content="([^"]+)"', home_html).group(1)
adv = load(os.path.join(REF, "raw-html", "advertise.html"))
table = adv.find(lambda n: n.tag == "table")
heads = [th for th in table.find(lambda n: n.tag == "thead").find_all(lambda n: n.tag == "th")][1:]
rows_ = {norm(tr.find(lambda n: n.tag == "th").textc()): [td for td in tr.kids if td.tag == "td"] for tr in table.find(lambda n: n.tag == "tbody").find_all(lambda n: n.tag == "tr")}
packages = []
for i, th in enumerate(heads):
    name = norm(th.find(lambda n: n.tag == "span" and "headline" in n.cls()).textc())
    packages.append({"name": name, "price": norm(rows_["Price"][i].textc()), "audience": norm(rows_["Best for"][i].textc()),
                     "includes": [norm(li.textc()) for li in rows_["Includes"][i].find_all(lambda n: n.tag == "li")],
                     "highlight": "bg-night" in th.cls()})
dl = adv.find(lambda n: n.tag == "dl")
stats = []
for d in (k for k in dl.kids if k.tag == "div"):
    dds = [k for k in d.kids if k.tag == "dd"]
    stats.append({"label": norm(d.find(lambda n: n.tag == "dt").textc()), "value": norm(dds[0].textc()), "note": norm(dds[1].textc()) if len(dds) > 1 else None})
site = {
    "siteName": "RBAC News", "legalName": org["legalName"], "foundingDate": org["foundingDate"],
    "tagline": "Bringing you news, entertainment, and stories that matter every day.",
    "description": desc, "email": org["email"], "phone": org["telephone"], "address": org["address"]["addressLocality"],
    "socials": [{"platform": re.sub(r"^(?:https?://)?(?:www\.)?([a-z]+)\..*$", r"\1", u), "url": u} for u in org["sameAs"]],
    "packages": packages, "audienceStats": stats,
}

for name, data in (("articles", articles), ("authors", authors), ("tags", tags), ("programs", programs), ("live", live_status), ("site", site)):
    with open(os.path.join(OUT, name + ".json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
print("articles %d (bodies %d blocks), authors %d, tags %d, programs %d (episodes %d), packages %d, stats %d" % (
    len(articles), sum(len(a["body"]) for a in articles), len(authors), len(tags), len(programs),
    sum(len(p["episodes"]) for p in programs), len(packages), len(stats)))
print("offsets (min):", [a["publishedMinutesAgo"] for a in articles])
print("live updates:", [(u["minutesAgo"], u["pinned"]) for a in articles for u in a.get("liveUpdates", [])])
print("socials:", [s["platform"] for s in site["socials"]])
