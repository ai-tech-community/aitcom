"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import type { SearchGroup } from "@/lib/communities/header-search";
import type { ResultSort, ResultTab } from "./search-results";

export type ResultCount = { count: number; more?: boolean };
export type ResultsView = { tab: ResultTab; sort: ResultSort; author: string };

export const initialResultsView: ResultsView = {
  tab: "all",
  sort: "relevance",
  author: "",
};

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="text-muted-foreground flex min-w-0 flex-1 items-center gap-2 text-xs font-medium sm:flex-initial">
      <span>{label}</span>
      <span className="relative min-w-0 flex-1">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="border-input bg-background text-foreground focus-visible:ring-ring min-h-11 w-full min-w-0 appearance-none truncate rounded-md border ps-2 pe-7 text-sm focus-visible:ring-2 focus-visible:outline-none sm:min-h-9 sm:w-auto sm:max-w-52"
        >
          {children}
        </select>
        <ChevronDown
          className="text-muted-foreground pointer-events-none absolute end-2 top-1/2 size-3.5 -translate-y-1/2"
          aria-hidden
        />
      </span>
    </label>
  );
}

export function SearchResultsControls({
  expanded,
  counts,
  kinds,
  authors,
  view,
  onChange,
  children,
}: {
  expanded: boolean;
  counts: Record<ResultTab, ResultCount>;
  kinds: SearchGroup[];
  authors: string[];
  view: ResultsView;
  onChange: (view: ResultsView) => void;
  children: ReactNode;
}) {
  const t = useTranslations("redesign.notificationsSearch.search");
  const tabs = ["all", ...kinds, "pages"] as const;

  return (
    <Tabs
      value={view.tab}
      onValueChange={(value) =>
        onChange({
          ...view,
          tab: value as ResultTab,
          author: value === "all" || value === "threads" ? view.author : "",
        })
      }
      className="min-h-0 flex-1 gap-0"
    >
      {expanded && (
        <div
          className="border-border shrink-0 border-t"
          onKeyDown={(event) => {
            if (event.key !== "Escape") event.stopPropagation();
          }}
        >
          <TabsList
            variant="line"
            aria-label={t("resultKinds")}
            className="border-border grid w-full grid-cols-3 justify-start gap-x-0.5 border-b px-4 py-0 group-data-[orientation=horizontal]/tabs:h-auto sm:flex sm:px-5"
          >
            {tabs.map((tab) => (
              <TabsTrigger
                key={tab}
                value={tab}
                className="text-muted-foreground h-11 flex-none justify-start rounded-none border-b-2 px-2 text-xs after:hidden focus-visible:ring-inset data-[state=active]:border-b-current motion-reduce:transition-none sm:justify-center sm:px-3 sm:text-sm"
              >
                {t(tab)}{" "}
                <span className="text-muted-foreground font-mono text-xs tabular-nums">
                  {counts[tab].count}
                  {counts[tab].more && "+"}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex min-h-13 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-1 sm:px-5">
            <FilterSelect
              label={t("sort")}
              value={view.sort}
              onChange={(sort) =>
                onChange({ ...view, sort: sort as ResultSort })
              }
            >
              <option value="relevance">{t("relevance")}</option>
              <option value="newest">{t("newest")}</option>
            </FilterSelect>
            {authors.length > 0 && (
              <FilterSelect
                label={t("author")}
                value={view.author}
                onChange={(author) => onChange({ ...view, author })}
              >
                <option value="">{t("allAuthors")}</option>
                {authors.map((author) => (
                  <option key={author} value={author} dir="auto">
                    {author}
                  </option>
                ))}
              </FilterSelect>
            )}
          </div>
        </div>
      )}
      {expanded ? (
        <TabsContent value={view.tab} className="flex min-h-0 flex-col">
          {children}
        </TabsContent>
      ) : (
        children
      )}
    </Tabs>
  );
}
