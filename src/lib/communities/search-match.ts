export function searchMatchPattern(query: string): RegExp | null {
  const terms = [...new Set(query.trim().split(/\s+/).filter(Boolean))]
    .sort((a, b) => b.length - a.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return terms.length ? new RegExp(terms.join("|"), "giu") : null;
}

/** Use a complete matching sentence when possible, clipping only its end. */
export function matchingExcerpt(text: string, query: string, max = 142) {
  const normalized = text.replace(/\s+/g, " ").trim();
  const pattern = searchMatchPattern(query);
  const match = pattern?.exec(normalized);
  const at = match?.index ?? 0;
  const sentence =
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter(undefined, { granularity: "sentence" })
          .segment(normalized)
          .containing(at)
      : undefined;
  const sentenceStart = sentence?.index ?? 0;
  // A long run-on sentence needs a nearer word boundary to keep the hit visible.
  const offset =
    (sentence?.segment.length ?? normalized.length) <= max
      ? sentenceStart
      : Math.max(sentenceStart, at - Math.floor(max / 3));
  const start =
    offset === sentenceStart
      ? offset
      : Math.max(sentenceStart, normalized.lastIndexOf(" ", offset - 1) + 1);
  const end = sentenceStart + (sentence?.segment.length ?? normalized.length);
  const remaining = normalized.slice(start, end).trim();
  if (remaining.length <= max) return remaining;
  const matchEnd = at - start + (match?.[0].length ?? 0);
  const endAt = remaining.lastIndexOf(" ", max);
  return `${remaining.slice(0, endAt >= Math.max(1, matchEnd) ? endAt : Math.max(max, matchEnd))}…`;
}
