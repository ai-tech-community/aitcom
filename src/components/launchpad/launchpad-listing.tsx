"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Search, Plus, Rocket, ArrowLeft, ArrowRight } from "lucide-react";
import { api } from "@/trpc/react";
import { authClient } from "@/server/better-auth/client";
import { usePageDocumentAuthUser } from "@/components/auth/session-provider";
import { documentAuthUser } from "@/server/better-auth/hub-session";
import { Link } from "@/i18n/navigation";
import {
  ExtraEmpty,
  ExtraHeading,
  extraTarget,
} from "@/components/communities/extras/extra-page";
import { LaunchpadEmptyPreview } from "@/components/communities/extras/extra-empty-previews";
import { useExtraPrimaryVariant } from "@/components/communities/extras/extra-action-context";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import {
  HubExtrasFrame,
  HubExtrasHeading,
  useHubExtras,
} from "@/components/hub-extras/hub-extras-frame";
import { HubFilterSelect } from "@/components/hub-extras/hub-filter-select";
import { useHubFilterDisclosure } from "@/components/hub-extras/hub-list-controls";
import { HubResultCount } from "@/components/hub-extras/hub-result-count";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { LaunchpadCard } from "./launchpad-card";

type Sort = "newest" | "mostVoted" | "recentlyUpdated" | "trending";
type Stage = "all" | "idea" | "prototype" | "mvp" | "launched";

const DEBOUNCE_MS = 300;
const PAGE_SIZE = 20;

export function LaunchpadListing({
  inCommunity = false,
}: { inCommunity?: boolean } = {}) {
  const communityRedesign = inCommunity && isOpenCommunitiesEnabled();
  const hubShell = useHubExtras();
  const hubRedesign = !inCommunity && hubShell;
  const redesigned = communityRedesign || hubRedesign;
  const primary = useExtraPrimaryVariant();
  const extra = useTranslations("redesign.communityExtras");
  const t = useTranslations("launchpad");
  const copy = useTranslations("redesign.hubExtras.launchpad");
  const { data: session } = authClient.useSession();
  const pageUser = usePageDocumentAuthUser();
  const signedIn = communityRedesign
    ? !!documentAuthUser(null, pageUser, session?.user)
    : !!session?.user;

  const [sort, setSort] = useState<Sort>("newest");
  const [stage, setStage] = useState<Stage>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce search input
  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(value);
      setPage(1);
    }, DEBOUNCE_MS);
  }, []);

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleSortChange = useCallback((s: Sort) => {
    setSort(s);
    setPage(1);
  }, []);

  const handleStageChange = useCallback((s: Stage) => {
    setStage(s);
    setPage(1);
  }, []);

  const { data, isLoading, isError, refetch } = api.launchpad.list.useQuery({
    sort,
    stage,
    search: debouncedSearch || undefined,
    limit: PAGE_SIZE,
    page,
  });

  const projects = data?.projects ?? [];
  const hasNextPage = data?.hasNextPage ?? false;
  const isEmpty = !isLoading && projects.length === 0;

  const grid = "grid grid-cols-1 gap-4 @xl:grid-cols-2 @4xl:grid-cols-3";
  const filtered = stage !== "all" || debouncedSearch !== "";
  const hasFilters = !!search || stage !== "all";
  const resultTotal = data?.totalDocs;
  const disclosure = useHubFilterDisclosure({
    count: resultTotal,
    active: hasFilters,
    activeCount: Number(stage !== "all"),
  });

  const submitInEmpty = isEmpty && !filtered && !isError;
  const clearFilters = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setSearch("");
    setDebouncedSearch("");
    handleStageChange("all");
  };
  const projectAction = (
    <Button asChild variant={primary} className={extraTarget}>
      <Link href="/launchpad/new">
        <Plus aria-hidden="true" />
        {t("submitProject")}
      </Link>
    </Button>
  );
  const selectClass =
    "border-input bg-background text-foreground focus-visible:ring-ring/50 min-h-11 max-w-full rounded-md border px-2.5 text-sm outline-none focus-visible:ring-[3px] sm:min-h-9";
  const hubSubmit = (
    <Button asChild>
      <Link href="/launchpad/new">
        <Plus aria-hidden="true" />
        {copy("submitTitle")}
      </Link>
    </Button>
  );
  const searchField = (
    <div
      data-hub-list-search={hubRedesign ? "" : undefined}
      className="relative flex-1"
    >
      <Search
        aria-hidden="true"
        className="text-muted-foreground absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
      />
      <input
        data-hub-search={hubRedesign ? "" : undefined}
        type="search"
        value={search}
        onChange={(e) => handleSearchChange(e.target.value)}
        aria-label={copy("search")}
        placeholder={copy("search")}
        className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-ring w-full rounded-md border py-2 pr-3 pl-9 text-sm focus:ring-1 focus:outline-none"
      />
    </div>
  );
  const Frame = hubRedesign ? HubExtrasFrame : "div";
  return (
    <Frame
      className={
        communityRedesign
          ? "max-w-community @container mx-auto w-full min-w-0 space-y-6 sm:space-y-8"
          : "@container mx-auto max-w-6xl px-6 py-12 sm:px-12"
      }
    >
      {/* Header */}
      {hubRedesign ? (
        <HubExtrasHeading
          title={t("title")}
          description={t("subtitle")}
          actions={signedIn ? hubSubmit : undefined}
        />
      ) : communityRedesign ? (
        <ExtraHeading
          title={t("title")}
          description={extra("launchpad.description")}
          action={signedIn && !submitInEmpty ? projectAction : undefined}
        />
      ) : (
        <div className="mb-8">
          <h1 className="font-community-heading text-foreground text-2xl font-semibold tracking-tight">
            {t("title")}
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-xs tracking-wider">
            {t("subtitle")}
          </p>
        </div>
      )}

      {/* Search + Submit */}
      {!redesigned && (
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="text-muted-foreground absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder={t("form.titlePlaceholder")}
              className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-ring w-full rounded-md border py-2 pr-3 pl-9 font-mono text-xs focus:ring-1 focus:outline-none"
            />
          </div>
          {session?.user && (
            <Link
              href="/launchpad/new"
              className="bg-foreground text-background hover:bg-foreground/90 flex shrink-0 items-center gap-1.5 rounded-md px-4 py-2 font-mono text-xs font-semibold tracking-widest uppercase transition-colors"
            >
              <Plus className="h-3 w-3" />
              {t("submitProject")}
            </Link>
          )}
        </div>
      )}

      {/* Sort + Stage filters */}
      {hubRedesign ? (
        <div
          data-hub-list-row=""
          className="border-border mb-3 flex flex-wrap items-center gap-3 border-b pb-3"
        >
          {searchField}
          <HubFilterSelect
            label={copy("sort")}
            value={sort}
            onChange={(next) => handleSortChange(next as Sort)}
            options={(
              ["newest", "mostVoted", "recentlyUpdated", "trending"] as const
            ).map((value) => ({
              value,
              label:
                value === "mostVoted" || value === "recentlyUpdated"
                  ? copy(value)
                  : t(`sort.${value}`),
            }))}
          />
          {disclosure.trigger}
          <div id={disclosure.panelId} className={disclosure.panelVisibility}>
            <HubFilterSelect
              label={copy("stage")}
              value={stage}
              onChange={(next) => handleStageChange(next as Stage)}
              options={[
                { value: "all", label: copy("allStages") },
                ...(["idea", "prototype", "mvp", "launched"] as const).map(
                  (value) => ({ value, label: t(`stage.${value}`) }),
                ),
              ]}
            />
          </div>
        </div>
      ) : (
        <div
          className={
            communityRedesign
              ? "flex min-w-0 flex-wrap items-end gap-3"
              : "border-border mb-5 flex flex-wrap items-center gap-3 border-b pb-3"
          }
        >
          {communityRedesign && (
            <div className="min-w-0 grow basis-full sm:basis-48">
              <label
                htmlFor="community-project-search"
                className="mb-1.5 block text-sm font-medium"
              >
                {extra("launchpad.search")}
              </label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                />
                <input
                  id="community-project-search"
                  type="search"
                  value={search}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  placeholder={extra("launchpad.searchPlaceholder")}
                  className={`${selectClass} w-full pl-9`}
                />
              </div>
            </div>
          )}
          <div
            className={
              communityRedesign
                ? "grid max-w-full min-w-0 gap-1.5"
                : "flex items-center gap-2"
            }
          >
            {communityRedesign ? (
              <label
                htmlFor="community-project-sort"
                className="text-sm font-medium"
              >
                {extra("sort")}
              </label>
            ) : (
              <span className="text-muted-foreground font-mono text-xs tracking-widest uppercase">
                Sort:
              </span>
            )}
            <select
              id={communityRedesign ? "community-project-sort" : undefined}
              value={sort}
              onChange={(e) => handleSortChange(e.target.value as Sort)}
              className={
                communityRedesign
                  ? selectClass
                  : "border-border bg-background text-muted-foreground focus:border-ring focus:ring-ring rounded border px-2 py-1 font-mono text-xs focus:ring-1 focus:outline-none"
              }
            >
              <option value="newest">{t("sort.newest")}</option>
              <option value="mostVoted">{t("sort.mostVoted")}</option>
              <option value="recentlyUpdated">
                {t("sort.recentlyUpdated")}
              </option>
              <option value="trending">{t("sort.trending")}</option>
            </select>
          </div>
          <div
            className={
              communityRedesign
                ? "grid max-w-full min-w-0 gap-1.5"
                : "flex items-center gap-2"
            }
          >
            {communityRedesign && (
              <label
                htmlFor="community-project-stage"
                className="text-sm font-medium"
              >
                {extra("launchpad.stage")}
              </label>
            )}
            <select
              id={communityRedesign ? "community-project-stage" : undefined}
              value={stage}
              onChange={(e) => handleStageChange(e.target.value as Stage)}
              className={
                communityRedesign
                  ? selectClass
                  : "border-border bg-background text-muted-foreground focus:border-ring focus:ring-ring rounded border px-2 py-1 font-mono text-xs focus:ring-1 focus:outline-none"
              }
            >
              <option value="all">{t("filter.allStages")}</option>
              <option value="idea">{t("stage.idea")}</option>
              <option value="prototype">{t("stage.prototype")}</option>
              <option value="mvp">{t("stage.mvp")}</option>
              <option value="launched">{t("stage.launched")}</option>
            </select>
          </div>
        </div>
      )}

      {hubRedesign && !isLoading && !isError && resultTotal !== undefined ? (
        <div className="mb-4">
          <HubResultCount count={resultTotal} />
        </div>
      ) : null}

      {/* Grid / Loading / Error / Empty */}
      {isLoading ? (
        <div
          className={grid}
          role={redesigned ? "status" : undefined}
          aria-label={redesigned ? extra("loading") : undefined}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-lg" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : isEmpty && communityRedesign ? (
        <ExtraEmpty
          icon={<Rocket />}
          title={extra(
            filtered ? "launchpad.filteredTitle" : "launchpad.emptyTitle",
          )}
          description={extra(
            filtered
              ? "launchpad.filtered"
              : signedIn
                ? "launchpad.emptySignedIn"
                : "launchpad.empty",
          )}
          action={
            filtered ? (
              <Button variant="outline" onClick={clearFilters}>
                {extra("launchpad.clear")}
              </Button>
            ) : signedIn ? (
              projectAction
            ) : undefined
          }
          preview={<LaunchpadEmptyPreview />}
        />
      ) : isEmpty && hubRedesign ? (
        <EmptyState
          icon={<Rocket />}
          title={t("noProjects")}
          description={copy(hasFilters ? "noMatches" : "empty")}
          action={
            hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                {copy("clear")}
              </Button>
            ) : !session?.user ? (
              <Button variant="outline" asChild>
                <Link href="/auth/signin">{copy("signIn")}</Link>
              </Button>
            ) : (
              <Button variant="outline" asChild>
                <Link href="/launchpad/new">{copy("submitTitle")}</Link>
              </Button>
            )
          }
        />
      ) : isEmpty ? (
        <p className="text-muted-foreground py-12 text-center font-mono text-xs">
          {t("noProjects")}
        </p>
      ) : (
        <div className={grid}>
          {projects.map((project, i) => (
            <LaunchpadCard
              key={project.id}
              project={project}
              index={i}
              redesign={communityRedesign}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!isLoading && (page > 1 || hasNextPage) && (
        <div className="mt-6 flex items-center justify-center gap-3">
          {page > 1 &&
            (redesigned ? (
              <Button
                variant="outline"
                className={extraTarget}
                onClick={() => setPage((p) => p - 1)}
              >
                <ArrowLeft aria-hidden="true" />{" "}
                {hubRedesign ? copy("previous") : extra("previous")}
              </Button>
            ) : (
              <button
                onClick={() => setPage((p) => p - 1)}
                className="border-border text-muted-foreground hover:border-border hover:bg-accent rounded-md border px-6 py-2 font-mono text-xs font-semibold tracking-widest uppercase transition-colors"
              >
                Prev
              </button>
            ))}
          {hasNextPage &&
            (redesigned ? (
              <Button
                variant="outline"
                className={extraTarget}
                onClick={() => setPage((p) => p + 1)}
              >
                {hubRedesign ? copy("next") : extra("next")}{" "}
                <ArrowRight aria-hidden="true" />
              </Button>
            ) : (
              <button
                onClick={() => setPage((p) => p + 1)}
                className="border-border text-muted-foreground hover:border-border hover:bg-accent rounded-md border px-6 py-2 font-mono text-xs font-semibold tracking-widest uppercase transition-colors"
              >
                Next
              </button>
            ))}
        </div>
      )}
    </Frame>
  );
}
