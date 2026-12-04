# Using a brand pack

How to apply any brand pack to a page, a card or a film. The pack holds the values
(`tokens.json`, `logos/`, `backgrounds/`, `fonts/`); this file holds the rules for using them.
If the pack has its own `brand.md`, it holds that brand's rules and wins over this file where they
differ: read it first. The bundled pack's `brand.md` is a short neutral example.

Where the pack came from a template deck, the deck wins over both. Brand questions go to the
owner the pack's `brand.md` names.

## Fonts

- **Headline font** (`fonts.stack.headline`, CSS `--font-head`): title, section, statement and end
  frames, and the numbers in stat tiles.
- **Body font** (`fonts.stack.body`, CSS `--font-body`): the bold title of a data, diagram or
  people frame (charts, stat tiles, timelines, steps, tables), subheads, body, labels. A data
  frame titles in the body font so a long finding stays readable. `templates/visual.html`
  follows this.
- Set italic only if the pack's fonts have an italic face. Without one the browser fakes a slant.
- A pack that bundles fonts lists them in `fonts.faces`. They load from the pack: never from a
  font CDN. HyperFrames renders offline, and a shared HTML file should not depend on the network.
- HyperFrames: `stage-assets.ts` copies the fonts into the project and writes `assets/fonts.css`.
  Scenes you write yourself paste the output of `bun SKILL_DIR/scripts/font-face.ts`.
- Single HTML file: `visuals.ts page` embeds the fonts as base64. For your own page, run
  `bun SKILL_DIR/scripts/font-face.ts --embed` and paste the output in `<style>`.
- A pack with no `faces` uses installed fonts. HyperFrames renders only fonts it can load, so a
  film in a pack without font files uses the generic family of the stack.

## Colors

`tokens.json` has every value. Eight color names are required in every pack, so every template
works with every pack:

| Name      | Use                                                                    |
| --------- | ---------------------------------------------------------------------- |
| `ground`  | The light ground of most frames                                         |
| `ink`     | Headlines                                                               |
| `body`    | Body text and small labels                                              |
| `link`    | Links                                                                   |
| `line`    | Borders, hairlines, grid lines                                          |
| `accent`  | The one highlight in a frame                                            |
| `primary` | A dark fill: a card ground, the end of a gradient                       |
| `deep`    | The dark ground                                                         |

Check a color before you add one: on the ground, mid and pale colors are often under 3:1 and
cannot be thin lines or small text. Use them as large fills with the value printed on them.

## Color in a frame

- **Content frames** (a page, a chart, a film scene) sit on the ground color with white cards, plus
  at most one accent. Charts stay on the ground so every export looks the same. The Deep look
  puts every frame on the dark ground instead, with its own light text.
- **Text on a background must be a pair the pack allows.** With a `deck-pairs.json`, that is a
  pair the template deck uses; `bun SKILL_DIR/scripts/check-pairs.ts` checks the chart template
  against it in every look and layout. Without one, the check is contrast only. For a new page or
  scene, pick text colors from the pack, not by eye.
- **Fills on the ground are pale tints, not saturated blocks:** `tints` in `tokens.json`.
- **Saturated colors fill the whole frame, for a moment:** a title, section, statement or end
  card. Never a dark block inside a light frame, and never two saturated colors in one frame.
- Code samples and terminal text sit in a white card or on a tint, in ink.

This skill's rule: use the accent for one highlight per frame, chart or content card. In a chart
that highlight is the `point` series, so labels, badges and headings stay ink or grey. A frame
where everything is the accent has no highlight. A full accent title card is fine.

Small labels:

- **Lead-in line** above a title: body font, semibold, body color (light on a dark ground),
  sentence case. This is the chart's "Brand · Team" label.
- **Caps eyebrow:** use caps labels only on product and people layouts, never above a chart title.
- **Footer** (decks and long pages only, not films): a small wordmark at the bottom left.

## Type scale

`typeScalePt` in `tokens.json` is the brand's scale in points on a slide (`slidePx` is the frame in
px). On a 1920x1080 frame, 1pt is about 2.67px, so a 60pt heading is about 160px. Cards use a
smaller headline (116 to 124px) so a full title fits on two lines. In video, keep body text at 30px
or more so it reads on a laptop at 1x.

## Card layouts

A title card has a ground, a wordmark top left, the headline bottom left and a lead-in line top
right. `templates/title-card.html` and `templates/end-card.html` carry six grounds as classes:

| Class      | Ground                              | Wordmark          |
| ---------- | ----------------------------------- | ----------------- |
| `paper`    | `ground`                            | `wordmark-dark`   |
| `primary`  | `primary`                           | `wordmark-light`  |
| `deep`     | `deep`                              | `wordmark-light`  |
| `accent`   | `accent`                            | `wordmark-light`  |
| `gradient` | `deep` to `primary` at 135 degrees  | `wordmark-light`  |
| a file name | `backgrounds/FILE`, zooming slowly | `wordmark-light`  |

`stage-assets.ts` writes the three CSS files the cards import, so a new file in `backgrounds/`
becomes a new class with no edit to the card. Each look names its title and end card ground
(`titleCard`, `endCard`). Text slots: the title in the headline font, then a team or date line in
the body font.

Other layouts that work as video moments: a chapter card (section title and a subhead), a big
statement (one line), a two-beat line ("You dream it." / "We'll run it."), a product shot
(headline, body, UI frame) and an end card ("Thank you.", "Questions? Contact:").

## Cards, frames and the grid (1920x1080)

- **Grid:** 67px margins on every side and 6 columns. Headline and body in the left half, the
  visual in the right half (x = 960).
- **Card:** the white color, a 2px border in a neutral tint, radius 26 to 29px, no shadow. Gaps:
  about 15px between three cards, 26px between two.
- **Stat tile:** a tinted card with a matching border and dark text (`tiles` in `tokens.json`).
  The number in the headline font, the label in the body font below it. A solid tile takes white
  text only if the contrast allows it for large bold text; its label is bold and at least 19px.
- **Product UI frame:** never a bare screenshot. The UI sits in a white card on a panel (a tint,
  clipped to a rounded rectangle with radius about 33px, or a trapezoid that bleeds off the edge
  with CSS `clip-path`). The depth comes from the panel, not a drop shadow. Only the panel may
  bleed. The white card sits wholly inside the panel with at least 48px of panel around it, and
  wholly inside the frame, at least 67px from every edge. Inside the card, the UI keeps at least
  32px of padding.

## Video intros, outros and lower thirds

The templates here are plain. If the brand owner has published official ones, use theirs instead
of `templates/title-card.html` and `templates/end-card.html`, and say so in `REVIEW.md`.

## Assets in a pack

| Path                | What                                                                         |
| ------------------- | ---------------------------------------------------------------------------- |
| `fonts/`            | woff2 files with licences, if the pack bundles any                           |
| `backgrounds/`      | Full-frame images (1920x1080) for title, section and end frames only         |
| `logos/`            | `wordmark-dark`, `wordmark-light`, optional marks. SVG where possible         |

`bun SKILL_DIR/scripts/elements.ts` builds `elements.html` in the output folder: the fonts,
colors, chart palette, logos and backgrounds of the active pack, on one page.

Icons and illustrations are not part of a pack. If the brand has an official set, ask for the
files and save them in the visual's own folder. Never redraw an icon, and never recolor a
brand's own artwork.

## Refresh from a new deck version

1. In the deck: File > Download > Microsoft PowerPoint (.pptx).
2. `bun SKILL_DIR/scripts/import-pptx.ts DECK.pptx`
3. Read the `CHECK` lines. Then `bun SKILL_DIR/scripts/check-palette.ts` and
   `bun test SKILL_DIR/scripts`.

With a `tokens.json` already in the pack, the import replaces `theme` and keeps the rest, and
tells you what moved. See [brand-pack.md](brand-pack.md).

## Deck rules

- Never edit a brand's template deck. Make a copy.
- Keep brand assets in the places the brand owner approves: no personal repos, no public hosting.
