# Diagram patterns: steps, time, comparison, cards

Generic patterns for rebuilding diagrams in HTML or SVG on a 1920x1080 frame, in the active
brand pack's colors and type scale. A brand pack may ship its own `patterns.md` with sizes
measured from its template deck. If it does, read that file first and use its numbers where they
differ from these.

## How to use this file

1. Pick a pattern by what the visual must do, from the table below. Not by how it looks.
2. Build it at 1920x1080 (`slidePx` in `tokens.json`). Margins are 67px, so content runs from
   x = 67 to x = 1853, a width of W = 1786. Title at y = 67, body line at y = 155.
3. Use only colors from the pack: `colors`, `tints`, `tiles`, `chart`. Diagram-only colors are in
   `patternColors`, as `--pattern-NAME` variables. Write `var(--name)`, never a hex.
4. Fonts: the title of a diagram frame is the body font, bold, about 64px (24pt). Step labels and
   card headers are the body font bold at 32px. Body text is the body font regular at 26 to 28px.
   Numbers in tiles are the headline font. Sizes follow `typeScalePt` at 2.67px per point.
5. Check text contrast on every fill with `check-pairs.ts`. On a pale or mid fill use ink. Use
   white only on `primary`, `deep` or a dark `accent`, and only bold at 24px or more.
6. Icons and illustrations: use only files the brand owner gave you. Never draw your own icon.

Units: 1pt is 2.667px on this frame. A rounded rectangle's corner radius is 24 to 29px.

## Pick by intent

| Intent       | Pattern                                    |
| ------------ | ------------------------------------------ |
| Show steps   | [Chevron steps](#chevron-steps)            |
|              | [Arrow rows](#arrow-rows)                  |
|              | [Funnel](#funnel)                          |
| Show time    | [Timeline](#timeline)                      |
|              | [Roadmap](#roadmap)                        |
| Compare      | [Table](#table)                            |
|              | [Priority matrix](#priority-matrix)        |
| Show numbers | [Stat tiles](#stat-tiles)                  |
| Group ideas  | [Card grid](#card-grid)                    |
|              | [Quote](#quote)                            |

---

## Show steps

### Chevron steps

Arrows in a row, each one notched into the next.

- **Use for** 3 to 5 steps in a fixed order, with a word or two each. **Not for** steps that need
  a sentence: use arrow rows. Not for dates: use a timeline.
- **Structure:** n shapes of height 306, top at y = 423. Point depth is half the height (153px), so
  the point angle is 90 degrees. Pitch p = (W - 153) / n, width w = p + 153. Left edges at
  x = 67 + k * p.
- **Colors:** a ramp of `chart.light.categorical` or `patternColors` step colors, one per arrow.
  Outline 2px in the ground color: that outline is the seam between arrows.
- **Type:** "Step 01" body font bold 32px, centered in the body of each arrow.
- **Build (SVG):** draw right to left, so each arrow's point sits on top of the next arrow's back.
  ```svg
  <polygon points="x,423 x+w-153,423 x+w,576 x+w-153,729 x,729" fill="var(--pattern-step-a)" stroke="var(--ground)" stroke-width="2"/>
  ```
- **Adapt:** for 5 steps keep labels to two words. More than 5: use arrow rows.
- **Video:** arrows wipe in left to right, 0.15s apart; each label fades in as its arrow lands.

### Arrow rows

A solid arrow tab on the left of each row, the text in a tinted band to its right.

- **Use for** 3 to 5 steps or parts that each need one or two lines. **Not for** a strict sequence
  with no text: use chevrons.
- **Structure:** rows 133px tall, gap 40px (20px with 5 rows). Tab: a home plate 454 x 133 at
  x = 67, with a point 66px deep. Band: a rectangle from x = 445 to 1853, drawn under the tab.
  Text in the band starts about 115px from the band's left edge, centered vertically.
- **Colors:** tab `primary` or `accent`, band `tints.base`, no outlines.
- **Type:** row header body font bold 32px in white on the tab; band text body font regular 27px,
  body color, line height 115%.
- **Build (HTML):** each row is a flex box: a `clip-path: polygon(0 0, calc(100% - 66px) 0, 100%
  50%, calc(100% - 66px) 100%, 0 100%)` tab of 454px, then the band with `margin-left: -77px`.
- **Adapt:** keep the header to 4 words and the band text to two lines. For 6 or more rows, use a
  table.
- **Video:** tabs slide in from the left one by one, then their band text fades in.

### Funnel

Stacked slices of an upside-down trapezoid, text rows on the right.

- **Use for** 3 or 4 stages where each one keeps fewer people (visits to signups). **Not for**
  stages that do not narrow: use chevrons.
- **Structure:** one trapezoid about 784 x 691 at x = 67, y = 213, wide side on top, each side
  inset about 200px at the bottom, cut into slices by gaps of 26px in the ground color. Text
  column from x = 900, with a hairline rule (`--line`, 2px) between rows.
- **Colors:** a gradient from `tints.base-deep` at the narrow bottom to `accent` at the wide top, or
  one `categorical` color per slice.
- **Type:** "Step 01" body font bold 32px centered in the slice; the text column 27px body color.
  Put the number (count or %) in the slice label, not only in the text column.
- **Contrast:** set slice labels in ink on pale slices and in white on dark ones. Check each.
- **Build (SVG):** `<polygon points="67,213 851,213 651,904 267,904">` with a `linearGradient`, then
  `<rect>` cuts in the ground color; or clip n polygons with 26px gaps.
- **Adapt:** for 4 stages use four slices of 160px. Keep the bottom at least 300 wide so the label
  fits.
- **Video:** slices drop in top to bottom; each text row fades in with its slice.

---

## Show time

### Timeline

Milestones on a horizontal line.

- **Use for** 3 to 6 dated milestones. **Not for** work that overlaps: use a roadmap.
- **Structure:** a line 6px thick across the content width at y = 540, in `line` or
  `tints.base-deep`. Milestones are circles of 40px on the line, evenly spaced, with a label
  above (the date, body font bold 32px) and a text block below (body 27px, at most 3 lines, 340px
  wide). Alternate labels above and below with more than 4 milestones.
- **Today marker:** one circle in `accent`, 56px, with a label "Today". All other circles are
  `primary`.
- **Colors:** completed milestones `primary`, upcoming ones an outlined circle in `primary` with
  the ground color inside.
- **Video:** the line draws left to right, each milestone pops in when the line reaches it.

### Roadmap

Rows by team or theme, columns by period, bars for the work.

- **Use for** work that spans periods and overlaps. **Not for** a single sequence: use a timeline.
- **Structure:** a left column 260px wide for row labels (body font bold 28px). Period headers
  across the top (body font bold 28px), columns of equal width over the rest of W. Each row is 120px
  tall with a hairline between rows. A bar is a rounded rectangle, 56px tall, radius 28px, spanning
  its columns, with a label inside (body 24px bold).
- **Colors:** one `categorical` color per row, or all bars `tints.base` with `primary` text and
  one `accent` bar for the thing to look at. Check text on every bar.
- **Adapt:** at most 5 rows and 4 to 6 columns. More: split into two frames.
- **Video:** bars wipe in left to right, row by row, 0.2s apart.

---

## Compare

### Table

- **Use for** 3 to 6 rows and 2 to 5 columns of short facts. **Not for** more than 7 rows: show the
  top ones and say how many there are.
- **Structure:** header row 80px, body rows 96px. Cells have 24px horizontal padding. The first
  column is left-aligned, numbers are right-aligned. Rows alternate between the ground and
  `--pattern-row-alt`. Borders are 2px in `--pattern-table-edge`.
- **Type:** header body font bold 28px in ink; cells body font regular 26px in body color.
- **Header fill:** `tints.base` with a bottom border in `--pattern-edge-base`.
- **Rules:** one fact per cell, units in every cell with a number, no color as the only signal.
  Mark a result with a word and a tint ("Pass" on a `base` tint, "Fail" on a `rose` tint).

### Priority matrix

Two axes, four quadrants.

- **Use for** placing 4 to 12 items by two measures (effort and value, risk and likelihood).
- **Structure:** a square plot area about 760 x 760 at the left, axes with a 4px line in
  `--pattern-edge-neutral`, axis titles body font bold 28px, one word each end. The right half
  holds a legend or the takeaway.
- **Quadrants:** four rectangles with 12px gaps. Fill the one to act on with `tints.base` and the
  other three with the ground. Quadrant names in body font bold 28px.
- **Items:** circles of 56px with a number inside (body font bold 28px); the legend names each
  number. Never write item names inside the plot.

---

## Show numbers

### Stat tiles

Two to four tiles in a row.

- **Structure:** each tile is a card with a 2px border, radius 26px, padding 24px. Width
  (W - gaps) / n, gap 24px. The number in the headline font, 88 to 140px; the label in the body
  font bold 28px below it.
- **Colors:** `tiles` in the pack: each has `fill`, `border` and `text`. The look decides which
  tile each position takes. A solid tile takes white text, bold and at least 19px.
- **Rules:** at most one solid tile. Put the unit with the number ("18%", "4 days").

---

## Group ideas

### Card grid

Three or four cards in a row, or two rows of three.

- **Use for** parallel ideas of equal weight. **Not for** a ranking: use a list or bars.
- **Structure (three tall cards):** each 570px wide, 640px tall, gap 38px, top at y = 300. Header
  (body font bold 36px) at the top, then 2 to 4 lines of body text (27px). For four cards, 420px
  wide, gap 36px.
- **Card:** the white color, a 2px border in `tints.neutral`, radius 26px, no shadow. Cards may sit
  on a wallpaper from the pack's `backgrounds/`, or on a panel in `tints.base`.
- **Rules:** same shape, same type size, same count of lines in every card.

### Quote

- **Use for** one statement from a person or a source. **Not for** more than 30 words.
- **Structure:** a card 1200px wide, centered, padding 64px. The quote in the headline font at 56
  to 72px, line height 1.15, left-aligned. The attribution below in the body font bold 28px
  (name only if the user gave it), the role or source in body color.
- **Colors:** card in `tints.base`, quote in ink, attribution in `primary`. An opening mark in
  `accent`, 160px, in the headline font.
- **Video:** the quote fades up in one piece, the attribution lands 0.9s later.
