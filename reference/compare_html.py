"""Compare the server HTML of the rebuild with the captured server HTML of the original, page by page.

Usage: python -I compare_html.py [--base=http://localhost:3100] [--show=N] [path ...]

For every page in index.json (or the paths given) this fetches the rebuild's HTML and compares the
<main> element and the <head> metadata with reference/raw-html/<page>.html, after removing what is
expected to differ: React's comment markers, generated ids, the text and attributes of <time>
elements, and ISO dates inside JSON-LD. Prints one line per page and, for pages that differ, the
first differences with some context.
"""
import io
import json
import os
import re
import sys
import urllib.request

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
args = [a for a in sys.argv[1:] if not a.startswith("--")]
opt = lambda name, default: next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--%s=" % name)), default)
BASE = opt("base", "http://localhost:3100")
SHOW = int(opt("show", "2"))
LIVE = "https://rbac-news.netlify.app"
ISO = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})")


def slug(path):
    return "home" if path == "/" else re.sub(r"[/?=&]+", "__", path.lstrip("/"))


def fetch(path):
    req = urllib.request.Request(BASE + path, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")


def clean(html):
    html = re.sub(r"<!--.*?-->", "", html, flags=re.S)
    html = re.sub(r"<script(?![^>]*application/ld\+json)[^>]*>.*?</script>", "", html, flags=re.S)
    html = re.sub(r"<template[^>]*></template>", "", html)
    html = re.sub(r"<time\b[^>]*>.*?</time>", "<time/>", html, flags=re.S)
    html = ISO.sub("ISO", html)
    html = re.sub(r"_[Rr]_[0-9a-zA-Z]+_", "_R_", html)
    html = re.sub(r"«[Rr][0-9a-zA-Z]+»", "_R_", html)
    html = html.replace(LIVE, "ORIGIN").replace(BASE, "ORIGIN").replace("http://localhost:3100", "ORIGIN")
    return html


def main_of(html):
    m = re.search(r"<main\b.*?</main>", html, re.S)
    return m.group(0) if m else ""


def head_of(html):
    """Title, meta and link tags that describe the page, wherever the server put them."""
    tags = re.findall(r"<title>.*?</title>|<meta\b[^>]*>|<link rel=\"(?:canonical|alternate|manifest|icon|apple-touch-icon)\"[^>]*>", html, re.S)
    keep = []
    for t in tags:
        if re.search(r'charset|name="viewport"|name="next-size-adjust"|name="next-head-count"|http-equiv', t, re.I):
            continue
        keep.append(re.sub(r"\s*/?>$", ">", t))
    return sorted(set(keep))


def tokens(html):
    return [t for t in re.split(r"(<[^>]+>)", html) if t.strip()]


def first_diffs(a, b, n):
    out, i, j = [], 0, 0
    import difflib
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            continue
        out.append("    original: %s\n    rebuild:  %s" % (" ".join(a[i1:i2])[:300] or "(nothing)", " ".join(b[j1:j2])[:300] or "(nothing)"))
        if len(out) >= n:
            break
    return out, sum(1 for op in sm.get_opcodes() if op[0] != "equal")


index = json.load(io.open(os.path.join(HERE, "index.json"), encoding="utf-8"))
paths = args or [p["path"] for p in index["pages"]]
ok = 0
for path in paths:
    ref_file = os.path.join(HERE, "raw-html", slug(path) + ".html")
    if not os.path.exists(ref_file):
        print("%-70s no reference file" % path)
        continue
    ref = clean(io.open(ref_file, encoding="utf-8").read())
    status, html = fetch(path)
    new = clean(html)
    ta, tb = tokens(main_of(ref)), tokens(main_of(new))
    ha, hb = head_of(ref), head_of(new)
    main_same = ta == tb
    head_missing = [t for t in ha if t not in hb]
    head_extra = [t for t in hb if t not in ha]
    if main_same and not head_missing and not head_extra:
        ok += 1
        print("%-70s ok   (%d)" % (path[:70], status))
        continue
    diffs, count = ([], 0) if main_same else first_diffs(ta, tb, SHOW)
    print("%-70s DIFF (%d) main: %s, head: -%d +%d" % (path[:70], status, "same" if main_same else "%d places" % count, len(head_missing), len(head_extra)))
    for d in diffs:
        print(d)
    for t in head_missing[:SHOW]:
        print("    head only in original: " + t[:260])
    for t in head_extra[:SHOW]:
        print("    head only in rebuild:  " + t[:260])
print("\n%d of %d pages identical" % (ok, len(paths)))
