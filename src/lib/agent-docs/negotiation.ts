type Range = { type: string; q: number };

function parseAccept(header: string): Range[] {
  return header.split(",").map((part) => {
    const [type = "", ...params] = part
      .trim()
      .toLowerCase()
      .split(/\s*;\s*/);
    const q = params.find((param) => param.startsWith("q="))?.slice(2);
    const value = q === undefined ? 1 : Number(q);
    return { type, q: Number.isFinite(value) ? value : 0 };
  });
}

/**
 * True when the client names markdown and does not rank HTML above it.
 * Wildcards never select markdown, so browsers and plain `curl` get HTML.
 */
export function prefersMarkdown(accept: string | null): boolean {
  if (!accept) return false;
  const ranges = parseAccept(accept);
  const quality = (type: string) =>
    Math.max(0, ...ranges.filter((r) => r.type === type).map((r) => r.q));
  const markdown = quality("text/markdown");
  return markdown > 0 && markdown >= quality("text/html");
}
