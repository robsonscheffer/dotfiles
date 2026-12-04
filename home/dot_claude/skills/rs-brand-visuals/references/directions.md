# Directions for films

Pick a direction before building any scene. A film without one comes out as a slide list.

- The requester named one: use it.
- They saved one (`story` in `settings`, anything but `ask`): use it, and say which.
- Neither: show these four in a few lines each, recommend one for their goal, and ask. Use
  the harness's question tool if it has one.
- You cannot ask (a headless or scripted run): pick the closest, say which and why at the top of
  `SPEC.md`, and build that.

Every direction opens on a hook and shows its best example next:

- **Hook, first 3 s:** the result, a number, or the request that made it. Not a menu, not the
  storage, not "here is a tool".
- **Best example second:** the strongest case, at full size, before anything is explained. The
  other cases and the details come after.
- **Cadence:** vary scene lengths and weight. A short sharp beat, then a longer one that holds.
  Five scenes of the same shape and length read as a slide list.

Every direction starts on the title card and ends on the end card (`templates/`). Between them,
scenes sit on the saved look's ground (the light ground, or the dark one for Deep; `setup.md`) and
follow "Color in a frame" in `brand.md`.

## D1. Walk-through: one feature per shot

For a feature promo or a PR demo. The viewer should feel a finished, careful product.

- **Beats:** title > the page as a whole > one shot per feature, in the order a user meets them >
  the payoff (saved, done, sent) > end card.
- **Length:** 40 to 60 s. 5 to 7 feature shots of 5 to 7 s each.
- **Look:** real UI crops from a demo or staging environment, in the product UI frame
  (`brand.md`): a white card on a clipped tint panel in the right half, no shadow. One headline
  and one short body line per shot, in the left half. The accent only on the control the shot is
  about.
- **Zoom to the point, sharply:** crop each UI shot to the part the shot is about, so its text
  lands at 30px or more. Never shrink a whole page into the frame: its text becomes texture.
  Get the size from the capture, not by scaling up: take the screenshot at 2x device scale (or
  zoom the browser), and never show a capture above 100% of its own pixels. Scaled-up text is soft.
- **Crop with room:** cut at a natural edge (a whole card, a whole section), and keep at least
  24px of the UI's own background around the content. Never cut through a word, number,
  control or border.
- **Motion:** the motion system in `video.md`, as is: headline 0.3, card 0.5, body 0.9, the
  card drifts 1.0 to 1.025 over the shot.
- **Timing:** title 4 s > overview 7 s > features 6 s each (5 s with seven) > payoff 8 s >
  end card 5 s: 54 to 60 s.

## D2. One number travels

For a data story or a metric update. The viewer should feel that one number explains the change.

- **Beats:** the number fills the frame > where it comes from > what moved it (2 to 3 shots) >
  the chart > what to do next > end card.
- **Length:** 30 to 45 s.
- **Look:** the number in the headline font at 240 to 320px. The chart full frame
  (`snapshot.ts --video`). The accent on the number and on the chart's `point` series only.
- **Motion:** the number counts up (or scales from 0.92) over 1.2 s, `power2.out`, starting at
  0.4 s; its label lands at 1.6 s. Each shot ends on what the next one opens with: the number
  shrinks into the corner of the next shot rather than fading out.
- **Timing:** title 4 s > the number 6 s > where it comes from 5 s > what moved it 4 s each >
  the chart 7 s > what to do next 5 s > end card 5 s: 40 to 44 s.

## D3. Big words

For an announcement or a teaser. The viewer should feel speed and confidence. It explains the
least of the four, so use it only when the message is short.

- **Beats:** 4 to 6 words or short phrases, each full frame, each followed by the real thing it
  names > the claim > end card.
- **Length:** 20 to 32 s.
- **Look:** one word per frame in the headline font at 200px or more. Word frames may use a full
  accent, primary or deep ground, or a pack background; the shots after them are on the look's
  ground.
- **Motion:** each word frame cuts in hard and holds still, no drift; the word lands with a
  0.4 s scale from 0.96, `power3.out`. The shot after it follows the motion system.
- **Timing:** each word 1.5 s > its real thing 2.5 s > the claim 3 s > end card 4 s: 23 to
  31 s. With music,
  each word lands on a beat.

## D4. Evidence reel

For QE, test fest or rollout evidence. The viewer should be able to check every case.

- **Beats:** title > one scene per case: case name, the screenshot, the result > a summary
  (passed, failed, open) > end card.
- **Length:** as long as the cases need. People watch at 2x. Never drop a case to save time.
- **Look:** the whole screenshot, uncropped where it is evidence, in a white card. The case name as
  the headline. The result as a pill: the `base` tint (`var(--tile-base-fill)`) with its tile text
  for pass, the `rose` tint (`var(--tile-rose-fill)`) with ink text for fail, or the pack's
  nearest tints. Plain `primary` or `ground` card backgrounds are fine.
- **Motion:** the same in every scene, so the eye goes to the result: case name wipes in at
  0.3 s, the screenshot rises at 0.5 s, the result pill scales from 0.96 at 1.6 s (0.4 s,
  `power3.out`), then the scene holds with a slow drift on the screenshot.
- **Timing:** title 4 s > each case 6 s (8 s if its screenshot needs reading) > summary 6 s >
  end card 5 s.

## SPEC.md

Write the chosen direction as `VISUAL_DIR/SPEC.md` before building, in this shape:

```
DIRECTION: D1 walk-through (chosen by the requester | picked because ...)
GOAL:      what the viewer should know or feel at the end, one sentence
OUTPUT:    1920x1080, 30 fps, LENGTH s
LOOK:      ground, headline and body sizes, card style, where the accent appears
MOTION:    overlaps, wipes, fades, drifts, with durations
SHOTS:     name START-END | name START-END | ...
BANNED:    what must not appear (dates, names, unreleased copy, ...)
QA:        the times to snapshot
```
