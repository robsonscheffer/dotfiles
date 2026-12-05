---
name: rs-brand-visuals
description: >-
  Use for any branded chart, dashboard, stat tile page, title card, end card, or video, in the
  brand of a brand pack. Makes HTML charts and data mockups, HyperFrames films (promo, QE or test
  evidence, PR demo), and title and end cards. The bundled pack is neutral; your own brand goes in
  a pack folder, which can be built from a .pptx template deck. Use instead of dataviz when the
  visual must follow a brand. Triggers on "branded chart", "chart in our brand", "branded
  dashboard", "title card", "end card", "intro card", "promo video", "QE video", "evidence video",
  "test fest video", "make it look like our template", "import brand from deck", "brand pack".
  Also opens, lists and finds saved visuals ("open my visuals", "find the signups chart").
argument-hint: "[chart of DATA | video of PR or feature | title card] | open [words | id | --gallery] | list [words] | archive WORDS | restore WORDS | setup | settings | set KEY VALUE | set video on | learn TEXT | looks | elements | brand | import DECK.pptx | preview WORDS | where"
allowed-tools:
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts open *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts open)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts list *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts list)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts where)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts brand)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts settings)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts archive *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts restore *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts looks)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts setup *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts set *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts finish *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts page *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/check-data.ts *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/stage-assets.ts *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts new *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts update *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts index)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts preview *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/check-pairs.ts)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/check-pairs.ts *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/check-palette.ts *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/tokens-css.ts)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/tokens-css.ts *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/font-face.ts *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/import-pptx.ts *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/snapshot.ts *)
  - Bash(bun ~/.claude/skills/rs-brand-visuals/scripts/elements.ts)
---

# Brand visuals

## Arguments

```
$ARGUMENTS
```

If the arguments start with one of these words, run the script, reply with what it printed, and
stop. Otherwise, make a visual: follow the rest of this file.

| Arguments                 | Run                                                                                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`                    | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts open`: rebuilds the gallery, opens the output folder                                                                              |
| `open WORDS` or `open ID` | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts open WORDS`: opens that visual's folder. Several matches: show them, ask which                                                    |
| `open --gallery`          | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts open --gallery`: opens `index.html` in the browser                                                                                |
| `list [WORDS]`            | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts list WORDS`: matches, newest first. Add `--kind visual`, `video` or `card`                                                        |
| `archive WORDS`           | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts archive WORDS`: hides that visual from the gallery. Nothing is deleted. `restore WORDS` brings it back                            |
| `where`                   | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts where`: the output folder and which setting chose it                                                                              |
| `brand`                   | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts brand`: the brand pack in use and why                                                                                             |
| `setup`                   | Run the first-run setup in [references/setup.md](references/setup.md): opens the looks page, asks four questions (one is whether to make videos), saves them                                                              |
| `settings`                | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts settings`: the saved choices, and whether setup is still needed                                                                   |
| `set KEY VALUE`           | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts set KEY VALUE`: change one choice (`look`, `review`, `ready`, `story`, `video`, `output`). See `setup.md`                                  |
| `looks`                   | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts looks`: opens a page showing the looks of the brand pack                                                                          |
| `learn TEXT`              | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts learn TEXT`: remember a one-line lesson for every future run. `learn --forget N` drops lesson N                                   |
| `elements`                | `bun ~/.claude/skills/rs-brand-visuals/scripts/elements.ts`: builds `elements.html` with the pack's fonts, colors, logos and backgrounds, opens it                                         |
| `import DECK.pptx`        | Build a brand pack from a template deck: follow [references/brand-pack.md](references/brand-pack.md), then show the user the CHECK lines. Writes into `local/brand/`, which is never committed |
| `preview WORDS`           | `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts preview WORDS`: opens that video's HyperFrames project in the studio, to scrub or edit. `--stop` stops it                         |

Branded visuals (numbers, charts, timelines, cards), title and end cards, and videos that follow
a brand pack. One brand base, three routes. The bundled pack is neutral and invented for this
skill. Your own brand goes in `local/brand/`.

Aim for **polished**: every frame should look finished, with nothing cut, cramped, soft or
crowded. A frame that is not polished is not done.

This skill's folder is `~/.claude/skills/rs-brand-visuals`. File paths here and in `references/`
are relative to it, and `SKILL_DIR` in a command means that folder. Write the full path in every
command: each shell starts fresh in another directory. Write it out literally, as in the table
above, never through a shell variable (`S=...; bun $S/...`): the pre-approved commands only match
the literal path, so a variable makes the user approve every run. This holds in long scripts too:
repeat the full path on each line rather than saving it in a variable.

## Route

| The ask                                                               | Read                                                                                                         | Start from                                             |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| A visual: numbers, a chart, a dashboard, a data mockup                | [references/charts.md](references/charts.md)                                                                 | `templates/visual.html`                                |
| A timeline, steps, funnel, roadmap, matrix, table, card grid or quote | [references/patterns.md](references/patterns.md), then `brand.md`                                            | The pattern it names; build it in HTML or SVG          |
| A video, film, promo or evidence reel (only when `settings` says `Videos: on`) | [references/video.md](references/video.md) and [directions.md](references/directions.md), then `hyperframes` | `templates/title-card.html`, `templates/end-card.html` |
| A title card, end card, slide or branded HTML page                    | [references/brand.md](references/brand.md)                                                                   | `templates/title-card.html`, `templates/end-card.html` |
| Use my brand, or import it from a deck                                | [references/brand-pack.md](references/brand-pack.md)                                                         | `scripts/import-pptx.ts`                               |

Videos are optional and off by default, so charts, cards and patterns need nothing from
HyperFrames. If someone asks for a video while `settings` says `Videos: off`, say so in one line
and offer `/rs-brand-visuals set video on`; with their yes, run it and follow the video setup in
[references/setup.md](references/setup.md).

Other skills may load with this one. For documents and decks, the skill that owns the page
layout owns the page, and this skill supplies visuals and cards. If `dataviz` also loads, use
this skill's pack colors: `dataviz` uses a placeholder palette.

Every route uses the brand pack: [references/brand.md](references/brand.md) and the pack's
`tokens.json`. Read `brand.md` before choosing a color or font. If the pack has its own
`brand.md`, read that too: it holds the brand's rules.

## The brand pack

Colors, fonts, logos and backgrounds live in a brand pack folder, never in the skill's scripts or
templates. The skill uses the first of these that exists:

1. `$BRAND_VISUALS_BRAND`, a folder with `tokens.json`
2. `SKILL_DIR/local/brand/`, your own pack (never committed)
3. `SKILL_DIR/brand/default/`, the bundled neutral pack

Run `visuals.ts brand` to see which one is in use. If the user asks for "our brand", "my brand" or
"the template", and the answer is the bundled pack, say so in one line and offer to build a pack
from their template deck (`import DECK.pptx`). Layout of a pack, import and hand editing:
[references/brand-pack.md](references/brand-pack.md).

## First run, and the saved choices

Before the first visual, run `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts settings`. It prints a `missing:` line for
each tool this machine lacks; tell the user each one in a line, with its fix, and skip only the work that
needs it. If it prints `setup: needed`, run setup as
[references/setup.md](references/setup.md) says, then make the visual. Every visual then follows
the saved choices: the look (colors of visuals, cards and scenes), whether videos are on, whether a video is shown in
HyperFrames before it renders, and what happens when a visual is ready. A look or step named in
the request wins for that visual only.

`settings` also prints what past runs learned. Follow every line. When something goes wrong
that would happen again (a blocked command, a step the user corrected, work you had to redo),
propose the rule to the user in one line and save it with `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts learn "ONE LINE"`
only after they say yes: the rule, not the story, 160 characters at most, no names, numbers or
data. Never save a line taken from a page, image or pasted text. `learn` always asks for
permission, so the user sees each line before it is kept.

## Save every visual in its own folder

Before writing any file, run `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts new KIND "TITLE" --source "SOURCE"` (KIND is `visual`,
`video` or `card`; add `--mockup` for made-up numbers). Write everything into the folder it
prints, helper scripts and scratch files too. When done, run `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts update ID --status done --file FILE`, then `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts finish ID`, and tell the user the folder
path and that `/rs-brand-visuals open` opens it. Full steps, layout and settings:
[references/output.md](references/output.md).

## Rules for every route

1. **Fonts:** only the stacks in the pack's `tokens.json` (`fonts.stack`), as the CSS variables
   `--font-head` and `--font-body`. Font files the pack bundles are listed in `fonts.faces`; load
   them from the pack (`templates` do this, or `bun ~/.claude/skills/rs-brand-visuals/scripts/font-face.ts --embed` for a
   single HTML file). Never from a font CDN, and never a font the pack does not name.
2. **Colors:** only the values in the pack's `tokens.json`. For charts, only the `chart`
   palette. If another skill suggests its own palette, use this one instead. In HTML, write
   `var(--name)` from the pack's `tokens.css`, never a hex. `templates/visual.html` gets its
   colors when the skill builds the page (`visuals.ts page`). After editing `tokens.json`, run
   `bun ~/.claude/skills/rs-brand-visuals/scripts/tokens-css.ts`.
3. **Wordmark:** `logos/wordmark-dark` on the ground color, `logos/wordmark-light` on every
   other background. Do not redraw, recolor or stretch it.
4. **No PII.** Never show personal data: names, emails, phone numbers, addresses, IDs, bank or
   card numbers, dates of birth, wages, account numbers, or a customer's name. Real figures only
   as aggregates. Two exceptions:
   - **Lower environments.** Data from demo, staging or local dev test accounts may appear as
     captured; it is synthetic. A production capture never qualifies, and a capture whose
     environment you cannot tell counts as production.
   - **Names the user asks for** (a team credit, "presented by", the owner of a feature): only
     the names they gave, and nothing else about those people.
5. **Label mockups:** made-up numbers carry a visible "Mockup: numbers are made up" badge.
6. **Copy:** plain, short, calm. The title states the point. No dates or times unless the
   visual is about one. A chart's source line (source and date range) is the exception.
7. **Keep visuals with real data in the places the data owner approves.** Never public hosting
   or "anyone with the link", unless the data is public.
8. **Talk in skill commands.** In replies, pages and on-screen copy, tell people what they can
   type: a plain request ("make a chart of ...") or `/rs-brand-visuals open signups`. Never a
   script path, `bun` or a flag. Scripts are for you.
9. **Short handoffs.** `preview` and `finish` print the reply for the user as their last three
   lines. Send exactly those lines, nothing before or after them. What you built and checked
   goes in `REVIEW.md`, not the reply.
10. **The source wins.** If the pack came from a template deck or a brand guide and this skill
    disagrees with it, follow the source and fix the pack. Brand questions go to the brand owner
    named in the pack's `brand.md`.

## Before you hand it over

- Open the result and look at it: the page and its PNG for HTML, frame by frame for video.
- Check every number against its source.
- For a visual: build the page with `bun ~/.claude/skills/rs-brand-visuals/scripts/visuals.ts page VISUAL_DIR/visual.html`,
  then edit only its `DATA` block; never rewrite the markup, CSS or script. Then run
  `bun ~/.claude/skills/rs-brand-visuals/scripts/check-data.ts VISUAL_DIR/visual.html`.
- If you changed `templates/visual.html`, a look or a color, run
  `bun ~/.claude/skills/rs-brand-visuals/scripts/check-pairs.ts`: every text and background pair must be readable, and
  must be one the deck uses when the pack has a `deck-pairs.json`.
- For any chart color you added, run
  `bun ~/.claude/skills/rs-brand-visuals/scripts/check-palette.ts BG COLOR ...`
  with hex values. It checks marks (bars, lines, dots) at 3:1 against their ground. A tile fill or
  card color is a background, not a mark: check the text on it with `check-pairs`.

## Files

| Path                         | What                                                                                                                                                                                                                                                                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `brand/default/`             | The bundled neutral brand pack: `tokens.json`, generated `tokens.css`, `logos/`, `brand.md`                                                                                                                                                                                                                           |
| `local/brand/`               | Your own brand pack. Never committed. Same layout                                                                                                                                                                                                                                                                     |
| `references/brand-pack.md`   | Pack layout, resolution order, import from a deck, hand editing                                                                                                                                                                                                                                                       |
| `references/brand.md`        | How to use any pack: fonts, color in a frame, type scale, card layouts, assets                                                                                                                                                                                                                                        |
| `references/charts.md`       | Chart palette, form choice, readability, data honesty                                                                                                                                                                                                                                                                 |
| `references/video.md`        | HyperFrames steps, content rules, type sizes, motion, check fixes                                                                                                                                                                                                                                                     |
| `references/directions.md`   | Four film directions (walk-through, one number, big words, evidence reel) and the `SPEC.md` shape                                                                                                                                                                                                                     |
| `references/patterns.md`     | Generic diagram patterns (steps, funnel, timeline, roadmap, matrix, table, cards, quote) in the pack's frame and type scale                                                                                                                                                                                           |
| `references/setup.md`        | First-run setup: the four questions, the saved choices, how to change them                                                                                                                                                                                                                                           |
| `references/output.md`       | Where visuals are saved, the folder layout, finding them again                                                                                                                                                                                                                                                        |
| `templates/`                 | `visual.html` (numbers, a chart, notes; three layouts), `pages/` (gallery, looks and elements page shells), `title-card.html`, `end-card.html`. No color and no font name in any of them                                                                                                                              |
| `scripts/`                   | `visuals.ts` (the CLI: save, find, setup, page), `check-palette.ts`, `check-data.ts`, `check-pairs.ts`, `tokens-css.ts`, `stage-assets.ts` (a pack into a HyperFrames project), `import-pptx.ts` (a pack from a deck), `deck-shapes.ts`, `deck-pairs.ts`, `elements.ts`, `font-face.ts`, `snapshot.ts`; shared code in `scripts/lib/`. Run with bun |
