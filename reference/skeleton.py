"""Turn the captured HTML into compact structural skeletons, one per template.

Usage: python -I skeleton.py <reference dir>
Writes <reference>/skeletons/<name>.txt. Repeated sibling structures are collapsed to the first
instance plus a count, SVG paths and long attributes are dropped, text is shortened.
The shared header and footer are written once (to _header.txt and _footer.txt).
"""
import json
import os
import re
import sys
from html.parser import HTMLParser

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
KEEP = ("class", "href", "id", "role", "type", "name", "alt", "datetime", "width", "height", "loading", "fetchpriority", "target", "rel", "method",
        "action", "placeholder", "required", "for", "value", "viewBox", "tabindex", "open", "disabled", "autocomplete", "inputmode", "rows", "lang", "dir")


class Node:
    __slots__ = ("tag", "attrs", "kids", "text")

    def __init__(self, tag, attrs=None, text=None):
        self.tag, self.attrs, self.kids, self.text = tag, attrs or {}, [], text


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root")
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        n = Node(tag, dict(attrs))
        self.stack[-1].kids.append(n)
        if tag not in VOID:
            self.stack.append(n)

    def handle_startendtag(self, tag, attrs):
        self.stack[-1].kids.append(Node(tag, dict(attrs)))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        t = " ".join(data.split())
        if t:
            self.stack[-1].kids.append(Node("#text", text=t))


def find(n, tag):
    for k in n.kids:
        if k.tag == tag:
            return k
        r = find(k, tag)
        if r:
            return r
    return None


def sig(n, depth=0):
    if n.tag == "#text":
        return "T"
    if depth > 6:
        return n.tag
    return n.tag + "." + (n.attrs.get("class") or "")[:60] + "(" + ",".join(sig(k, depth + 1) for k in n.kids if k.tag != "#text") + ")"


def attrs(n):
    out = []
    for k, v in n.attrs.items():
        if k in KEEP or k.startswith("aria-") or (k.startswith("data-") and len(k) < 28):
            v = "" if v is None else str(v)
            if k == "href" and len(v) > 70:
                v = v[:67] + "..."
            if k in ("alt", "placeholder", "aria-label") and len(v) > 60:
                v = v[:57] + "..."
            out.append('%s="%s"' % (k, v) if v != "" else k)
        elif k == "src":
            out.append('src="%s"' % (v or "")[:60])
        elif k == "style" and v:
            out.append('style="%s"' % v[:110])
    return (" " + " ".join(out)) if out else ""


def dump(n, depth, out):
    pad = " " * depth
    if n.tag == "#text":
        out.append(pad + '"' + (n.text[:64] + ("…" if len(n.text) > 64 else "")) + '"')
        return
    if n.tag in ("script", "style", "noscript", "template"):
        return
    if n.tag == "svg":
        out.append("%s<svg%s> …%d shapes" % (pad, attrs(n), sum(1 for _ in walk(n)) - 1))
        return
    kids = [k for k in n.kids if k.tag not in ("script", "style")]
    if len(kids) == 1 and kids[0].tag == "#text" and len(kids[0].text) <= 70:
        out.append('%s<%s%s> "%s"' % (pad, n.tag, attrs(n), kids[0].text))
        return
    out.append("%s<%s%s>" % (pad, n.tag, attrs(n)))
    i = 0
    while i < len(kids):
        k = kids[i]
        j = i + 1
        if k.tag != "#text":
            s = sig(k)
            while j < len(kids) and kids[j].tag != "#text" and sig(kids[j]) == s:
                j += 1
        dump(k, depth + 1, out)
        if j - i > 1:
            out.append("%s … ×%d more like the one above" % (pad + " ", j - i - 1))
        i = j


def walk(n):
    yield n
    for k in n.kids:
        yield from walk(k)


def main():
    ref = sys.argv[1]
    idx = json.load(open(os.path.join(ref, "index.json"), encoding="utf-8"))
    os.makedirs(os.path.join(ref, "skeletons"), exist_ok=True)
    slug = lambda p: "home" if p == "/" else re.sub(r"[/?=&]+", "__", p.lstrip("/"))
    shared_done = False
    for name, path in idx["templates"].items():
        t = Tree()
        t.feed(open(os.path.join(ref, "html", slug(path) + ".html"), encoding="utf-8").read())
        body = find(t.root, "body")
        if not shared_done:
            for part in ("header", "footer"):
                node = find(body, part)
                if node:
                    out = []
                    dump(node, 0, out)
                    open(os.path.join(ref, "skeletons", "_%s.txt" % part), "w", encoding="utf-8").write("\n".join(out))
            shared_done = True
        for part in ("header", "footer"):
            node = find(body, part)
            if node:
                node.kids, node.attrs = [Node("#text", text="(shared %s, see _%s.txt)" % (part, part))], {}
        out = ["# %s  %s" % (name, path)]
        dump(body, 0, out)
        open(os.path.join(ref, "skeletons", name + ".txt"), "w", encoding="utf-8").write("\n".join(out))
        print("%-22s %6d bytes  %4d lines" % (name, len("\n".join(out)), len(out)))


if __name__ == "__main__":
    main()
