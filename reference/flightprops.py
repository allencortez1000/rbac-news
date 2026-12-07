"""Print the props each named client component receives in a page's flight data.
Usage: python -I flightprops.py <flight.txt> [ComponentName ...] [--max N]"""
import json, re, sys
sys.stdout.reconfigure(encoding="utf-8")
args = [a for a in sys.argv[1:] if not a.startswith("--")]
mx = int(next((a.split("=")[1] for a in sys.argv if a.startswith("--max=")), "1500"))
data = open(args[0], encoding="utf-8").read()
want = set(args[1:])
rows = {}
for m in re.finditer(r"^([0-9a-f]+):(.*)$", data, re.M):
    rows[m.group(1)] = m.group(2)
mods = {}
for k, v in rows.items():
    m = re.match(r'I\[(\d+),\[.*?\],"([^"]*)"', v)
    if m: mods[k] = m.group(2)
def match_obj(s, i):
    depth, j, ins, esc = 0, i, False, False
    while j < len(s):
        c = s[j]
        if ins:
            if esc: esc = False
            elif c == "\\": esc = True
            elif c == '"': ins = False
        else:
            if c == '"': ins = True
            elif c in "{[": depth += 1
            elif c in "}]":
                depth -= 1
                if depth == 0: return s[i:j+1]
        j += 1
    return s[i:]
def resolve(o, depth=0):
    if depth > 6: return o
    if isinstance(o, str) and re.fullmatch(r"\$[0-9a-f]+", o) and o[1:] in rows:
        try: return resolve(json.loads(rows[o[1:]]), depth + 1)
        except Exception: return o
    if isinstance(o, list): return [resolve(x, depth + 1) for x in o]
    if isinstance(o, dict): return {k: resolve(v, depth + 1) for k, v in o.items()}
    return o
for k, name in mods.items():
    if want and name not in want: continue
    for m in re.finditer(r'\["\$","\$L%s",(null|"[^"]*"),\{' % k, data):
        obj = match_obj(data, m.end() - 1)
        try: props = resolve(json.loads(obj))
        except Exception as e: props = obj[:400]
        if isinstance(props, dict) and "children" in props: props["children"] = "<children>"
        print("== %s (key %s)" % (name, m.group(1)))
        print(json.dumps(props, ensure_ascii=False)[:mx]); print()
