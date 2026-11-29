"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import { SlidersHorizontal } from "lucide-react";

import { HubFilterSelect } from "@/components/hub-extras/hub-filter-select";
import { HubResultCount } from "@/components/hub-extras/hub-result-count";
import { HubFilterBar } from "@/components/hub-extras/hub-filter-bar";
import styles from "./news-table-browser.module.css";
import { useHubExtras } from "@/components/hub-extras/hub-extras-frame";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useRouter } from "@/i18n/navigation";
import {
  newsTableHref,
  parseNewsTableQuery,
  type NewsTableQuery,
} from "@/lib/news/table-query";

const SEARCH_DEBOUNCE_MS = 300;

const fieldClass =
  "border-input bg-background h-9 w-full rounded-md border px-3 text-sm";

export type NewsFilterChip = {
  id: string;
  label: string;
  clearLabel: string;
  href: string;
};

type Option = { value: string; label: string };

function formText(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

function newsHrefFromAnchor(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href, "http://localhost");
  } catch {
    return null;
  }
  const path = url.pathname.replace(/^\/(en|nl|fr)(?=\/|$)/, "") || "/";
  if (path !== "/news") return null;
  return `${path}${url.search}`;
}

function NewsTableSkeleton() {
  return (
    <div className="mt-4 flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-5 shrink-0 rounded-sm" />
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="ml-auto h-4 w-24" />
        </div>
      ))}
    </div>
  );
}

export function NewsTableBrowser({
  query,
  sources,
  companies,
  writers,
  sectors = [],
  resultCount,
  resultTotal,
  loadingLabel,
  filtersLabel,
  filtersToggleLabel,
  filtersButtonLabel,
  chips,
  clearHref,
  filtered,
  clearLabel,
  applyLabel,
  labels,
  children,
}: {
  query: NewsTableQuery;
  sources: Option[];
  companies: Option[];
  writers: Option[];
  sectors?: Option[];
  resultCount: string;
  resultTotal?: number;
  loadingLabel: string;
  filtersLabel: string;
  filtersToggleLabel: string;
  filtersButtonLabel: string;
  chips: NewsFilterChip[];
  clearHref: string;
  filtered: boolean;
  clearLabel: string;
  applyLabel: string;
  labels: {
    search: string;
    searchPlaceholder: string;
    type: string;
    typeAll: string;
    typeVerified: string;
    typeRumor: string;
    source: string;
    sourceAll: string;
    company: string;
    companyAll: string;
    writer: string;
    writerAll: string;
    sector: string;
    sectorAll: string;
    sort: string;
    sortDate: string;
    sortTitle: string;
    sortSource: string;
  };
  children: ReactNode;
}) {
  const redesigned = useHubExtras();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilterCount = chips.filter((chip) => chip.id !== "q").length;
  const [search, setSearch] = useState(query.q);
  const queryRef = useRef(query);
  const timer = useRef<number | null>(null);
  queryRef.current = query;

  useEffect(() => {
    if (
      typeof document !== "undefined" &&
      document.activeElement?.id === "news-q"
    ) {
      return;
    }
    setSearch(query.q);
  }, [query.q]);

  useEffect(
    () => () => {
      if (timer.current != null) window.clearTimeout(timer.current);
    },
    [],
  );

  function go(href: string) {
    if (timer.current != null) window.clearTimeout(timer.current);
    startTransition(() => {
      router.push(href);
    });
  }

  function onSearch(value: string) {
    setSearch(value);
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      go(newsTableHref(queryRef.current, { q: value, page: 1 }));
    }, SEARCH_DEBOUNCE_MS);
  }

  const definitions = [
    {
      name: "type",
      label: labels.type,
      options: [
        { value: "all", label: labels.typeAll },
        { value: "verified", label: labels.typeVerified },
        { value: "rumor", label: labels.typeRumor },
      ],
    },
    {
      name: "source",
      label: labels.source,
      options: [{ value: "", label: labels.sourceAll }, ...sources],
    },
    {
      name: "company",
      label: labels.company,
      options: [{ value: "", label: labels.companyAll }, ...companies],
    },
    {
      name: "writer",
      label: labels.writer,
      options: [{ value: "", label: labels.writerAll }, ...writers],
    },
    {
      name: "sector",
      label: labels.sector,
      options: [{ value: "", label: labels.sectorAll }, ...sectors],
    },
  ] as const;
  const sort = {
    name: "sort",
    label: labels.sort,
    options: [
      { value: "date", label: labels.sortDate },
      { value: "title", label: labels.sortTitle },
      { value: "source", label: labels.sortSource },
    ],
  } as const;

  function changeQuery(changes: Partial<NewsTableQuery>) {
    go(newsTableHref(parseNewsTableQuery({ ...query, ...changes, page: 1 })));
  }

  function legacyField(
    field: (typeof definitions)[number] | typeof sort,
    fallback = false,
  ) {
    return (
      <NativeSelect
        key={field.name}
        id={`news-${fallback ? "fallback-" : ""}${field.name}`}
        {...field}
        value={query[field.name]}
        onChange={
          fallback
            ? undefined
            : (value) =>
                go(newsTableHref(query, { [field.name]: value, page: 1 }))
        }
      />
    );
  }

  const clearLink = filtered ? (
    <Link
      href={clearHref}
      rel="nofollow"
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm pb-2 text-sm underline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
      onClick={(event) => {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        )
          return;
        event.preventDefault();
        go(clearHref);
      }}
    >
      {clearLabel}
    </Link>
  ) : null;
  const story = query.story ? (
    <input type="hidden" name="story" value={query.story} />
  ) : null;
  const searchField = (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5 lg:min-w-56">
      <label
        htmlFor="news-q"
        className={
          redesigned
            ? "sr-only"
            : "text-muted-foreground sr-only font-mono text-xs tracking-wider uppercase lg:not-sr-only"
        }
      >
        {labels.search}
      </label>
      <Input
        id="news-q"
        type={redesigned ? "search" : undefined}
        data-hub-search={redesigned ? "" : undefined}
        name="q"
        value={search}
        placeholder={labels.searchPlaceholder}
        onChange={(event) => onSearch(event.target.value)}
      />
    </div>
  );

  return (
    <>
      {redesigned ? (
        <>
          <div className={styles.interactive}>
            <HubFilterBar
              search={
                <form
                  role="search"
                  onSubmit={(event) => {
                    event.preventDefault();
                    changeQuery({ q: search });
                  }}
                >
                  {searchField}
                </form>
              }
              sort={
                <HubFilterSelect
                  id="news-sort"
                  label={sort.label}
                  value={query.sort}
                  options={sort.options}
                  className="[&_[data-slot=select-trigger]]:w-full"
                  onChange={(value) =>
                    changeQuery({ sort: value as NewsTableQuery["sort"] })
                  }
                />
              }
              values={query}
              reset={{
                type: "all",
                source: "",
                company: "",
                writer: "",
                sector: "",
              }}
              activeCount={activeFilterCount}
              onChange={changeQuery}
              fields={(values, change) =>
                definitions.map(({ name, label, options }) => (
                  <HubFilterSelect
                    key={name}
                    id={`news-${name}`}
                    label={label}
                    options={options}
                    value={values[name]}
                    onChange={(value) => change({ [name]: value })}
                  />
                ))
              }
            />
          </div>
          <noscript>
            <form
              method="get"
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              {story}
              <div className="grid gap-1">
                <label
                  className="text-muted-foreground text-sm"
                  htmlFor="news-fallback-q"
                >
                  {labels.search}
                </label>
                <Input
                  id="news-fallback-q"
                  name="q"
                  defaultValue={query.q}
                  placeholder={labels.searchPlaceholder}
                />
              </div>
              {definitions.map((field) => legacyField(field, true))}
              {legacyField(sort, true)}
              <Button type="submit" variant="outline" className="self-end">
                {applyLabel}
              </Button>
            </form>
          </noscript>
          {filtered && <div className="mt-2">{clearLink}</div>}
        </>
      ) : (
        <form
          method="get"
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const next = parseNewsTableQuery({
              q: search,
              type: formText(data, "type"),
              source: formText(data, "source"),
              company: formText(data, "company"),
              writer: formText(data, "writer"),
              sector: formText(data, "sector"),
              sort: formText(data, "sort"),
              story: query.story,
              page: 1,
            });
            setFiltersOpen(false);
            go(newsTableHref(next));
          }}
        >
          {story}
          {searchField}
          <Button
            type="button"
            variant="outline"
            className="lg:hidden"
            aria-label={`${filtersToggleLabel}${activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}`}
            aria-expanded={filtersOpen}
            aria-controls="news-filter-fields"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            {filtersButtonLabel}
            {activeFilterCount > 0 ? (
              <span className="bg-muted rounded-full px-1.5 text-xs tabular-nums">
                {activeFilterCount}
              </span>
            ) : null}
          </Button>
          <div
            id="news-filter-fields"
            className={`${filtersOpen ? "flex" : "hidden"} border-border w-full flex-wrap items-end gap-3 border-b pb-4 lg:contents`}
          >
            {definitions.map((field) => legacyField(field))}
            {legacyField(sort)}
            <Button type="submit" variant="outline">
              {applyLabel}
            </Button>
            {clearLink}
          </div>
        </form>
      )}

      {chips.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label={filtersLabel}>
          {chips.map((chip) => (
            <li key={chip.id}>
              <Badge
                variant="outline"
                className="gap-1 px-2 py-1 font-sans text-sm font-normal"
              >
                {chip.label}
                <Link
                  href={chip.href}
                  rel="nofollow"
                  aria-label={chip.clearLabel}
                  className={`text-muted-foreground hover:text-foreground focus-visible:ring-ring -my-1 inline-flex size-5 items-center justify-center rounded-sm focus-visible:ring-2 focus-visible:outline-none ${redesigned ? "max-sm:size-11" : ""}`}
                  onClick={(event) => {
                    if (
                      event.metaKey ||
                      event.ctrlKey ||
                      event.shiftKey ||
                      event.altKey ||
                      event.button !== 0
                    ) {
                      return;
                    }
                    event.preventDefault();
                    go(chip.href);
                  }}
                >
                  <span aria-hidden="true">×</span>
                </Link>
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}

      {redesigned ? (
        resultTotal !== undefined && (
          <div className="mt-3">
            <HubResultCount count={resultTotal} />
          </div>
        )
      ) : (
        <p
          className="text-muted-foreground mt-4 font-mono text-xs"
          aria-live="polite"
          aria-atomic="true"
        >
          {resultCount}
        </p>
      )}
      <div aria-busy={pending || undefined}>
        {pending ? (
          <>
            <p className="sr-only" role="status">
              {loadingLabel}
            </p>
            <NewsTableSkeleton />
          </>
        ) : null}
        <div
          hidden={pending || undefined}
          onClick={(event) => {
            if (
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey ||
              event.button !== 0
            ) {
              return;
            }
            const anchor = (event.target as HTMLElement | null)?.closest("a");
            if (!anchor || anchor.target === "_blank") return;
            const href = anchor.getAttribute("href");
            if (!href) return;
            const next = newsHrefFromAnchor(href);
            if (!next) return;
            event.preventDefault();
            go(next);
          }}
        >
          {children}
        </div>
      </div>
    </>
  );
}

function NativeSelect({
  id,
  name,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  options: readonly Option[];
  onChange?: (value: string) => void;
}) {
  return (
    <div className="flex min-w-0 flex-[1_1_8rem] flex-col gap-1.5 lg:w-44 lg:flex-none">
      <label
        htmlFor={id}
        className="text-muted-foreground font-mono text-xs tracking-wider uppercase"
      >
        {label}
      </label>
      <select
        id={id}
        name={name}
        value={onChange ? value : undefined}
        defaultValue={onChange ? undefined : value}
        className={fieldClass}
        onChange={onChange && ((event) => onChange(event.target.value))}
      >
        {options.map((option) => (
          <option key={option.value || "all"} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
