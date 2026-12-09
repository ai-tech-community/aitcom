/**
 * Finds web links in plain user text. Shared by the server (which link a post
 * previews) and the client (which words render as links), so both always
 * agree on what counts as a link.
 *
 * A link is either a bare web address or a labelled one written the
 * markdown way, `[label](https://…)`, as text pasted from documents and AI
 * assistants carries it. Only http(s) is recognised, so a rendered href can
 * never be `javascript:`.
 */

export type TextSegment =
  | { kind: "text"; text: string }
  | {
      kind: "link";
      /** The link as written: the bare address or the whole `[label](…)`. */
      text: string;
      href: string;
      /** The words to show for a labelled link; absent for a bare address. */
      label?: string;
    };

/**
 * `[label](address)`, or a bare address. The labelled address takes one
 * level of balanced brackets, as in `[Mars](https://…/Mars_(planet))`.
 */
const LINK_PATTERN =
  /\[([^[\]\n]+)\]\((https?:\/\/[^\s<>"'()]+(?:\([^\s<>"'()]*\)[^\s<>"'()]*)*)\)|https?:\/\/[^\s<>"']+/gi;

/**
 * Punctuation that ends up glued to a link: "see https://x.com.", and the
 * marks of a bold or italic link ("**https://x.com/a**", see post-format).
 * A real link ending in * or _ is far rarer than a formatted one.
 */
const TRAILING_PUNCTUATION = /[.,!?:;'"*_]+$/;

/**
 * Drops trailing punctuation and an unbalanced closing bracket, so
 * "(https://x.com/a)" links to /a while "https://en.wikipedia.org/wiki/A_(B)"
 * keeps its own closing bracket.
 */
function trimLink(raw: string): string {
  let link = raw;
  for (;;) {
    const before = link;
    link = link.replace(TRAILING_PUNCTUATION, "");
    for (const [open, close] of [
      ["(", ")"],
      ["[", "]"],
    ] as const) {
      if (
        link.endsWith(close) &&
        link.split(close).length > link.split(open).length
      ) {
        link = link.slice(0, -1);
      }
    }
    if (link === before) return link;
  }
}

/** A well-formed http(s) URL, or null. */
export function toHref(candidate: string): string | null {
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** The host a label names when it reads as a web address, else null. */
function labelHost(label: string): string | null {
  const bare = label.trim();
  if (/\s/.test(bare) || !/^(?:https?:\/\/)?[^/.\s]+\.[^/\s]+/i.test(bare)) {
    return null;
  }
  try {
    return new URL(/^https?:\/\//i.test(bare) ? bare : `https://${bare}`)
      .hostname;
  } catch {
    return null;
  }
}

/**
 * The words a labelled link shows. A label that reads as an address must
 * name where the link goes: `[paypal.com](https://evil.example)` shows the
 * real address instead, so a link can never pose as another site.
 */
function shownLabel(label: string, href: string): string {
  const words = label.trim();
  if (!words) return href;
  const named = labelHost(words);
  if (named === null) return words;
  const target = new URL(href).hostname;
  const strip = (host: string) => host.replace(/^www\./i, "").toLowerCase();
  return strip(named) === strip(target) ? words : href;
}

/** Splits text into plain runs and links, in order. Joining `text` restores the input. */
export function splitTextIntoLinks(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const match of text.matchAll(LINK_PATTERN)) {
    const start = match.index;
    const [whole, label, address] = match;
    const labelled = label !== undefined && address !== undefined;
    const raw = labelled ? whole : trimLink(whole);
    const href = toHref(labelled ? address : raw);
    if (!href) continue;
    if (start > cursor) {
      segments.push({ kind: "text", text: text.slice(cursor, start) });
    }
    segments.push(
      labelled
        ? { kind: "link", text: raw, href, label: shownLabel(label, href) }
        : { kind: "link", text: raw, href },
    );
    cursor = start + raw.length;
  }
  if (cursor < text.length) {
    segments.push({ kind: "text", text: text.slice(cursor) });
  }
  return segments;
}

/** The first link in the text: the one a post previews. */
export function firstLink(text: string): string | null {
  for (const segment of splitTextIntoLinks(text)) {
    if (segment.kind === "link") return segment.href;
  }
  return null;
}
