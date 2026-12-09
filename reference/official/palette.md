# The official palette and type, as measured on rbacnews.com

Read on December 7, 2026 from the computed styles of the official site's home, News and About
pages (`capture-official.mjs` → `pages/home.json`, `styles`). Every value here is **verified**:
it is what the browser reported, weighted by the area or the amount of text it covers.

## Colours

| Role on the official site | Value | Used on the enhanced site as |
|---|---|---|
| Page ground | `#ffffff` | `--color-paper`, the ground |
| Footer and the services band | `#1a2236` | `--color-night`: the date line, the Watch live band, the footer, rules, chips |
| "Send" button in the footer | `#2c3a59` | `--color-night-raised` |
| Body text | `#1d1e20` | `--color-ink` |
| Secondary text | `#56585e` | `--color-ink-soft` |
| Field and card borders | `#b8c0cc` | `--color-rule-strong` |
| Brand red: logo, "Watch Live!" outline, "Message Us" | `#d40808` | `--color-rbac-red` |
| "Watch Live!" fill on hover | `#de1c1c` | `--color-rbac-red-bright`, the live dot |

Not on the official site, mixed from the colours above: the well `#f3f5f8`, the hairline
`#dde1e8`, the hover red `#a90606`, and the text and rule tints used on navy
(`#b4bccb`, `#3a4258`, `#909aad`, red on navy `#ff6b62`).

`#673de6` also appears in the official stylesheet. It is the website builder's own default
purple, not an RBAC colour, and is not used.

## Type

The official site sets headings in Outfit (600 to 900) and text in Inter, with some blocks
falling back to Arial Narrow. The enhanced site keeps the faces of the copied site, Inter Tight
and Space Mono, and adds Source Serif 4 for reading text. All three are open-source (SIL OFL).

## Shapes

Buttons on the official site are pills (28 to 50px radius); the "Watch Live!" control is a pill
with a red outline. Both carried over. Story pictures are square-cornered on both sites.

## Contrast, measured for the enhanced site

| Pair | Ratio |
|---|---|
| Ink `#1d1e20` on white | 16.7 : 1 |
| Soft ink `#56585e` on white | 7.1 : 1 |
| Brand red `#d40808` on white (kickers) | 5.5 : 1 |
| White on navy `#1a2236` | 15.8 : 1 |
| Soft text `#b4bccb` on navy | 8.3 : 1 |
| Red on navy `#ff6b62` | 5.7 : 1 |
