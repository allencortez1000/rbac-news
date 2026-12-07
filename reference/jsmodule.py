"""Print the source of one webpack module from the compiled deploy, by module id or export name.

Usage:
  python -I jsmodule.py <module id | ExportName> [--chunk substring]

Examples:
  python -I jsmodule.py SiteHeader
  python -I jsmodule.py 38320
The module text is printed as minified JS (one long line), wrapped at 200 characters.
"""
import glob
import os
import re
import sys
import textwrap

sys.stdout.reconfigure(encoding="utf-8")
HERE = os.path.dirname(os.path.abspath(__file__))
CHUNKS = glob.glob(os.path.join(HERE, "..", "deploy-*", "_next", "static", "chunks", "**", "*.js"), recursive=True)
want = sys.argv[1]
only = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--chunk=")), None)


def module_at(text, start):
    depth, j, ins, q, esc = 0, start, False, "", False
    i = text.find("{", start)
    j = i
    while j < len(text):
        c = text[j]
        if ins:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == q:
                ins = False
        else:
            if c in "\"'`":
                ins, q = True, c
            elif c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
                if depth == 0:
                    return text[start:j + 1]
        j += 1
    return text[start:]


found = 0
for f in sorted(CHUNKS, key=len):
    if only and only not in f.replace("\\", "/"):
        continue
    t = open(f, encoding="utf-8", errors="replace").read()
    if want.isdigit():
        starts = [m.start() for m in re.finditer(r"(?<![\w$])%s:\(" % want, t)]
    else:
        starts = []
        for m in re.finditer(r"(?<![\w$])(\d+):\(\w(?:,\w)*\)=>\{", t):
            head = t[m.end():m.end() + 600]
            if re.search(r"[{,]%s:\(\)=>" % re.escape(want), head):
                starts.append(m.start())
    for s in starts[:1]:
        src = module_at(t, s)
        print("// %s  (%d chars)" % (os.path.relpath(f, HERE).replace("\\", "/"), len(src)))
        print("\n".join(textwrap.wrap(src, 200, break_long_words=True, break_on_hyphens=False)))
        found += 1
        break
    if found:
        break
if not found:
    raise SystemExit("not found: " + want)
