# Charts and dashboards

For charts in HTML pages, dashboards, reports, mockups, and chart frames inside a video. Not for
product chart components inside an app: those use the app's own design system and chart library.

## Palette

The palette comes from the brand pack: `tokens.json` > `chart`. Every categorical color passes 3:1
against its background (WCAG 1.4.11, graphics), and `bun SKILL_DIR/scripts/check-palette.ts`
checks it. The light ends of the sequential ramps and the diverging neutral are fills for areas
(heatmap cells, the zero band), not lines, dots or text.

Charts follow the user's saved look (`setup.md`): set `look` in `DATA`. Each look names a chart
palette (`light` or `dark`) and its stat tiles. A chart and its export always look the same.

| Role                              | Where it comes from                                    |
| --------------------------------- | ------------------------------------------------------ |
| `context`: the base or comparison | `chart.light.categorical[0]`                           |
| `point`: what the chart is about  | `categorical[1]`: the one highlight, used once         |
| `third`                           | `categorical[2]`                                       |
| `fourth`, or "Other"              | `categorical[3]`                                       |
| `fifth` to `eighth`               | `categorical[4]` to `[7]`, when the pack has them      |
| Grid, borders                     | `chart.light.grid`                                     |
| Text and labels                   | `chart.light.text` and `mutedText`                     |
| Sequential (low to high)          | `chart.light.sequential`                               |
| Diverging                         | `chart.light.diverging`: negative, neutral, positive   |

The `dark` palette (the Deep look) has the same keys, on the dark ground. Read its `note` in
`tokens.json` for what is allowed there.

If another chart skill (for example `dataviz`) loads too, its colors are a placeholder palette. Use
the pack's instead.

Rules:

- **Four series at most**, in the default pack's design. With more, group the small ones into
  "Other", or use small multiples. The template accepts up to eight roles; use them only when a
  chart cannot work with fewer, and label those series directly, because colors five to eight are
  harder to tell apart.
- **Colors follow meaning, not order.** Give each series a `role`. `point` is the one the chart is
  about: "Signed up" next to "Visited", "With change" next to "Without". Use it once. A
  single-series chart is all `point`. Everything else is `context` first.
- **Same thing, same color** across every chart on the page.
- **Never use color alone.** Label lines at their end, and put values on bars.
- Run `bun SKILL_DIR/scripts/check-palette.ts BG COLOR ...` (hex values) before adding any color
  the pack does not list.

## The house style

Charts made for the team look like one family. Keep these parts:

- **Label:** "Brand · Team" above the title, in the body font semibold, body color, sentence case.
  Never the accent, never caps.
- **Title:** a statement in the body font bold that says the finding ("Half of web traffic. Still
  zero errors."), not the metric name. Data frames title in the body font; the headline font is
  for the stat numbers (`brand.md`).
- **Sub line:** what it covers and the window, one sentence.
- **Stat tiles:** the two to four key numbers, big numerals in the headline font with a
  short label.
- **The chart:** thick bars with rounded top corners, the value printed on every bar, a second
  label line under each category when it helps (`5%`, `25%`). Light gridlines, no axis lines.
- **Optional quip:** one line in the primary color, body font medium, a human aside.
- **Notes:** "Source:" always, "Read with care:" for small samples or partial days.

## Start from the template

First make the folder: `bun SKILL_DIR/scripts/visuals.ts new visual "TITLE" --source "SOURCE"`,
with `--mockup` for made-up numbers (see `output.md`). Then write the page into it:
`bun SKILL_DIR/scripts/visuals.ts page VISUAL_DIR/visual.html`. That copies
`templates/visual.html` and fills in the pack's fonts, colors, looks and tiles. Run
`update ID --status done --file visual.html --file NAME.png`, then `finish ID` (it copies, opens
or shows the folder, as the user chose).

`templates/visual.html` draws the house style from one `DATA` block, as SVG with no library. Edit
only `DATA` (never the markup, CSS or script below it).

- `layout: "page"`: a page in a white card on the ground color, a "Show the numbers" table. For an
  internal page, a PR, or opening in a browser.
- The image layout: a fixed 1600x900 frame, title and tiles left, chart right. For Slack and
  decks. It comes from the same `visual.html`: add `#image` to the URL to see it, and export it at
  2x (3200x1800) with `bun SKILL_DIR/scripts/snapshot.ts visual.html chart.png --image`. Keep one
  `visual.html` per visual; never copy it to make the image, or the two drift apart.
- For a film scene: `bun SKILL_DIR/scripts/snapshot.ts visual.html chart-video.png --video` draws
  the chart alone at 1920x1080 with every label at 30px or more (the `#video` URL flag).
- `chart.type`: `columns` (periods or groups, one or two series), `bars` (ranked categories, one
  series, 14 rows at most, `share: true` adds each share of the total), `line` (many periods).
- `stats[].tint` names a tile from the pack (`tiles` in `tokens.json`). Without it, the look picks.

Every page has **Copy image** and **Save PNG** buttons. They make a 2x PNG in the browser (no
upload, no network) for pasting into Slack or a deck. They work in Chrome. If a browser refuses,
the button says so: use Chrome or `snapshot.ts`. Safari asks "Do you want to allow downloads" the
first time Save PNG is used; for a file opened from disk the site name shows as empty quotes.
Allow is safe: the PNG is made on the machine. The buttons never appear in an exported image.

Make a thumbnail for the gallery with `bun SKILL_DIR/scripts/snapshot.ts visual.html thumb.png`.
Look at the PNG before you hand it over. Use a chart library only when these three forms do not
fit, and then take its colors and fonts from `tokens.json`.

## Pick the form

| You want to show         | Use                                                                          |
| ------------------------ | ---------------------------------------------------------------------------- |
| Compare a few categories | Horizontal bars, sorted, labels on the left                                  |
| Change over time         | Line; bars only for under about 8 periods                                    |
| Part of a whole          | Stacked bar, or one number with its share. Not a pie with more than 3 slices |
| One key number          | A big number with its comparison ("412, up 18% on last month")               |
| Before and after         | Two bars side by side, or a slope line                                       |
| Yes or no counts         | A sentence or a table. A chart of booleans is hard to read                   |

## Make it readable

Most fixes to past charts were about readability. Check each one:

- The title states the takeaway, not the metric name: "Most customers raised their order", not
  "Order changes".
- A subtitle says what to do with it, in one sentence.
- Plain words on axes and labels. No event names, column names or internal codes.
- Round numbers to the precision the reader needs. Units on every value.
- Start bar axes at zero. The template draws 0 and up only, and `check-data` rejects a
  negative value: show a drop as its size with a word ("down 12%").
- Light gridlines, or none. No 3D, no shadows, no gradients in the data.
- Name the source and the date range under the chart. This is the one place a chart shows dates.

## Data honesty

- Every number traces to a named source (dashboard, query, tool output). Put it in the source
  line.
- Made-up or sample numbers get the "Mockup: numbers are made up" badge from the template. Never
  remove the badge until every number is real.
- Real customer or employee data: aggregate it. No PII in a chart (rule 4 in SKILL.md): data from
  demo, staging or local dev test accounts is the only exception, plus names the user asks for.

## Share

Keep a chart with real data in the places the data owner approves. Never public hosting or "anyone
with the link", unless the data is public. A password on a page is not protection.
