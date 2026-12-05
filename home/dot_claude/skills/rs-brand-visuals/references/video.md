# Videos

Branded films: feature promos, QE and test evidence, PR demos, test fest results. Built with
HyperFrames (HTML rendered to MP4). This file adds the brand layer; the `hyperframes` skill owns
the render contract, the scene format and the check codes. Read it first.

## Setup

- Videos must be on (`settings` shows `Videos: on`). Turning them on runs the video setup in
  [setup.md](setup.md), which installs the `hyperframes` skill
  (source: <https://github.com/heygen-com/hyperframes>) after the user agrees.
- Node 22+ and ffmpeg on the PATH.
- The CLI runs through npx: `npx hyperframes --version`. Pin the version in the project's
  `package.json` so a later run renders the same film.

## Is a video the right answer?

Ask before building. Two screenshots in a PR comment often say more than a 60 s film. A video
fits when the order is the point (a flow, before and after, many cases in a row) or when people will
watch it without the author present.

## Steps

0. **Make the folder:** `bun SKILL_DIR/scripts/visuals.ts new video "TITLE" --source "SOURCE"`
   (see `output.md`). VISUAL_DIR below is the folder it prints; FILM_DIR is `VISUAL_DIR/film`.
   Screenshots, the results file, `SPEC.md` and `REVIEW.md` go in VISUAL_DIR.
1. **Capture evidence first.** Screenshots or recordings from a demo or staging environment,
   using test accounts with synthetic data only. Record each case's result (pass or fail, the number shown)
   in a file next to the screenshots. Every number on screen must trace to that file.
   For a page on a local server or the HyperFrames studio, use
   `bun SKILL_DIR/scripts/snapshot.ts URL VISUAL_DIR/shots/NAME.png --size 1920x1080 --scale 2`.
   Browser tools such as chrome-devtools cannot save into the output folder.
2. **Pick a direction** from [directions.md](directions.md): walk-through, one number travels,
   big words, or evidence reel. Use the one they named, else their saved `story` (`settings`),
   else ask. Write it as `SPEC.md` in the shape that file gives, before building any scene.
3. **Create the project:** `npx hyperframes init FILM_DIR --example blank --non-interactive`,
   then `mkdir FILM_DIR/compositions`: the blank example has no scenes folder.
4. **Add the brand:** `bun SKILL_DIR/scripts/stage-assets.ts FILM_DIR`. It copies the active brand
   pack into `FILM_DIR/assets/` (`tokens.css`, `fonts.css`, `backgrounds.css`, and the `fonts/`,
   `logos/` and `backgrounds/` folders) and writes the two cards to `FILM_DIR/compositions/`
   as `title.html` and `endcard.html`. The saved look (`settings`) picks the card grounds and the
   scene ground: `tokens.json` `looks.LOOK.titleCard`, `endCard` and `ground`. Pass
   `--look NAME` to stage another look. Mount the cards as below. They import the three CSS
   files; every other scene that sets text does the same (`@import url("assets/tokens.css");`
   and `@import url("assets/fonts.css");`), then uses `var(--font-head)` and `var(--font-body)`.
   Write the card lines for this film: what it shows and who it is for. Never reuse a title,
   end line or sign-off from an earlier film, even one the user made.
   For an icon or illustration, use only a file the user or the brand owner gave you. One
   drawing per frame.
5. **Build scenes,** one `compositions/SCENE.html` per scene, mounted from `index.html`. Name
   each scene for what it shows, 2 to 4 words in kebab-case (`pick-a-look.html`, not `s3.html`),
   and use the same name for its `data-composition-id` and element ids. The studio lists scenes
   by these names. For many similar scenes (one per test case), generate them from a script and
   the results file, named for the case (`case-raise-rate.html`).
6. **Check and look:** `npx hyperframes check --json`, fix errors, then answer each warning.
   `npx hyperframes snapshot --at 0,2.5,TIMES` (the QA times from `SPEC.md`) and look at every frame yourself
   at full size, as a polish pass. Fix any frame where text or a number is cut, a card or
   crop touches an edge or runs off the frame, UI text is soft from scaling, or something
   leaks in from another scene. Write what you saw and changed in `REVIEW.md`.
7. **Review, as the user chose** (`review` in `settings`):
   - `preview` (the default): run `bun SKILL_DIR/scripts/visuals.ts preview ID`. It opens the
     studio and prints three lines for the user; reply with exactly those lines. Do not render
     before they answer. Apply what they ask, then run `preview` again and reply the same way.
   - `render`: go on to step 8, and say they can open it later with
     `/rs-brand-visuals preview WORDS`.
   - A headless run cannot wait: render, and say that the preview was skipped.
8. **Render** from FILM_DIR into the visual's folder: `npx hyperframes render -o ../NAME.mp4`.
   Confirm the length with `ffprobe`.
9. **Register it:** copy one snapshot frame to `VISUAL_DIR/thumb.png`, then
   `bun SKILL_DIR/scripts/visuals.ts update ID --status done --file NAME.mp4 --file SPEC.md --file REVIEW.md --file film`.
   The gallery then plays the film and links its spec, review and HyperFrames project. Keep
   working frames in `VISUAL_DIR/snaps/`, one subfolder per pass (`snaps/pass-2/`). Never
   delete scratch files: the user's permission rules may block `rm`, and the folder is theirs.
   Then run `bun SKILL_DIR/scripts/visuals.ts finish ID`: it copies the MP4 for Slack (as a file,
   like Finder's Copy) and opens the folder, as they chose, then prints three lines for the user.
   Reply with exactly those lines.

Mount the cards in `index.html` (inside the root composition). Asset paths in a scene resolve
from the project root, so `assets/...` works from `compositions/`:

```html
<div
  id="title"
  data-composition-id="title"
  data-composition-src="compositions/title.html"
  data-start="0"
  data-duration="4.6"
  data-track-index="1"
  data-track-kind="graphics"
  data-width="1920"
  data-height="1080"
></div>
<!-- your scenes, each starting where the previous one ends -->
<div
  id="endcard"
  data-composition-id="endcard"
  data-composition-src="compositions/endcard.html"
  data-start="END_START"
  data-duration="5"
  data-track-index="1"
  data-track-kind="graphics"
  data-width="1920"
  data-height="1080"
></div>
```

Each card's ids (`title-root`, `end-root`, the timeline name) are fixed. To use a card twice, for
example as a chapter card, copy it and rename every id and the `window.__timelines` key.

## Content rules

These come from feedback on past films. Each was given more than once.

- **No people's names** (reviewers, "for <person>") unless the requester asks for them; then
  only the names they gave. Present the facts with enough context for the viewer to decide.
- **No dates or times** unless the film is about a date. When a time is needed, show the time zone.
- **Show every case.** For test or QE evidence, each case gets its own scene and screenshot.
  Do not cut cases to save time; people watch at 2x.
- **Show the whole screen** when it proves the point (the error, the input and its result). Crop
  only what is not evidence.
- **Plain, calm copy.** Short sentences, no hype. A test record reads as a record, not a guide.
- **Show what people type, not how it works inside:** a plain request or
  `/rs-brand-visuals ...`. No script names, `bun`, flags or file paths on screen.
- **Nothing legal or pricing that is not public yet.**
- **No PII outside lower environments** (rule 4 in SKILL.md). Captures from demo, staging or
  local dev test accounts may show their test names and numbers. If a real customer, employee,
  ID number, bank number or wage could appear, or you cannot tell where a capture came from, do
  not use it.

## Brand in each frame

- **Color:** follow "Color in a frame" in `brand.md`. Scenes sit on the look's ground (the light
  ground, or the dark one for Deep) with white cards or pale tints and at most one accent.
  Saturated colors and wallpapers fill whole frames only (cards, section or statement frames).
  The accent marks the one thing to look at; lists, timelines and diagrams use tints and ink, not
  an accent bar on every item.
- **Small labels** ("1 of 3", captions, file names) follow `brand.md`: body font semibold, body
  color or ink, sentence case.
- **Charts fill the frame:** render them with `snapshot.ts visual.html visual-video.png --video`
  (1920x1080, text sized for video) and show that PNG full frame, not a thumbnail.
- **Nothing overlaps text,** including markers and progress lines. `hyperframes check` misses
  overlaps between shapes and text, so look at the snapshots.

## Type sizes on a 1920x1080 frame

A viewer on a laptop at 1x, or in a Slack preview, must read every word. Nothing under 30px.

| Text                        | Font                    | Size      |
| --------------------------- | ----------------------- | --------- |
| Title and end card headline | Headline font           | 116-124px |
| Scene headline              | Headline font           | 80-96px   |
| Big number or word          | Headline font           | 200-320px |
| Body line                   | Body font medium or semibold | 36-40px   |
| Labels, captions, code      | Body font semibold      | 30-32px   |

One headline and at most two body lines per scene. If it does not fit at these sizes, split the
scene.

## Motion system

A template deck has no animation (no slide timings or transitions), so these come from films
people liked. Every direction uses them; `directions.md` adds each one's beats and timing.

**Eases.** Only these four, never back, elastic or bounce:

| Use                                     | GSAP ease    |
| --------------------------------------- | ------------ |
| Something moves in: wipe, rise, scale   | `power3.out` |
| Something fades in, a number counts up  | `power2.out` |
| Something leaves                        | `power2.in`  |
| A drift or pan that runs the whole shot | `none`       |

**Durations.** Nothing faster than 0.3 s. Fade in 0.6 to 0.8 s. Headline wipe 0.9 s. Card or
image rise 1.1 s over 36px. Count-up 1.0 to 1.4 s. Exit 0.6 s.

**Order inside a scene,** in seconds from the scene start. Everything has landed by 2.0 s:

| At  | What lands                                       |
| --- | ------------------------------------------------ |
| 0   | The scene fades in                               |
| 0.2 | The accent (a bar, a rule, a pin)                |
| 0.3 | The headline wipes in                            |
| 0.5 | The card, image or chart rises                   |
| 0.9 | The body line fades in                           |
| 1.3 | The last detail: a result pill, a label, a value |

Lists stagger 0.1 to 0.15 s per item, six items at most; more than six, group them.

**Holds.** Text stays up about 0.5 s plus 0.3 s per word after it lands. Nothing sits fully
still for more than 2.5 s: give the main element one drift over the whole shot (scale 1.0 to
1.025, or a pan of 20px at most, ease `none`). One drift per scene, never two things drifting.

**Focus box.** To point at the part of a screenshot that proves the point, draw one box in the accent
color (`var(--accent)`), 4px, radius 12px, per scene. Keep at least 12px of clear space between the box
and the card's edge, and draw it inside the card's clip, so no side is cut. It fades and scales
in from 1.04 over 0.6 s (`power3.out`) after the screenshot has landed (1.6 s); never sweep it
in from one side. If the part touches the card's edge, crop the screenshot with more room
instead.

**Between scenes.** A scene fades out over its last 0.6 s (`power2.in`), and the next one
starts 0.8 s before that ends, so they dissolve. D3 alone may hard-cut.

**Pacing.** The first content shot runs 1 s longer than the rest, so the viewer settles. The
middle shots are even. The payoff shot runs 1.5 times a middle shot. The end card holds at least
3 s after its text lands. One idea per scene; a scene that needs two headlines is two scenes.

**Sound.** With music, put scene changes and the main landing of each scene on a beat. Silent
films keep the timing above.

## Common check findings and fixes

| Code                | What it means                               | Fix                                                                       |
| ------------------- | ------------------------------------------- | ------------------------------------------------------------------------- |
| `content_overlap`   | Two text or image boxes cover each other    | Move or shrink one; in generated scenes, fix the generator and regenerate |
| `first_frame_empty` | Frame 0 is blank, so the thumbnail is blank | Start the title card's background and wordmark visible at 0 s             |
| `line_unread`       | A line is not on screen long enough to read | Lengthen the scene or cut words                                           |
| `dead_stretch`      | More than 3 s with nothing changing         | Add a small change, or mark a deliberate hold with `data-hold`            |
| `text_below_floor`  | Text too small for the frame                | Body text 30px or more at 1920x1080                                       |
| `film_silent`       | Over 15 s with no sound                     | Fine for evidence films; say so in `REVIEW.md`                            |

Two traps seen in past builds:

- A child element whose `id` equals a scene id moves the whole scene. Keep ids unique.
- A repeated `fromTo` on the same element resets it to the "from" state at scene start. Use
  `tl.to` for the second change.

## Sound

Evidence films can be silent. For a promo, use the sound effects the `hyperframes` skill bundles
(its `media-use` tooling). Do not add music you have no licence for.

## Share

Upload the MP4 to the places the owner of the content approves: the PR, the ticket, an internal
chat or a shared drive. Never public hosting or "anyone with the link", unless the film shows
only public material.
