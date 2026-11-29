import {
  SEARCH_GROUPS,
  type SearchResult,
} from "@/lib/communities/header-search";

export const resultKinds = [...SEARCH_GROUPS, "pages"] as const;
export type ResultKind = (typeof resultKinds)[number];
export type ResultTab = "all" | ResultKind;
export type ResultSort = "relevance" | "newest";

/** Paging can repeat an item after new records reach the first page. */
export function uniqueResults(items: SearchResult[]) {
  const seen = new Set<SearchResult["id"]>();
  return items.filter(({ id }) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function resultAuthor(item: SearchResult) {
  return item.meta?.kind === "thread" ? item.meta.author?.trim() : undefined;
}

function resultDate(item: SearchResult) {
  const date =
    item.meta && "date" in item.meta ? Date.parse(item.meta.date) : NaN;
  return Number.isFinite(date) ? date : -Infinity;
}

/** Direct title matches lead and equally relevant items keep their returned order. */
export function rankResults<T extends SearchResult>(
  items: readonly T[],
  query: string,
  sort: ResultSort,
  locale: string,
) {
  const term = query.toLocaleLowerCase(locale);
  if (!term) return items;
  const words = term.split(/\s+/);
  const ranked = items.map((item) => {
    const title = item.title.toLocaleLowerCase(locale);
    const rank =
      title === term
        ? 0
        : title.startsWith(term)
          ? 1
          : title.includes(term)
            ? 2
            : words.every((word) => title.includes(word))
              ? 3
              : 4;
    return { item, rank, date: resultDate(item) };
  });
  ranked.sort(
    (a, b) => (sort === "newest" ? b.date - a.date : 0) || a.rank - b.rank,
  );
  return ranked.map(({ item }) => item);
}
