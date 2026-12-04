/** The gallery: index.html in the output folder, one card per visual that is not archived. */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CMD } from "./config.ts";
import { fontFaceCss } from "./brand.ts";
import { html, raw, type Raw } from "./html.ts";
import { page } from "./pages.ts";
import { load, type Visual } from "./store.ts";

/** Items with " · " between them. */
const dotted = (items: Raw[]) =>
  items.flatMap((x, i) => (i ? [" · ", x] : [x]));

function card(root: string, v: Visual): Raw {
  const dir = join(root, v.id);
  const rel = (f: string) => `${v.id}/${f}`;
  const mp4 = v.files.find((f) => f.endsWith(".mp4"));
  const main = mp4 ?? v.files.find((f) => /\.(html|png)$/.test(f));
  const poster = existsSync(join(dir, "thumb.png")) ? rel("thumb.png") : "";
  // prettier-ignore
  const media =
    v.kind === "video" && mp4
      ? html`<video controls preload="none" src="${rel(mp4)}"${poster ? html` poster="${poster}"` : ""}></video>`
      : poster
        ? html`<a href="${main ? rel(main) : rel("")}"><img src="${poster}" alt=""></a>`
        : html`<a class="ph" href="${rel("")}">${v.kind}</a>`;
  const docs = ["SPEC.md", "REVIEW.md"].filter((f) => existsSync(join(dir, f)));
  const links = [
    ...(main ? [html`<a href="${rel(main)}">Open</a>`] : []),
    ...docs.map(
      (f) =>
        html`<a href="${rel(f)}">${f.replace(".md", "").toLowerCase()}</a>`,
    ),
    html`<a href="${rel("")}">folder</a>`,
  ];
  // prettier-ignore
  const film = existsSync(join(dir, "film", "hyperframes.json"))
    ? html`<p class="how">Edit in HyperFrames: <code>${CMD} preview ${v.id}</code></p>`
    : "";
  // prettier-ignore
  return html`<div class="card panel">${media}<div class="meta"><span>${v.kind}</span>${v.mockup ? html`<span class="mock">Mockup</span>` : ""}<span>${v.status}</span></div><h2>${v.title}</h2><p>${v.created.slice(0, 10)}${v.source ? ` · ${v.source}` : ""}</p><p class="links">${dotted(links)}</p>${film}</div>`;
}

export async function buildIndex(root: string): Promise<string> {
  const all = load(root);
  const visuals = all.filter((v) => v.status !== "archived");
  const hidden = all.length - visuals.length;
  // prettier-ignore
  const restore = hidden
    ? html`${hidden} archived ${hidden === 1 ? "visual is" : "visuals are"} hidden. Bring one back: <code>${CMD} restore WORDS</code>. `
    : "";
  const out = page("gallery", {
    fonts: raw(fontFaceCss({ mode: "embed" })),
    count: visuals.length,
    root,
    cards: visuals
      .map((v) => card(root, v))
      .flatMap((c, i) => (i ? ["\n", c] : [c])),
    hidden: restore,
    cmd: CMD,
  });
  mkdirSync(root, { recursive: true });
  const file = join(root, "index.html");
  writeFileSync(file, out);
  return file;
}
