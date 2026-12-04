/** Small helpers for the pages the skill builds: escaping, file URLs, an html tag. */
import { pathToFileURL } from "node:url";

export const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

/** A file:// URL for a local path. Encodes #, ? and spaces, so the URL points at the file. */
export const fileUrl = (p: string) => pathToFileURL(p).href;

/** Markup that html`` inserts as it is. Make one with raw() or html``. */
export class Raw {
  constructor(readonly value: string) {}
  toString() {
    return this.value;
  }
}

/** Marks a trusted string as markup, so html`` does not escape it. */
export const raw = (s: string) => new Raw(s);

type Part = Raw | string | number | boolean | null | undefined | Part[];

const part = (v: Part): string =>
  v instanceof Raw
    ? v.value
    : Array.isArray(v)
      ? v.map(part).join("")
      : v === null || v === undefined || v === false
        ? ""
        : esc(String(v));

/** A template tag that escapes every interpolation, except Raw values and nested html``. */
export function html(strings: TemplateStringsArray, ...values: Part[]): Raw {
  let out = strings[0];
  values.forEach((v, i) => (out += part(v) + strings[i + 1]));
  return new Raw(out);
}

/**
 * Fills the {{slot}} markers of a page template. Strings are escaped, Raw values go in as they
 * are. Throws on a marker with no value and on a value with no marker.
 */
export function renderPage(template: string, slots: Record<string, Part>) {
  const used = new Set<string>();
  const out = template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    if (!Object.hasOwn(slots, name))
      throw new Error(`page slot {{${name}}} has no value`);
    used.add(name);
    return part(slots[name]);
  });
  const unknown = Object.keys(slots).filter((k) => !used.has(k));
  if (unknown.length)
    throw new Error(`page has no slot for: ${unknown.join(", ")}`);
  return out;
}
