"""Write reference/tokens.json from the custom properties in the compiled CSS of the deploy.

Usage: python -I reference/tokens.py <deploy folder>

Only the site's own tokens are kept, grouped by kind; Tailwind's stock palette and scale are left
out unless the stylesheet actually declares them (Tailwind 4 emits only the variables in use).
"""
import glob
import io
import json
import os
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")
deploy = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))

css_files = glob.glob(os.path.join(deploy, "_next", "static", "css", "*.css"))
css = "".join(io.open(f, encoding="utf-8").read() for f in css_files)


def block_after(text, start):
    """The text between the brace at `start` and its matching closing brace."""
    depth, i = 0, start
    while i < len(text):
        if text[i] == "{":
            depth += 1
        elif text[i] == "}":
            depth -= 1
            if depth == 0:
                return text[start + 1:i]
        i += 1
    return text[start + 1:]


theme = ""
for m in re.finditer(r"@layer theme\s*\{", css):
    theme += block_after(css, m.end() - 1)

declared = {}
for name, value in re.findall(r"(--[\w-]+)\s*:\s*([^;{}]+)", theme):
    declared.setdefault(name, value.strip())

GROUPS = [
    ("color", r"^--color-"),
    ("font", r"^--font-(?!weight)"),
    ("fontWeight", r"^--font-weight-"),
    ("text", r"^--text-"),
    ("leading", r"^--leading-"),
    ("tracking", r"^--tracking-"),
    ("spacing", r"^--spacing"),
    ("container", r"^--container-"),
    ("breakpoint", r"^--breakpoint-"),
    ("radius", r"^--radius"),
    ("shadow", r"^--(?:shadow|drop-shadow|inset-shadow)"),
    ("ease", r"^--ease-"),
    ("animate", r"^--animate-"),
    ("aspect", r"^--aspect-"),
    ("blur", r"^--blur"),
]
tokens = {}
for name, value in declared.items():
    for group, pattern in GROUPS:
        if re.match(pattern, name):
            tokens.setdefault(group, {})[name] = value
            break
    else:
        tokens.setdefault("other", {})[name] = value

# breakpoints actually used in media queries
widths = sorted({m for m in re.findall(r"@media[^{]*?\(\s*(?:min-)?width\s*>?=?\s*:?\s*([\d.]+(?:px|rem))", css)},
                key=lambda v: float(re.match(r"[\d.]+", v).group()) * (16 if v.endswith("rem") else 1))

out = {
    "source": "compiled CSS of the deploy (%s), @layer theme" % ", ".join(os.path.basename(f) for f in css_files),
    "count": len(declared),
    "tokens": tokens,
    "mediaQueryWidths": widths,
}
io.open(os.path.join(here, "tokens.json"), "w", encoding="utf-8", newline="\n").write(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
print(len(declared), "tokens;", {k: len(v) for k, v in tokens.items()}, "| widths:", widths)
