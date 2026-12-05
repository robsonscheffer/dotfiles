# Where visuals are saved

Every visual, card and video gets its own folder, made by `scripts/visuals.ts` before any file is
written. Never save into this skill's folder (a skill update replaces it), the current repo, or
`/tmp`.

## The output folder

The first setting that exists wins:

1. `BRAND_VISUALS_DIR` environment variable.
2. `output_dir` in `~/.config/rs-brand-visuals/config.json` (set it with
   `bun SKILL_DIR/scripts/visuals.ts set output DIR`; it merges, never drops other keys).
3. `~/brand-visuals/`.

`bun SKILL_DIR/scripts/visuals.ts where` prints the folder and which setting chose it.

Keep it out of `~/Desktop` and `~/Documents` if those sync to a personal cloud account: visuals
with real data must stay where the data owner approves.

## Layout

```
OUTPUT_DIR/
├── visuals.jsonl          one line per change, append-only; the last line for an id wins
├── index.html             gallery, rebuilt by `visuals.ts index` and `visuals.ts open`
└── YYYY-MM-DD/KIND-SLUG/  one folder per visual; KIND is visual, video or card
    ├── visual.json        id, kind, title, created, updated, status, source, mockup, files
    ├── thumb.png          one frame, shown in the gallery (optional)
    └── ...                visual.html, or film/ (the HyperFrames project) and NAME.mp4
```

The id is the folder path under the output folder, for example `2026-11-12/visual-weekly-signups`. Folders made before the rename start with `chart-` and still work.

## The steps, on every route

1. **Start:** `bun SKILL_DIR/scripts/visuals.ts new KIND "TITLE" --source "WHERE THE DATA CAME FROM"`,
   and add `--mockup` when the numbers are made up. It prints the folder path; the id is on the
   next line. Write every file into that folder.
2. **Finish:** register the deliverable and mark it done:
   `bun SKILL_DIR/scripts/visuals.ts update ID --status done --file visual.html`
   (or `--file NAME.mp4`). Pass `--real` if a mockup now has real numbers.
   Then `bun SKILL_DIR/scripts/visuals.ts finish ID`: it copies the PNG, opens the page or opens
   the folder, as the user chose at setup (`setup.md`), and prints three lines for the user.
   Reply with exactly those lines.
3. **Thumbnail:** save one frame as `thumb.png` in the folder. For a film, copy a snapshot frame
   (`npx hyperframes snapshot --at 1 --no-end -o snaps`). For a visual,
   `bun SKILL_DIR/scripts/snapshot.ts visual.html thumb.png`.
4. **Tell the user** the folder path, and that `/rs-brand-visuals open` opens it.

Statuses: `draft` while building, `done` when delivered, `archived` when replaced. The gallery
hides archived visuals; `/rs-brand-visuals archive WORDS` sets it and
`restore WORDS` undoes it. The folder always stays. Use
`update` for every change, never edit `visual.json` or `visuals.jsonl` by hand.

## Find a visual

- `/rs-brand-visuals open` opens the output folder.
- `/rs-brand-visuals open signups` opens the one visual whose title, id or source matches.
- `/rs-brand-visuals open --gallery` opens `index.html`: visuals as thumbnails, videos as players
  with their spec, review and HyperFrames project.
- `/rs-brand-visuals preview WORDS` opens a video's project in the HyperFrames studio; add
  `--stop` to close it.
- `bun SKILL_DIR/scripts/visuals.ts list --kind video promo` prints matches, newest first.
