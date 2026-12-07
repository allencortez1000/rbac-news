"""Convert a subtree of the captured server HTML into JSX, verbatim.

Usage:
  python -I html2jsx.py <file.html> <selector> [--nth N] [--depth D]

Selector forms: #id | tag | tag.class1.class2 | tag[attr=value] | .class
The first match is converted (or the Nth with --nth). Output goes to stdout.

What it does: class -> className, SVG and DOM attribute names to React casing, style strings
to objects, boolean attributes to {true}, next/image <img data-nimg="fill"> to <Image fill>,
internal <a href="/..."> to <Link>, comments and Suspense markers dropped, text as literals.
The output is a faithful starting point; data bindings are added by hand afterwards.
"""
import json
import re
import sys
from html.parser import HTMLParser

sys.stdout.reconfigure(encoding="utf-8")

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
RENAME = {
    "class": "className", "for": "htmlFor", "tabindex": "tabIndex", "srcset": "srcSet", "fetchpriority": "fetchPriority",
    "autocomplete": "autoComplete", "readonly": "readOnly", "maxlength": "maxLength", "minlength": "minLength",
    "colspan": "colSpan", "rowspan": "rowSpan", "crossorigin": "crossOrigin", "enctype": "encType", "novalidate": "noValidate",
    "playsinline": "playsInline", "autoplay": "autoPlay", "inputmode": "inputMode", "enterkeyhint": "enterKeyHint",
    "spellcheck": "spellCheck", "contenteditable": "contentEditable", "datetime": "dateTime", "accept-charset": "acceptCharset",
    "http-equiv": "httpEquiv", "referrerpolicy": "referrerPolicy", "allowfullscreen": "allowFullScreen",
    "frameborder": "frameBorder", "srcdoc": "srcDoc", "usemap": "useMap", "formaction": "formAction", "itemprop": "itemProp",
    "viewbox": "viewBox", "preserveaspectratio": "preserveAspectRatio", "stroke-width": "strokeWidth",
    "stroke-linecap": "strokeLinecap", "stroke-linejoin": "strokeLinejoin", "stroke-miterlimit": "strokeMiterlimit",
    "stroke-dasharray": "strokeDasharray", "stroke-dashoffset": "strokeDashoffset", "stroke-opacity": "strokeOpacity",
    "fill-rule": "fillRule", "clip-rule": "clipRule", "clip-path": "clipPath", "fill-opacity": "fillOpacity",
    "stop-color": "stopColor", "stop-opacity": "stopOpacity", "font-size": "fontSize", "font-family": "fontFamily",
    "font-weight": "fontWeight", "text-anchor": "textAnchor", "dominant-baseline": "dominantBaseline",
    "gradientunits": "gradientUnits", "gradienttransform": "gradientTransform", "patternunits": "patternUnits",
    "xlink:href": "xlinkHref", "xmlns:xlink": "xmlnsXlink", "vector-effect": "vectorEffect", "shape-rendering": "shapeRendering",
    "pathlength": "pathLength", "refx": "refX", "refy": "refY", "textlength": "textLength", "lengthadjust": "lengthAdjust",
    "color-interpolation-filters": "colorInterpolationFilters", "flood-color": "floodColor", "flood-opacity": "floodOpacity",
    "stddeviation": "stdDeviation", "numoctaves": "numOctaves", "basefrequency": "baseFrequency", "markerwidth": "markerWidth",
    "markerheight": "markerHeight", "markerunits": "markerUnits", "spreadmethod": "spreadMethod", "clippathunits": "clipPathUnits",
}
BOOL = {"required", "disabled", "hidden", "controls", "open", "checked", "selected", "muted", "autoplay", "playsinline", "loop",
        "defer", "async", "novalidate", "multiple", "readonly", "autofocus", "allowfullscreen", "reversed", "inert"}


class Node:
    __slots__ = ("tag", "attrs", "kids", "text")

    def __init__(self, tag, attrs=None, text=None):
        self.tag, self.attrs, self.kids, self.text = tag, attrs or [], [], text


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
        if data:
            self.stack[-1].kids.append(Node("#text", text=data))


def parse_selector(sel):
    m = re.fullmatch(r"(#[\w-]+)|([\w-]*)((?:\.[\w:\[\]/%.-]+)*)(?:\[([\w-]+)=([^\]]*)\])?", sel)
    if not m:
        raise SystemExit("bad selector " + sel)
    if m.group(1):
        return None, [], ("id", m.group(1)[1:])
    classes = [c for c in re.split(r"(?<!\\)\.", m.group(3) or "") if c]
    attr = (m.group(4), m.group(5).strip("\"'")) if m.group(4) else None
    return (m.group(2) or None), classes, attr


def matches(n, tag, classes, attr):
    if n.tag == "#text":
        return False
    if tag and n.tag != tag:
        return False
    a = dict(n.attrs)
    have = (a.get("class") or "").split()
    if any(c not in have for c in classes):
        return False
    if attr and a.get(attr[0]) != attr[1]:
        return False
    return True


def find_all(n, pred, out):
    for k in n.kids:
        if pred(k):
            out.append(k)
        find_all(k, pred, out)
    return out


def camel(prop):
    if prop.startswith("--"):
        return json.dumps(prop)
    p = re.sub(r"-([a-z])", lambda m: m.group(1).upper(), prop)
    if p.startswith("Webkit") or p.startswith("webkit"):
        p = "Webkit" + p[6:]
    return p


def style_obj(s):
    parts = []
    for decl in re.split(r";(?![^(]*\))", s):
        if ":" not in decl:
            continue
        k, v = decl.split(":", 1)
        k, v = k.strip(), v.strip()
        if not k:
            continue
        parts.append("%s: %s" % (camel(k), json.dumps(v)))
    return "{{ %s }}" % ", ".join(parts)


def text_literal(t):
    if not t.strip():
        return None
    collapsed = re.sub(r"\s+", " ", t)
    if collapsed != collapsed.strip() or re.search(r"[{}<>\"'`]", collapsed):
        return "{%s}" % json.dumps(collapsed, ensure_ascii=False)
    return collapsed


def attr_jsx(tag, attrs):
    out = []
    a = dict(attrs)
    for k, v in attrs:
        if tag == "img" and a.get("data-nimg"):
            continue
        if k in ("style",):
            out.append("style=%s" % style_obj(v or ""))
            continue
        name = RENAME.get(k, k)
        if k in BOOL and (v is None or v == "" or v == k):
            out.append("%s" % name if name not in ("hidden",) else "hidden")
            continue
        if v is None:
            out.append(name)
            continue
        out.append("%s=%s" % (name, json.dumps(v, ensure_ascii=False)))
    return out


def emit(n, depth, lines, uses):
    pad = "  " * depth
    if n.tag == "#text":
        lit = text_literal(n.text)
        if lit:
            lines.append(pad + lit)
        return
    if n.tag in ("script", "style", "noscript", "template"):
        lines.append(pad + "{/* <%s> omitted */}" % n.tag)
        return
    tag = n.tag
    a = dict(n.attrs)
    attrs = attr_jsx(tag, n.attrs)
    if tag == "img" and a.get("data-nimg"):
        uses.add("Image")
        src = re.sub(r"\?.*$", "", a.get("src") or "")
        parts = ["src=%s" % json.dumps(src), "alt=%s" % json.dumps(a.get("alt") or "")]
        if a.get("data-nimg") == "fill":
            parts.append("fill")
        else:
            parts += ["width={%s}" % a.get("width"), "height={%s}" % a.get("height")]
        if a.get("sizes"):
            parts.append("sizes=%s" % json.dumps(a["sizes"]))
        if a.get("fetchpriority") == "high":
            parts.append("priority")
        if a.get("class"):
            parts.append("className=%s" % json.dumps(a["class"]))
        q = re.search(r"[?&]q=(\d+)", a.get("srcset") or a.get("src") or "")
        if q and q.group(1) != "72":
            parts.append("quality={%s}" % q.group(1))
        lines.append("%s<Image %s />" % (pad, " ".join(parts)))
        return
    if tag == "a" and (a.get("href") or "").startswith("/") and not re.search(r"\.(mp3|xml|json|pdf|png|svg|ico)$|^/api/|^/studio", a.get("href") or ""):
        uses.add("Link")
        tag = "Link"
    kids = [k for k in n.kids if not (k.tag == "#text" and not k.text.strip() and "\n" in k.text)]
    open_ = "%s<%s%s" % (pad, tag, (" " + " ".join(attrs)) if attrs else "")
    if n.tag in VOID or not kids:
        lines.append(open_ + " />")
        return
    if len(kids) == 1 and kids[0].tag == "#text":
        lit = text_literal(kids[0].text)
        if lit and len(lit) < 90:
            lines.append("%s>%s</%s>" % (open_, lit, tag))
            return
    lines.append(open_ + ">")
    for k in kids:
        emit(k, depth + 1, lines, uses)
    lines.append("%s</%s>" % (pad, tag))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    nth = int(next((a.split("=")[1] for a in sys.argv if a.startswith("--nth=")), "1"))
    html = open(args[0], encoding="utf-8", errors="replace").read()
    html = re.sub(r"<!--.*?-->", "", html, flags=re.S)
    t = Tree()
    t.feed(html)
    tag, classes, attr = parse_selector(args[1])
    found = find_all(t.root, lambda n: matches(n, tag, classes, attr), [])
    if len(found) < nth:
        raise SystemExit("no match for %s (found %d)" % (args[1], len(found)))
    lines, uses = [], set()
    emit(found[nth - 1], 0, lines, uses)
    if uses:
        print("// uses: " + ", ".join(sorted(uses)))
    print("\n".join(lines))


if __name__ == "__main__":
    main()
