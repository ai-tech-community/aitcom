"use client";

import type { AppLocale } from "@/i18n/messages";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Globe, Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { usePathname, useRouter } from "@/i18n/navigation";
import { HubSortSelect } from "@/components/hub-extras/hub-filter-select";
import { HubResultCount } from "@/components/hub-extras/hub-result-count";
import { HubFilterBar } from "@/components/hub-extras/hub-filter-bar";
import {
  hubFilterChips,
  type HubFilterField,
} from "@/components/hub-extras/hub-filter-chips";
import { useHubExtras } from "@/components/hub-extras/hub-extras-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FilterSelect } from "@/components/investigations/startups-filter-select";
import { buildStartupJobsPath } from "@/lib/investigations/startups";
import { hasStartupJobsSearch } from "@/lib/investigations/startup-jobs-search";
import {
  STARTUP_JOBS_REMOTE,
  STARTUP_JOBS_SORTS,
  STARTUP_WORK_TYPE_LABELS,
  parseStartupJobsQuery,
  startupJobsSortForSearch,
  type StartupJobsQuery,
  type StartupJobsSort,
  type StartupWorkType,
} from "@/lib/investigations/startup-roles";
import { cn } from "@/lib/utils";

/**
 * Title words to start a search from. They are search terms, not a
 * classification: a chip only fills the search box.
 */
const QUICK_SEARCHES = ["Engineer", "Research", "Sales", "Design", "Product"];

/**
 * Wait after the last keystroke before asking the server for results. The
 * box itself updates at once; only the URL (and so the search) waits.
 */
const SEARCH_DEBOUNCE_MS = 300;

export type StartupsJobsFiltersLabels = {
  search: string;
  company: string;
  companyAll: string;
  location: string;
  locationAll: string;
  locationRemote: string;
  workType: string;
  workTypeAll: string;
  ai: string;
  aiAll: string;
  aiYes: string;
  aiNo: string;
  sortMatch: string;
  sortRole: string;
  sortCompany: string;
  sortLocation: string;
  filters: string;
  remoteToggle: string;
  tryLabel: string;
  results: string;
  clear: string;
};

export function StartupsJobsFilters({
  query,
  locale,
  companies,
  locations,
  workTypes,
  labels,
  aside,
  totals,
}: {
  query: StartupJobsQuery;
  locale: AppLocale;
  companies: { slug: string; name: string }[];
  locations: string[];
  workTypes: StartupWorkType[];
  labels: StartupsJobsFiltersLabels;
  /** Extra result-bar action, e.g. Follow this search. */
  aside?: ReactNode;
  totals?: { roles: number; companies: number };
}) {
  const redesigned = useHubExtras();
  const slim = useTranslations("redesign.hubSlim");
  const router = useRouter();
  const pathname = usePathname();
  const ai = query.ai ?? "all";
  const activeFilters = [
    query.company,
    query.location,
    query.workType,
    ai !== "all" ? ai : "",
  ].filter(Boolean).length;
  const resetFilters = {
    company: "",
    location: "",
    workType: "",
    ai: "all",
  } satisfies Partial<StartupJobsQuery>;
  const [filtersOpen, setFiltersOpen] = useState(activeFilters > 0);
  const remoteOn = query.location === STARTUP_JOBS_REMOTE;
  const [, startTransition] = useTransition();
  // What the user typed. The URL (`query.q`) catches up after the debounce.
  const [searchDraft, setSearchDraft] = useState(query.q);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cancelPendingSearch() {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = null;
  }

  // Back/forward, a quick-search chip or Clear changes the URL: show it. The
  // URL holds the trimmed text, so keep the draft when only spacing differs,
  // or a space typed before the next word would vanish.
  useEffect(() => {
    if (searchTimer.current) return;
    setSearchDraft((draft) => (draft.trim() === query.q ? draft : query.q));
  }, [query.q]);

  useEffect(() => cancelPendingSearch, []);

  function onSearchChange(value: string) {
    setSearchDraft(value);
    cancelPendingSearch();
    searchTimer.current = setTimeout(() => {
      searchTimer.current = null;
      replaceQuery({ q: value });
    }, SEARCH_DEBOUNCE_MS);
  }

  function replaceQuery(next: Partial<StartupJobsQuery>) {
    const filterChanged =
      next.q !== undefined ||
      next.company !== undefined ||
      next.location !== undefined ||
      next.workType !== undefined ||
      next.ai !== undefined ||
      next.sort !== undefined;
    // The draft goes into this URL, so a pending search is now redundant;
    // left running, it would replace this URL with the older one.
    cancelPendingSearch();
    if (next.q !== undefined) setSearchDraft(next.q);
    // A filter picked mid-typing keeps what is already in the box.
    const q = next.q ?? searchDraft;
    const merged = parseStartupJobsQuery({
      ...query,
      q,
      sort: startupJobsSortForSearch(query, q),
      ...next,
      page: next.page ?? (filterChanged ? 1 : query.page),
    });
    const path = buildStartupJobsPath(merged);
    const qs = path.includes("?") ? path.slice(path.indexOf("?") + 1) : "";
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  // Best match only means something while searching.
  const sortOptions = STARTUP_JOBS_SORTS.filter(
    (id) => id !== "match" || hasStartupJobsSearch(query.q),
  );
  const sortLabel: Record<StartupJobsSort, string> = {
    match: labels.sortMatch,
    role: labels.sortRole,
    company: labels.sortCompany,
    location: labels.sortLocation,
  };

  const remote = (
    remoteOn: boolean,
    change: (changes: Partial<StartupJobsQuery>) => void,
  ) => (
    <Button
      type="button"
      variant="outline"
      aria-pressed={remoteOn}
      data-jobs-remote=""
      onClick={() => change({ location: remoteOn ? "" : STARTUP_JOBS_REMOTE })}
      className={cn(
        redesigned &&
          "justify-self-start shadow-none max-sm:col-span-2 max-sm:min-h-11",
        remoteOn &&
          "border-foreground bg-foreground text-background hover:bg-foreground/90 hover:text-background",
      )}
    >
      <Globe aria-hidden="true" />
      {labels.remoteToggle}
    </Button>
  );

  const filters: HubFilterField<StartupJobsQuery>[] = [
    {
      name: "company",
      id: "jobs-company",
      label: labels.company,
      allLabel: labels.companyAll,
      options: companies.map((company) => ({
        value: company.slug,
        label: company.name,
      })),
      change: (company) => ({ company: company === "all" ? "" : company }),
    },
    {
      name: "location",
      id: "jobs-location",
      label: labels.location,
      allLabel: labels.locationAll,
      options: [
        { value: STARTUP_JOBS_REMOTE, label: labels.locationRemote },
        ...locations.map((location) => ({ value: location, label: location })),
      ],
      change: (location) => ({ location: location === "all" ? "" : location }),
    },
    {
      name: "workType",
      id: "jobs-work-type",
      label: labels.workType,
      allLabel: labels.workTypeAll,
      options: workTypes.map((id) => ({
        value: id,
        label: STARTUP_WORK_TYPE_LABELS[id][locale],
      })),
      change: (workType) => ({ workType: workType === "all" ? "" : workType }),
    },
    {
      name: "ai",
      id: "jobs-ai",
      label: labels.ai,
      allLabel: labels.aiAll,
      options: [
        { value: "yes", label: labels.aiYes },
        { value: "no", label: labels.aiNo },
      ],
      change: (value) => ({
        ai: value === "yes" || value === "no" ? value : "all",
      }),
    },
  ];
  const filterFields = (
    values: StartupJobsQuery,
    change: (changes: Partial<StartupJobsQuery>) => void,
  ) => (
    <>
      {filters.map(({ name, id, label, allLabel, options, change: update }) => (
        <FilterSelect
          key={id}
          id={id}
          label={label}
          allLabel={allLabel}
          value={values[name]?.length ? values[name] : "all"}
          options={options}
          onChange={(value) => change(update(value))}
        />
      ))}
      {redesigned
        ? remote(values.location === STARTUP_JOBS_REMOTE, change)
        : null}
    </>
  );
  const chips = redesigned ? hubFilterChips(query, filters) : [];
  if (redesigned && query.q) {
    chips.unshift({
      id: "jobs-search",
      label: slim("searchFilter"),
      value: query.q,
      clear: { q: "" },
    });
  }

  const searchField = (
    <div
      data-hub-list-search={redesigned ? "" : undefined}
      className="relative min-w-0 flex-1"
    >
      <Label htmlFor="jobs-search" className="sr-only">
        {labels.search}
      </Label>
      <Search
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
      />
      <Input
        data-hub-search={redesigned ? "" : undefined}
        id="jobs-search"
        type="search"
        value={searchDraft}
        placeholder={labels.search}
        onChange={(event) => onSearchChange(event.target.value)}
        className="pl-9"
      />
    </div>
  );
  const sortField = (
    <HubSortSelect
      value={query.sort}
      options={sortOptions.map((value) => ({
        value,
        label: sortLabel[value],
      }))}
      className="[&_[data-slot=select-trigger]]:w-full"
      onChange={(value) => replaceQuery({ sort: value as StartupJobsSort })}
    />
  );
  return (
    <div className={cn("flex flex-col", redesigned ? "gap-3" : "gap-4")}>
      {redesigned ? (
        <HubFilterBar
          search={searchField}
          sort={sortField}
          values={query}
          reset={resetFilters}
          activeCount={activeFilters}
          searchActive={Boolean(query.q)}
          chips={chips}
          onChange={replaceQuery}
          fields={filterFields}
        />
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {searchField}
          <div className="flex items-center gap-2">
            {remote(remoteOn, replaceQuery)}
            <Button
              type="button"
              variant="outline"
              className="md:hidden"
              aria-expanded={filtersOpen}
              aria-controls="jobs-filters"
              onClick={() => setFiltersOpen((open) => !open)}
            >
              <SlidersHorizontal aria-hidden="true" />
              <span className="max-sm:sr-only">{labels.filters}</span>
              {activeFilters > 0 ? (
                <span className="bg-foreground text-background rounded-full px-1.5 font-mono text-xs tabular-nums">
                  {activeFilters}
                </span>
              ) : null}
            </Button>
            <>
              <Label htmlFor="jobs-sort" className="sr-only">
                {labels.sortCompany}
              </Label>
              <Select
                value={query.sort}
                onValueChange={(value) =>
                  replaceQuery({ sort: value as StartupJobsSort })
                }
              >
                <SelectTrigger
                  id="jobs-sort"
                  className="min-w-0 flex-1 sm:w-44 sm:flex-none"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {sortOptions.map((id) => (
                      <SelectItem key={id} value={id}>
                        {sortLabel[id]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </>
          </div>
        </div>
      )}

      {searchDraft.trim() ? null : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-xs">
            {labels.tryLabel}
          </span>
          {QUICK_SEARCHES.map((term) => (
            <button
              key={term}
              type="button"
              data-jobs-quick-search={term}
              onClick={() => replaceQuery({ q: term })}
              className="border-border hover:bg-muted/60 focus-visible:ring-ring/50 rounded-full border px-2.5 py-0.5 text-xs transition-colors outline-none focus-visible:ring-[3px]"
            >
              {term}
            </button>
          ))}
        </div>
      )}

      {!redesigned ? (
        <div
          id="jobs-filters"
          className={cn(
            "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4",
            !filtersOpen && "max-md:hidden",
          )}
        >
          {filterFields(query, replaceQuery)}
        </div>
      ) : null}

      <div
        data-jobs-results=""
        className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2"
      >
        {redesigned && totals ? (
          <HubResultCount {...totals} />
        ) : (
          <p
            aria-live="polite"
            className={cn(
              "text-muted-foreground font-mono text-xs font-medium tabular-nums",
              !redesigned && "tracking-wider uppercase",
            )}
          >
            {labels.results}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {aside}
          {activeFilters > 0 || searchDraft.trim() ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                replaceQuery({
                  q: "",
                  ...resetFilters,
                })
              }
            >
              <X aria-hidden="true" />
              {labels.clear}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
