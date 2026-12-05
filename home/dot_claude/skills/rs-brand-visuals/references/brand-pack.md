# Brand packs

All brand identity lives in a brand pack: a folder of data. The skill's scripts and templates hold
no color, no font name and no logo. Change the pack and every visual, card and film changes.

## Which pack is used

The first of these that exists wins:

1. `$BRAND_VISUALS_BRAND`: a folder with `tokens.json`. Use it to try a pack without installing it.
2. `SKILL_DIR/local/brand/`: your own pack. The folder `local/` is ignored by chezmoi and git, so
   a brand never gets committed or published.
3. `SKILL_DIR/brand/default/`: the bundled neutral pack. Invented for this skill.

A folder that exists but has no `tokens.json` is an error, not a fallback. Run
`bun SKILL_DIR/scripts/visuals.ts brand` to see which pack is in use.

## Layout

```
PACK/
├── tokens.json        required: colors, fonts, chart palettes, looks, tiles
├── tokens.css         generated from tokens.json by tokens-css.ts; do not edit
├── fonts/             optional: woff2 files, with their licences
├── logos/             optional: wordmark-dark.svg, wordmark-light.svg, mark-*.svg
├── backgrounds/       optional: full-frame images for title and end cards
├── deck-pairs.json    optional: every text and background pair a template deck uses
├── brand.md           optional: this brand's own rules (font roles, wordmark use, who to ask)
└── patterns.md        optional: diagram sizes measured from this brand's template
```

`tokens.css` is written into the pack by `bun SKILL_DIR/scripts/tokens-css.ts`. Pages that the
skill builds read the tokens directly, so the file is for you and for HyperFrames projects
(`stage-assets.ts` writes a copy there).

## tokens.json

| Key             | What                                                                                                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `source`        | Where the values came from, in a line                                                                                                                |
| `theme`         | The 12 theme slots of a template deck (`dk1`, `lt1`, `dk2`, `lt2`, `accent1` to `accent6`, `hlink`, `folHlink`). `lt1` is the white                    |
| `colors`        | Named colors. Required: `ground`, `ink`, `body`, `link`, `line`, `accent`, `primary`, `deep`. Add any others                                          |
| `fonts`         | `headline`, `body` (names), `stack.headline`, `stack.body` (CSS font stacks), `faces` (bundled files: `{ family, file, weight }`)                      |
| `typeScalePt`   | The brand type scale in points on a slide, `slidePx` is the frame in px                                                                                |
| `chart`         | `light` and optional `dark`: `background`, `text`, `mutedText`, `grid`, `categorical` (4 to 8 colors, in role order), `sequential`, `diverging`, `card` |
| `tints`         | Pale fills on the ground                                                                                                                             |
| `tiles`         | Stat tiles: `{ fill, border, text }` each. `large: true` marks a solid tile that takes large bold text only                                         |
| `looks`         | `default`, then named looks: `label`, `for`, `ground`, `chart`, `tiles`, `tileOrder`, `titleCard`, `endCard`                                         |
| `patternColors` | Colors used only inside diagrams, each `{ hex, use }`                                                                                                |
| `pairsAllowed`  | Optional: deliberate text and background pairs that `check-pairs.ts` accepts, with the reason                                                        |

Colors become CSS variables: `colors.accent` is `--accent`, `colors.line` is `--line`,
`tints.base` is `--tint-base`, `tiles.base.fill` is `--tile-base-fill`, `patternColors.stepA` is
`--pattern-step-a`, plus `--white` from `theme.lt1`, `--font-head` and `--font-body`.

Card grounds (`titleCard`, `endCard`): `paper` (the ground color), `primary`, `deep`, `accent`,
`gradient` (deep to primary), or the name of a file in `backgrounds/` without its extension.

## Import a brand from a template deck

1. In the deck: File > Download > Microsoft PowerPoint (.pptx).
2. `bun SKILL_DIR/scripts/import-pptx.ts DECK.pptx` writes the pack into `SKILL_DIR/local/brand/`.
   Add `--out DIR` for another folder (then set `BRAND_VISUALS_BRAND=DIR`). Add
   `--extract-assets DIR` to also copy every image the slides use into `DIR`.
3. Read the `CHECK` lines it prints.
4. `bun SKILL_DIR/scripts/check-palette.ts` and `bun SKILL_DIR/scripts/check-pairs.ts`.

What the import does:

- **No `tokens.json` in the pack yet:** derives one from the deck theme. Heading and body fonts
  come from the theme's major and minor fonts, then from the most used typefaces. Each color is
  nudged until it reads on the ground. This is a starting point: look at every value.
- **A `tokens.json` already there:** keeps your chart palette, looks and tiles, and replaces only
  `theme`. It prints each theme color that changed.
- Writes `tokens.css` and `deck-pairs.json`.
- Copies the images the slide layouts and master use: wide ones to `backgrounds/`, small ones and
  SVG to `logos/`. Rename the right logos to `wordmark-dark` and `wordmark-light`.
- Copies no fonts. Add woff2 files to `fonts/` and list them in `fonts.faces`, or leave the
  stack to use installed fonts.

`check-pairs.ts` with a `deck-pairs.json`: every text and background pair the skill draws must be
one the deck sets. Without it, the check falls back to contrast only (4.5:1 for body text, 3:1 for
large text) and says so.

## Edit by hand

1. Copy `SKILL_DIR/brand/default/` to `SKILL_DIR/local/brand/`.
2. Edit `tokens.json`. Keep every required key.
3. `bun SKILL_DIR/scripts/tokens-css.ts` to regenerate `tokens.css`.
4. `bun SKILL_DIR/scripts/check-palette.ts` for the chart colors, then
   `bun SKILL_DIR/scripts/check-pairs.ts` for text on every ground, in every look.
5. Put logos in `logos/` (`wordmark-dark` for light grounds, `wordmark-light` for the rest),
   backgrounds in `backgrounds/`, a brand note in `brand.md`.

Keep a brand pack out of git. `local/` is ignored for that reason: a pack can hold licensed fonts
and unreleased brand work.

## Share a pack

Do not copy a pack into a public repository. Give it to colleagues through the same place the
brand owner already shares brand files, and have them drop the folder in `local/brand/`.
