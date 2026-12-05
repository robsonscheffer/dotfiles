#!/usr/bin/env bun
/**
 * Where rs-brand-visuals saves finished work, and how to find it again.
 *
 *   bun visuals.ts where                                   print the output folder and why
 *   bun visuals.ts init [--output-dir DIR]                 create or update ~/.config/rs-brand-visuals/config.json
 *   bun visuals.ts new KIND "TITLE" [--source TEXT] [--mockup]
 *                                                          make a folder for a new visual, print its path
 *   bun visuals.ts update ID [--status S] [--file F]... [--source TEXT] [--mockup | --real]
 *   bun visuals.ts list [--kind KIND] [WORDS...]           newest first
 *   bun visuals.ts archive|restore ID|WORDS                hide a visual from the gallery, or bring it back
 *   bun visuals.ts index                                   rebuild index.html, the gallery
 *   bun visuals.ts open [ID | WORDS...] [--gallery]        open the output folder, one visual, or the gallery
 *   bun visuals.ts preview ID|WORDS [--stop]              open a video's HyperFrames project in the studio
 *   bun visuals.ts settings                               saved choices, and "setup: needed" before the first run
 *   bun visuals.ts setup --look L --review R --ready C,C --video on|off  save the setup answers (references/setup.md)
 *   bun visuals.ts set look|review|ready|story|video|output VALUE
 *   bun visuals.ts learn "ONE LINE" | --forget N           remember a lesson for next time, or drop one
 *   bun visuals.ts looks                                  build and open the page that shows the looks
 *   bun visuals.ts brand                                  print the active brand pack and why it was chosen
 *   bun visuals.ts page DEST.html                         write templates/visual.html with the brand pack filled in
 *   bun visuals.ts finish ID|WORDS                        do what the user chose for a ready visual: copy, open, folder
 *
 * Output folder, first match wins: $BRAND_VISUALS_DIR, then output_dir in
 * ~/.config/rs-brand-visuals/config.json, then ~/brand-visuals.
 * Layout: visuals.jsonl (append-only, a later line with the same id wins),
 * index.html, and one folder per visual at YYYY-MM-DD/KIND-SLUG/ with visual.json.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs, type ParseArgsOptionsConfig } from "node:util";
import { CMD, init, resolveRoot } from "./lib/config.ts";
import { finish, previewHandoff, readyHandoff } from "./lib/finish.ts";
import { buildIndex } from "./lib/gallery.ts";
import { buildLooks } from "./lib/looks.ts";
import { resolvePack, visualPage } from "./lib/brand.ts";
import {
  addLearning,
  describe,
  forgetLearning,
  listLearnings,
  readSettings,
  saveSetup,
  setSetting,
  tokens,
} from "./lib/settings.ts";
import {
  ManyMatches,
  archive,
  create,
  find,
  load,
  pick,
  restore,
  type Status,
  update,
} from "./lib/store.ts";
import { openPath } from "./lib/sys.ts";
import { missing } from "./lib/requirements.ts";

const text = { type: "string" } as const;
const flag = { type: "boolean" } as const;

/** The flags each verb takes. Any other flag is an error. */
const OPTIONS = {
  where: {},
  init: { "output-dir": text },
  settings: {},
  learn: { forget: text },
  setup: { look: text, review: text, ready: text, story: text, video: text },
  set: {},
  looks: {},
  brand: {},
  page: {},
  finish: {},
  new: { source: text, mockup: flag },
  update: {
    status: text,
    source: text,
    file: { type: "string", multiple: true },
    mockup: flag,
    real: flag,
  },
  list: { kind: text },
  archive: {},
  restore: {},
  index: {},
  open: { gallery: flag },
  preview: { stop: flag },
} satisfies Record<string, ParseArgsOptionsConfig>;

const isVerb = (c: string | undefined): c is keyof typeof OPTIONS =>
  c !== undefined && Object.hasOwn(OPTIONS, c);

async function main(argv: string[]) {
  const [cmd, ...args] = argv;
  if (!isVerb(cmd)) {
    console.error(
      "usage: visuals.ts where | init | new | update | list | index | open | archive | restore | preview | settings | setup | set | learn | looks | brand | page | finish   (see the header of this file)",
    );
    process.exit(2);
  }
  const { values, positionals: rest } = parseArgs({
    args,
    options: OPTIONS[cmd] as ParseArgsOptionsConfig,
    allowPositionals: true,
    strict: true,
  });
  const flags = values as Record<string, string | boolean | undefined>;
  const files = (values as { file?: string[] }).file ?? [];
  // These three can repair a bad output folder, so they still run when it cannot be resolved.
  let root = "",
    from = "",
    bad: Error | undefined;
  try {
    ({ root, from } = resolveRoot());
  } catch (e) {
    if (!["where", "init", "set", "brand", "page"].includes(cmd)) throw e;
    bad = e as Error;
  }
  switch (cmd) {
    case "where":
      console.log(bad ? `error: ${bad.message}` : `${root}\n(from ${from})`);
      return;
    case "init":
      console.log(init(flags["output-dir"] as string | undefined));
      return;
    case "settings": {
      const { settings, setupDone } = readSettings();
      console.log(`setup: ${setupDone ? "done" : "needed"}`);
      for (const line of missing(undefined, { video: settings.video === "on" }))
        console.log(line);
      console.log(describe(settings, tokens()));
      console.log(`\n${listLearnings()}`);
      return;
    }
    case "learn": {
      if (flags.forget) forgetLearning(Number(flags.forget));
      else if (rest.length) addLearning(rest.join(" "));
      console.log(listLearnings());
      return;
    }
    case "setup": {
      saveSetup({
        look: flags.look as string | undefined,
        review: flags.review as string | undefined,
        ready: flags.ready as string | undefined,
        story: flags.story as string | undefined,
        video: flags.video as string | undefined,
      });
      const { settings } = readSettings();
      console.log(`Saved.\n${describe(settings, tokens())}`);
      for (const line of missing(undefined, { video: settings.video === "on" }))
        console.log(line);
      return;
    }
    case "set": {
      const [key, ...value] = rest;
      if (!key || !value.length)
        throw new Error("usage: set look|review|ready|story|video|output VALUE");
      setSetting(key, value.join(" "));
      const { settings } = readSettings();
      console.log(describe(settings, tokens()));
      if (key === "video")
        for (const line of missing(undefined, { video: settings.video === "on" }))
          console.log(line);
      return;
    }
    case "looks": {
      return openPath(await buildLooks(root));
    }
    case "brand": {
      const p = resolvePack();
      console.log(`${p.dir}\n(from ${p.from})`);
      return;
    }
    case "page": {
      const [dest] = rest;
      if (!dest) throw new Error("usage: page VISUAL_DIR/visual.html");
      writeFileSync(dest, visualPage({ fonts: "embed" }));
      console.log(dest);
      return;
    }
    case "finish": {
      const v = pick(root, rest);
      const dir = join(root, v.id);
      const done = await finish(dir, v, readSettings().settings);
      console.log(readyHandoff(dir, v, done, CMD).join("\n"));
      return;
    }
    case "new": {
      const [kind, ...title] = rest;
      if (kind === "video" && readSettings().settings.video !== "on")
        throw new Error(`videos are off; turn them on with ${CMD} set video on`);
      const v = create(root, kind, title.join(" "), {
        source: flags.source as string,
        mockup: !!flags.mockup,
      });
      console.log(join(root, v.id));
      console.error(`id: ${v.id}`);
      return;
    }
    case "update": {
      const [id] = rest;
      if (!id) throw new Error("usage: update ID [--status S] [--file F]...");
      const mockup = flags.mockup ? true : flags.real ? false : undefined;
      const v = update(root, id, {
        status: flags.status as Status,
        source: flags.source as string,
        files,
        mockup,
      });
      console.log(JSON.stringify(v, null, 2));
      return;
    }
    case "list": {
      const hits = find(load(root), rest, flags.kind as string);
      if (!hits.length) return console.log(`no visuals match in ${root}`);
      for (const v of hits) {
        console.log(
          `${v.created.slice(0, 10)}  ${v.kind.padEnd(5)}  ${v.status.padEnd(6)}  ${v.mockup ? "mockup " : "       "}${v.title}`,
        );
        console.log(`            ${join(root, v.id)}`);
      }
      return;
    }
    case "archive":
    case "restore": {
      const v = pick(root, rest);
      if (cmd === "archive") archive(root, v);
      else restore(root, v);
      await buildIndex(root);
      console.log(
        cmd === "archive"
          ? `archived ${v.id}; the gallery hides it. Undo: ${CMD} restore ${v.id}`
          : `restored ${v.id}; it is back in the gallery`,
      );
      return;
    }
    case "index":
      console.log(await buildIndex(root));
      return;
    case "open": {
      if (flags.gallery) return openPath(await buildIndex(root));
      if (!rest.length) {
        mkdirSync(root, { recursive: true });
        await buildIndex(root);
        return openPath(root);
      }
      return openPath(join(root, pick(root, rest).id));
    }
    case "preview": {
      if (readSettings().settings.video !== "on")
        throw new Error(`videos are off; turn them on with ${CMD} set video on`);
      const v = pick(root, rest, "video");
      const film = join(root, v.id, "film");
      if (!existsSync(join(film, "hyperframes.json")))
        throw new Error(`${v.id} has no HyperFrames project in film/`);
      const r = Bun.spawnSync([
        "npx",
        "hyperframes",
        "preview",
        film,
        // The studio opens its own tab by default; we open the URL once below.
        ...(flags.stop ? ["--stop"] : ["--no-open"]),
      ]);
      const out = r.stdout.toString() + r.stderr.toString();
      if (r.exitCode !== 0)
        throw new Error(
          `hyperframes preview failed: ${out.trim().split("\n").pop()}`,
        );
      if (flags.stop) return console.log(`stopped the studio for ${v.id}`);
      const url = /Studio\s+(http\S+)/.exec(out)?.[1];
      if (!url) return console.log(out);
      console.log(previewHandoff(v.title, url).join("\n"));
      console.error(
        `(for the agent) stop the studio later with: ${CMD} preview ${v.id} --stop`,
      );
      return openPath(url, { quiet: true });
    }
  }
}

if (import.meta.main) {
  main(Bun.argv.slice(2)).catch((e) => {
    if (e instanceof ManyMatches) {
      console.error(e.message);
      for (const v of e.matches) console.error(`  ${v.id}  ${v.title}`);
    } else console.error(`error: ${e.message}`);
    process.exit(1);
  });
}
