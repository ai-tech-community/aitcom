import {
  STARTUP_CATEGORY_IDS,
  STARTUP_CATEGORY_LABELS,
  STARTUP_USES_AI_LABELS,
  STARTUPS_PAGE_SIZE,
  applyStartupDirectoryQuery,
  startupDirectoryFilterOptions,
  type StartupCategoryId,
  type StartupDirectoryQuery,
  type StartupLocale,
  type StartupPublicCard,
} from "./startups";

/** Aggregate facets for the directory filters. Not the current page of rows. */
export type StartupDirectoryCounts = {
  countries: { code: string; count: number }[];
  categories: { id: StartupCategoryId; count: number }[];
  ai: { yes: number; no: number };
  /** Companies with at least one open role. Same rule as the hiring filter. */
  hiring: number;
};

/**
 * One directory response. `items` is the current page (24) unless `scope` is
 * `map`, which is fetched separately and is not part of the initial HTML.
 */
export type StartupDirectoryListing = {
  items: StartupPublicCard[];
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  catalogTotal: number;
  filterOptions: { regions: string[]; stages: string[] };
  counts: StartupDirectoryCounts;
};

export type StartupDirectoryScope = "page" | "map";

export function startupDirectoryWindow(
  total: number,
  page: number,
  pageSize: number = STARTUPS_PAGE_SIZE,
) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const safePage = Math.min(
    Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1),
    totalPages,
  );
  return {
    page: safePage,
    totalPages,
    offset: (safePage - 1) * pageSize,
    limit: pageSize,
  };
}

/** Categories whose English or locale label contains the search needle. */
export function startupSearchCategoryIds(
  needle: string,
  locale: StartupLocale,
): StartupCategoryId[] {
  const query = needle.trim().toLowerCase();
  if (!query) return [];
  return STARTUP_CATEGORY_IDS.filter((id) => {
    const labels = STARTUP_CATEGORY_LABELS[id];
    return (
      labels[locale].toLowerCase().includes(query) ||
      labels.en.toLowerCase().includes(query)
    );
  });
}

/** True when the needle is contained in a Uses AI label. */
export function startupSearchMatchesUsesAiLabel(
  needle: string,
  locale: StartupLocale,
): boolean {
  const query = needle.trim().toLowerCase();
  if (!query) return false;
  return (
    STARTUP_USES_AI_LABELS[locale].toLowerCase().includes(query) ||
    STARTUP_USES_AI_LABELS.en.toLowerCase().includes(query)
  );
}

/** LIKE pattern for a substring search. Escapes `\`, `%`, and `_`. */
export function startupLikeContains(needle: string): string {
  return `%${needle.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export function startupDirectoryCounts(
  cards: readonly StartupPublicCard[],
): StartupDirectoryCounts {
  const countries = new Map<string, number>();
  const categories = new Map<StartupCategoryId, number>();
  for (const id of STARTUP_CATEGORY_IDS) categories.set(id, 0);
  let aiYes = 0;
  let aiNo = 0;
  let hiring = 0;
  for (const card of cards) {
    categories.set(card.category, (categories.get(card.category) ?? 0) + 1);
    if (card.country) {
      countries.set(card.country, (countries.get(card.country) ?? 0) + 1);
    }
    if (card.usesAi === true) aiYes += 1;
    else if (card.usesAi === false) aiNo += 1;
    if (card.openRoleCount > 0) hiring += 1;
  }
  return {
    countries: [...countries.entries()]
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
    categories: STARTUP_CATEGORY_IDS.map((id) => ({
      id,
      count: categories.get(id) ?? 0,
    })),
    ai: { yes: aiYes, no: aiNo },
    hiring,
  };
}

export function emptyStartupDirectoryListing(): StartupDirectoryListing {
  return {
    items: [],
    page: 1,
    totalPages: 1,
    total: 0,
    pageSize: STARTUPS_PAGE_SIZE,
    catalogTotal: 0,
    filterOptions: { regions: [], stages: [] },
    counts: {
      countries: [],
      categories: STARTUP_CATEGORY_IDS.map((id) => ({ id, count: 0 })),
      ai: { yes: 0, no: 0 },
      hiring: 0,
    },
  };
}

/**
 * The directory page contract: filter and sort the same way the client used
 * to, then keep only the current page. Filter options and counts stay on the
 * whole catalog so the controls do not shrink to the visible rows.
 */
export function buildStartupDirectoryPage(
  cards: readonly StartupPublicCard[],
  query: StartupDirectoryQuery,
  locale: StartupLocale,
  scope: StartupDirectoryScope = "page",
): StartupDirectoryListing {
  const filtered = applyStartupDirectoryQuery(cards, query, locale);
  const window = startupDirectoryWindow(filtered.length, query.page);
  const items =
    scope === "map"
      ? filtered
      : filtered.slice(window.offset, window.offset + window.limit);
  return {
    items,
    page: scope === "map" ? 1 : window.page,
    totalPages: scope === "map" ? 1 : window.totalPages,
    total: filtered.length,
    pageSize: STARTUPS_PAGE_SIZE,
    catalogTotal: cards.length,
    filterOptions: startupDirectoryFilterOptions(cards),
    counts: startupDirectoryCounts(cards),
  };
}
