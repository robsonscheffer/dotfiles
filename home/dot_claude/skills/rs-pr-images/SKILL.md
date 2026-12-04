---
name: rs-pr-images
description: Use when screenshots, images, or videos need to go on a GitHub PR, issue, or comment. Puts before/after shots into the PR body as a "### Screenshot(s):" table with `gh --attach`, re-runnable without duplicating the table. Triggers on "add screenshots to the PR", "attach this image", "before and after table", "put the evidence on the PR", "upload a screenshot to GitHub".
argument-hint: "[PR number | url] [image dir | files...] [comment]"
allowed-tools:
  - Read
  - Glob
  - Bash(gh --version:*)
  - Bash(gh pr view:*)
  - Bash(bun ~/.claude/skills/rs-pr-images/scripts/pr-images.ts table:*)
---

# PR Images

## Arguments

```
$ARGUMENTS
```

Find the PR (number, URL, or the current branch's PR) and the images (a directory or files).

## Rules

- Upload only with `gh ... --attach` (gh 2.99 or later). It stores files as `github.com/user-attachments/` assets, the same as a browser drag-and-drop. Never make a release, tag, gist, or image repo to host files.
- Hosted images need a GitHub login to view. They are not public, but anyone with repo read access sees them.
- Check each image before upload: no secrets, tokens, or real personal data a reviewer must not see. Crop or use test data.
- Editing the PR body or posting a comment is outward-facing: show the dry run and get a yes first.

## Pick a path

1. **Before/after set, or a section in the body** (the usual case):
   - PNG only. Name files `NN_<before|after|only>_<slug>.png` (no spaces) in one directory. Same `NN` and `slug` are one surface. `_only_` is new UI with no before. Rename or copy files into this shape; do not change the script to fit odd names.
   - `bun ~/.claude/skills/rs-pr-images/scripts/pr-images.ts table <dir>` to preview the section.
   - `... pr-images.ts attach <dir> <pr or url> [--repo owner/name] --dry-run`, show Robson, then run it without `--dry-run`.
   - It replaces an existing `### Screenshot(s):` section, keeps the rest of the body, and exits 1 if any local `./file` ref is left after upload.
2. **One image or video in a comment:** `gh pr comment <pr> --attach './x.png#caption'`. Add `-R owner/name` outside the repo.
3. **One image at a set spot in the body:** put `![alt](./x.png)` where it goes in a body file, then run `gh pr edit <pr> --body-file <file> --attach ./x.png` from the image folder. gh rewrites a ref only when it matches the `--attach` path exactly as written, and only markdown refs, not `<img>` tags.
4. **New PR:** `gh pr create ... --attach` works the same way.

## Format

- One block per surface (page, viewport, email, PDF page), in `NN` order, under a bold label made from the slug. Name the slug after the surface.
- Narrow shots (phone, panel) go side by side. A surface whose shot is wide (width/height 1.3 or more, e.g. desktop) stacks Before over After at full width, so text stays readable. After upload a second edit (no upload) sets side-by-side images to `<img width="300">`, so a phone pair is about 650px tall; if it fails, the markdown images still show at column width.
- No visual change: the section says `_no UX/UI change_`.
- Capture at 2x device scale with a 1280x800 viewport, so reviewers can zoom.
- Limits: 10MB per file, 50 files per command.

## Examples

- `/rs-pr-images 1234 ~/shots/` → table preview, dry run, yes, attach, report hosted count.
- `/rs-pr-images comment this error screenshot on 1234` → path 2.
- "PR has images but they are in the wrong place" → path 3: move the hosted line in the body, `gh pr edit --body-file`.
