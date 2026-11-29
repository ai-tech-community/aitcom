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
  const redesign = inCommunity && isOpenCommunitiesEnabled();
  const primary = useExtraPrimaryVariant();
  const extra = useTranslations("redesign.communityExtras");
  const t = useTranslations("launchpad");
  const { data: session } = authClient.useSession();
  const pageUser = usePageDocumentAuthUser();
  const signedIn = redesign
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
  return (
    <div
      className={
        redesign
          ? "max-w-community @container mx-auto w-full min-w-0 space-y-6 sm:space-y-8"
          : "@container mx-auto max-w-6xl px-6 py-12 sm:px-12"
      }
    >
      {/* Header */}
      {redesign ? (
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
      {!redesign && (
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
      <div
        className={
          redesign
            ? "flex min-w-0 flex-wrap items-end gap-3"
            : "border-border mb-5 flex flex-wrap items-center gap-3 border-b pb-3"
        }
      >
        {redesign && (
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
            redesign
              ? "grid max-w-full min-w-0 gap-1.5"
              : "flex items-center gap-2"
          }
        >
          {redesign ? (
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
            id={redesign ? "community-project-sort" : undefined}
            value={sort}
            onChange={(e) => handleSortChange(e.target.value as Sort)}
            className={
              redesign
                ? selectClass
                : "border-border bg-background text-muted-foreground focus:border-ring focus:ring-ring rounded border px-2 py-1 font-mono text-xs focus:ring-1 focus:outline-none"
            }
          >
            <option value="newest">{t("sort.newest")}</option>
            <option value="mostVoted">{t("sort.mostVoted")}</option>
            <option value="recentlyUpdated">{t("sort.recentlyUpdated")}</option>
            <option value="trending">{t("sort.trending")}</option>
          </select>
        </div>
        <div
          className={
            redesign
              ? "grid max-w-full min-w-0 gap-1.5"
              : "flex items-center gap-2"
          }
        >
          {redesign && (
            <label
              htmlFor="community-project-stage"
              className="text-sm font-medium"
            >
              {extra("launchpad.stage")}
            </label>
          )}
          <select
            id={redesign ? "community-project-stage" : undefined}
            value={stage}
            onChange={(e) => handleStageChange(e.target.value as Stage)}
            className={
              redesign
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

      {/* Grid / Loading / Error / Empty */}
      {isLoading ? (
        <div
          className={grid}
          role={redesign ? "status" : undefined}
          aria-label={redesign ? extra("loading") : undefined}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-lg" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : isEmpty && redesign ? (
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
              redesign={redesign}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!isLoading && (page > 1 || hasNextPage) && (
        <div className="mt-6 flex items-center justify-center gap-3">
          {page > 1 &&
            (redesign ? (
              <Button
                variant="outline"
                className={extraTarget}
                onClick={() => setPage((p) => p - 1)}
              >
                <ArrowLeft aria-hidden="true" /> {extra("previous")}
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
            (redesign ? (
              <Button
                variant="outline"
                className={extraTarget}
                onClick={() => setPage((p) => p + 1)}
              >
                {extra("next")} <ArrowRight aria-hidden="true" />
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
    </div>
  );
}
